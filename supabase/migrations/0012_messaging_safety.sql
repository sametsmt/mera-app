-- 0012_messaging_safety: mesajlaşma güvenliği (Aşama 5C): konuşma şikayeti, hız sınırı, kopya mesaj koruması.
-- Bağımlılık: 0009_messaging.sql (conversations, messages, start_conversation, send_message, are_blocked),
--             0001_profiles.sql (profiles.created_at: yeni hesap kuralı).
--
-- 1) conversation_reports: konuşma şikayeti. Yazma YALNIZCA report_conversation RPC ile. Tabloda RLS açık, hiçbir politika ve
--    istemci yetkisi YOK (revoke all); yalnızca service_role okur/günceller. Şikayetçi, karşı taraf ve üçüncü kişiler
--    şikayeti ve sayaç verisini göremez. Kanıt: şikayet anında konuşmanın son 30 mesajı jsonb olarak kopyalanır (taraf etiketi
--    reporter/reported, gövde, zaman); konuşma ya da hesap silinse de kalır (reporter_id ve conversation_id set null,
--    reported_user_id ve listing_* kopyadır, FK yoktur). Şikayetçi karşı tarafa görünmez (RPC içeriksiz döner).
--    Sebepler: spam, sahte_dolandiricilik, taciz, uygunsuz_icerik, diger ("diger" için not en az 5 karakter).
--    Sınırlar: aynı kişi aynı konuşmayı 24 saatte en çok 1 kez (MR003, hint conversation_report:<saniye>), günde en çok
--    10 şikayet (MR003, hint daily_report:<saniye>). Konuşmanın tarafı olan (engelleyen dahil) şikayet edebilir.
-- 2) Hız sınırı (start_conversation ve send_message içinde; sayaç tablosu yok, messages ve conversations sayılır,
--    gönderen başına pg_advisory_xact_lock ile tutarlı):
--      mesaj: dakikada 15, saatte 200 (MR001, hint message:<saniye>)
--      yeni konuşma (alıcı): 10 dakikada 5, 24 saatte 20; hesap 24 saatten yeniyse 24 saatte 5
--        (MR001, hint conversation:<saniye>)
--    <saniye> yaklaşık bekleme süresidir. Mevcut hatalar değişmez: 42501 (engel/yetki/ilan uygun değil, genel metin),
--    22023 (doğrulama). Sıra: yetki/engel, doğrulama, yeni konuşma sınırları, mesaj sınırları, kopya denetimi, ekleme.
-- 3) Kopya mesaj: 20+ karakterlik aynı metin (küçük harfe çevrilmiş) son 1 saatte 5'ten fazla farklı konuşmaya gönderilemez
--    (MR002, hint duplicate:<saniye>). Kısa metinler (<20 karakter) sınırsızdır.
-- Mevcut konuşma ve mesaj satırlarına dokunulmaz; yalnızca yeni gönderimler sınırlanır. start_conversation ve send_message
-- aynı imzayla yeniden yazılır (create or replace), yetkiler yeniden verilir.
--
-- Yeni hata kodları: MR001 (hız sınırı), MR002 (kopya mesaj), MR003 (çok şikayet).
-- 5C NOTU: şikayet kanıtı mesaj metni içerir; yasal metin (gizlilik) 5C sonrası güncellenecek.
--
-- Geri alma (sırayla):
--   drop function public.report_conversation(uuid, text, text);
--   drop table public.conversation_reports;
--   drop function public.messaging_retry_after(timestamptz, interval);
--   drop index public.messages_sender_created_idx;
--   drop index public.conversations_buyer_created_idx;
--   -- start_conversation: 0009_messaging.sql "4. start_conversation" bölümünün create function ... grant execute satırları
--   -- send_message:       0009_messaging.sql "5. send_message" bölümünün create function ... grant execute satırları
--   -- (create or replace ile eski gövdelerin üzerine yazılır)

begin;

------------------------------------------------------------------------------
-- 1. İndeksler (hız sınırı sayımları için)
------------------------------------------------------------------------------

create index messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index conversations_buyer_created_idx on public.conversations (buyer_id, created_at desc);

------------------------------------------------------------------------------
-- 2. Yardımcı: tahmini bekleme süresi (saniye, en az 1). İstemciden çağrılamaz.
------------------------------------------------------------------------------

create function public.messaging_retry_after(p_oldest timestamptz, p_window interval)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(1, ceil(extract(epoch from (p_oldest + p_window - clock_timestamp())))::integer);
$$;

revoke execute on function public.messaging_retry_after(timestamptz, interval) from public, anon, authenticated;

------------------------------------------------------------------------------
-- 3. conversation_reports
------------------------------------------------------------------------------

create table public.conversation_reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid references public.profiles (id) on delete set null,
  conversation_id  uuid references public.conversations (id) on delete set null,
  reported_user_id uuid not null,
  listing_id       uuid,
  listing_title    text,
  reason           text not null
                   check (reason in ('spam', 'sahte_dolandiricilik', 'taciz', 'uygunsuz_icerik', 'diger')),
  note             text check (char_length(note) <= 500),
  evidence         jsonb not null default '[]'::jsonb,
  status           text not null default 'open'
                   check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  created_at       timestamptz not null default now(),
  constraint conversation_reports_note_required_for_diger
    check (reason <> 'diger' or char_length(btrim(coalesce(note, ''))) >= 5)
);

create index conversation_reports_status_created_idx on public.conversation_reports (status, created_at desc);
create index conversation_reports_conversation_idx on public.conversation_reports (conversation_id);
create index conversation_reports_reported_user_idx on public.conversation_reports (reported_user_id);
create index conversation_reports_reporter_conv_created_idx
  on public.conversation_reports (reporter_id, conversation_id, created_at desc);
create index conversation_reports_reporter_created_idx on public.conversation_reports (reporter_id, created_at desc);

alter table public.conversation_reports enable row level security;

revoke all on table public.conversation_reports from anon, authenticated;
grant select, update, delete on table public.conversation_reports to service_role;

------------------------------------------------------------------------------
-- 4. report_conversation
------------------------------------------------------------------------------

create function public.report_conversation(p_conversation_id uuid, p_reason text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_now     timestamptz := clock_timestamp();
  v_note    text := nullif(btrim(coalesce(p_note, ''), E' \t\r\n'), '');
  v_buyer   uuid;
  v_seller  uuid;
  v_listing uuid;
  v_title   text;
  v_other   uuid;
  v_count   integer;
  v_oldest  timestamptz;
  v_evidence jsonb;
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  select c.buyer_id, c.seller_id, c.listing_id, c.listing_title
    into v_buyer, v_seller, v_listing, v_title
  from public.conversations c
  where c.id = p_conversation_id;

  if v_buyer is null or (v_uid <> v_buyer and v_uid <> v_seller) then
    raise exception 'Bu konuşma şu an şikayet edilemiyor.' using errcode = '42501';
  end if;
  v_other := case when v_uid = v_buyer then v_seller else v_buyer end;

  if p_reason is null or p_reason not in ('spam', 'sahte_dolandiricilik', 'taciz', 'uygunsuz_icerik', 'diger') then
    raise exception 'Şikayet sebebini seç.' using errcode = '22023';
  end if;
  if char_length(coalesce(v_note, '')) > 500 then
    raise exception 'Not en fazla 500 karakter olabilir.' using errcode = '22023';
  end if;
  if p_reason = 'diger' and char_length(coalesce(v_note, '')) < 5 then
    raise exception '"Diğer" için en az 5 karakterlik bir açıklama yaz.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('report:' || v_uid::text, 0));

  select count(*), min(r.created_at) into v_count, v_oldest
  from public.conversation_reports r
  where r.reporter_id = v_uid
    and r.conversation_id = p_conversation_id
    and r.created_at > v_now - interval '24 hours';
  if v_count >= 1 then
    raise exception 'Bu konuşmayı kısa süre önce şikayet ettin.'
      using errcode = 'MR003',
            hint = 'conversation_report:' || public.messaging_retry_after(v_oldest, interval '24 hours')::text;
  end if;

  select count(*), min(r.created_at) into v_count, v_oldest
  from public.conversation_reports r
  where r.reporter_id = v_uid
    and r.created_at > v_now - interval '24 hours';
  if v_count >= 10 then
    raise exception 'Bugün çok fazla şikayet gönderdin.'
      using errcode = 'MR003',
            hint = 'daily_report:' || public.messaging_retry_after(v_oldest, interval '24 hours')::text;
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'sender', case when m.sender_id = v_uid then 'reporter' else 'reported' end,
               'body', m.body,
               'at', m.created_at
             )
             order by m.created_at, m.id
           ),
           '[]'::jsonb
         )
    into v_evidence
  from (
    select mm.sender_id, mm.body, mm.created_at, mm.id
    from public.messages mm
    where mm.conversation_id = p_conversation_id
    order by mm.created_at desc, mm.id desc
    limit 30
  ) m;

  insert into public.conversation_reports
    (reporter_id, conversation_id, reported_user_id, listing_id, listing_title, reason, note, evidence)
  values
    (v_uid, p_conversation_id, v_other, v_listing, v_title, p_reason, v_note, v_evidence);
end;
$$;

revoke execute on function public.report_conversation(uuid, text, text) from public, anon;
grant execute on function public.report_conversation(uuid, text, text) to authenticated;

------------------------------------------------------------------------------
-- 5. start_conversation (hız sınırı ve kopya denetimiyle)
------------------------------------------------------------------------------

create or replace function public.start_conversation(p_listing_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_now     timestamptz := clock_timestamp();
  v_body    text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_seller  uuid;
  v_title   text;
  v_status  text;
  v_expires timestamptz;
  v_conv    uuid;
  v_created timestamptz;
  v_limit   integer;
  v_count   integer;
  v_oldest  timestamptz;
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  select l.seller_id, l.title, l.status, l.expires_at
    into v_seller, v_title, v_status, v_expires
  from public.listings l
  where l.id = p_listing_id;

  if v_seller is null then
    raise exception 'Bu ilana şu an mesaj gönderilemiyor.' using errcode = '42501';
  end if;
  if v_seller = v_uid then
    raise exception 'Kendi ilanına mesaj yazamazsın.' using errcode = '22023';
  end if;
  if public.are_blocked(v_uid, v_seller) then
    raise exception 'Bu ilana şu an mesaj gönderilemiyor.' using errcode = '42501';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'Mesaj 1 ile 1000 karakter arasında olmalı.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('messaging:' || v_uid::text, 0));

  select c.id into v_conv
  from public.conversations c
  where c.listing_id = p_listing_id and c.buyer_id = v_uid;

  if v_conv is null then
    if v_status <> 'active' or v_expires <= now() then
      raise exception 'Bu ilana şu an mesaj gönderilemiyor.' using errcode = '42501';
    end if;

    select count(*), min(c.created_at) into v_count, v_oldest
    from public.conversations c
    where c.buyer_id = v_uid and c.created_at > v_now - interval '10 minutes';
    if v_count >= 5 then
      raise exception 'Kısa sürede çok fazla yeni konuşma başlattın. Biraz sonra tekrar dene.'
        using errcode = 'MR001',
              hint = 'conversation:' || public.messaging_retry_after(v_oldest, interval '10 minutes')::text;
    end if;

    select p.created_at into v_created from public.profiles p where p.id = v_uid;
    if v_created is not null and v_created > v_now - interval '24 hours' then
      v_limit := 5;
    else
      v_limit := 20;
    end if;
    select count(*), min(c.created_at) into v_count, v_oldest
    from public.conversations c
    where c.buyer_id = v_uid and c.created_at > v_now - interval '24 hours';
    if v_count >= v_limit then
      raise exception 'Kısa sürede çok fazla yeni konuşma başlattın. Biraz sonra tekrar dene.'
        using errcode = 'MR001',
              hint = 'conversation:' || public.messaging_retry_after(v_oldest, interval '24 hours')::text;
    end if;
  end if;

  select count(*), min(m.created_at) into v_count, v_oldest
  from public.messages m
  where m.sender_id = v_uid and m.created_at > v_now - interval '1 minute';
  if v_count >= 15 then
    raise exception 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'
      using errcode = 'MR001',
            hint = 'message:' || public.messaging_retry_after(v_oldest, interval '1 minute')::text;
  end if;
  select count(*), min(m.created_at) into v_count, v_oldest
  from public.messages m
  where m.sender_id = v_uid and m.created_at > v_now - interval '1 hour';
  if v_count >= 200 then
    raise exception 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'
      using errcode = 'MR001',
            hint = 'message:' || public.messaging_retry_after(v_oldest, interval '1 hour')::text;
  end if;

  if char_length(v_body) >= 20 then
    select count(distinct m.conversation_id), min(m.created_at) into v_count, v_oldest
    from public.messages m
    where m.sender_id = v_uid
      and m.created_at > v_now - interval '1 hour'
      and lower(m.body) = lower(v_body)
      and m.conversation_id is distinct from v_conv;
    if v_count >= 5 then
      raise exception 'Aynı mesajı çok fazla kişiye gönderiyorsun. Mesajını değiştirip tekrar dene.'
        using errcode = 'MR002',
              hint = 'duplicate:' || public.messaging_retry_after(v_oldest, interval '1 hour')::text;
    end if;
  end if;

  if v_conv is null then
    insert into public.conversations (listing_id, buyer_id, seller_id, listing_title)
    values (p_listing_id, v_uid, v_seller, v_title)
    on conflict (listing_id, buyer_id) do nothing
    returning id into v_conv;
    if v_conv is null then
      select c.id into v_conv
      from public.conversations c
      where c.listing_id = p_listing_id and c.buyer_id = v_uid;
    end if;
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (v_conv, v_uid, v_body);

  update public.conversations
     set last_message_at = clock_timestamp(),
         buyer_last_read_at = clock_timestamp()
   where id = v_conv;

  return v_conv;
end;
$$;

revoke execute on function public.start_conversation(uuid, text) from public, anon;
grant execute on function public.start_conversation(uuid, text) to authenticated;

------------------------------------------------------------------------------
-- 6. send_message (hız sınırı ve kopya denetimiyle)
------------------------------------------------------------------------------

create or replace function public.send_message(p_conversation_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_now    timestamptz := clock_timestamp();
  v_body   text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_buyer  uuid;
  v_seller uuid;
  v_other  uuid;
  v_msg    uuid;
  v_count  integer;
  v_oldest timestamptz;
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  select c.buyer_id, c.seller_id into v_buyer, v_seller
  from public.conversations c
  where c.id = p_conversation_id;

  if v_buyer is null or (v_uid <> v_buyer and v_uid <> v_seller) then
    raise exception 'Bu konuşmaya şu an mesaj gönderilemiyor.' using errcode = '42501';
  end if;

  v_other := case when v_uid = v_buyer then v_seller else v_buyer end;
  if public.are_blocked(v_uid, v_other) then
    raise exception 'Bu konuşmaya şu an mesaj gönderilemiyor.' using errcode = '42501';
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'Mesaj 1 ile 1000 karakter arasında olmalı.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('messaging:' || v_uid::text, 0));

  select count(*), min(m.created_at) into v_count, v_oldest
  from public.messages m
  where m.sender_id = v_uid and m.created_at > v_now - interval '1 minute';
  if v_count >= 15 then
    raise exception 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'
      using errcode = 'MR001',
            hint = 'message:' || public.messaging_retry_after(v_oldest, interval '1 minute')::text;
  end if;
  select count(*), min(m.created_at) into v_count, v_oldest
  from public.messages m
  where m.sender_id = v_uid and m.created_at > v_now - interval '1 hour';
  if v_count >= 200 then
    raise exception 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'
      using errcode = 'MR001',
            hint = 'message:' || public.messaging_retry_after(v_oldest, interval '1 hour')::text;
  end if;

  if char_length(v_body) >= 20 then
    select count(distinct m.conversation_id), min(m.created_at) into v_count, v_oldest
    from public.messages m
    where m.sender_id = v_uid
      and m.created_at > v_now - interval '1 hour'
      and lower(m.body) = lower(v_body)
      and m.conversation_id <> p_conversation_id;
    if v_count >= 5 then
      raise exception 'Aynı mesajı çok fazla kişiye gönderiyorsun. Mesajını değiştirip tekrar dene.'
        using errcode = 'MR002',
              hint = 'duplicate:' || public.messaging_retry_after(v_oldest, interval '1 hour')::text;
    end if;
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (p_conversation_id, v_uid, v_body)
  returning id into v_msg;

  update public.conversations
     set last_message_at = clock_timestamp(),
         buyer_last_read_at = case when v_uid = buyer_id then clock_timestamp() else buyer_last_read_at end,
         seller_last_read_at = case when v_uid = seller_id then clock_timestamp() else seller_last_read_at end
   where id = p_conversation_id;

  return v_msg;
end;
$$;

revoke execute on function public.send_message(uuid, text) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;

commit;
