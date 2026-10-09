-- 0009_messaging: uygulama içi mesajlaşma (Aşama 5A: yalnızca veritabanı ve güvenlik).
-- Bağımlılık: 0001_profiles.sql (public.profiles), 0002_listings.sql (public.listings), 0006_reports_blocks.sql (public.blocks),
--             0008_profile_photo_phone.sql (profiles kolon düzeyi select: karşı tarafın adı/avatarı yalnızca izinli kolonlardan okunur).
--
-- Model: bir alıcı + bir ilan = tek konuşma (unique listing_id + buyer_id). Konuşmayı yalnızca alıcı başlatır; satıcı ilanın
-- sahibidir (seller_id kopyası: ilan sahibi değişmez). Mesajlar düzenlenemez ve silinemez (ilk sürüm).
--
-- Yazma YALNIZCA security definer RPC ile: start_conversation, send_message, mark_conversation_read.
-- İstemciye conversations ve messages üzerinde insert/update/delete yetkisi ve politikası YOKTUR; yalnızca select
-- (RLS: yalnızca konuşmanın iki tarafı). buyer_last_read_at ve seller_last_read_at kolonları select yetkisinden ÇIKARILMIŞTIR:
-- karşı taraf benim ne zaman okuduğumu göremez; değerleri yalnızca list_conversations ve get_unread_message_count
-- (çağıran kendi tarafı için, hesapta) kullanır.
--
-- Engelleme iki yönlüdür (blocks tablosu, are_blocked): engelleyen de engellenen de konuşma başlatamaz ve mesaj gönderemez;
-- geçmiş silinmez, engel kalkınca yazma yeniden açılır. list_conversations engelleyenin listesinde konuşmayı GİZLER
-- (engellenenin listesinde görünür, can_send = false); gizlenen konuşmanın okunmamışları get_unread_message_count'a girmez.
-- Hata metinleri genel tutulur: engellendiği, ilanın görünürlüğü ya da kimin neyi engellediği dönüş mesajından anlaşılmaz.
--
-- Yeni konuşma yalnızca aktif ve süresi dolmamış ilanda başlatılır; mevcut konuşma ilan sonradan satılsa/silinse/süresi dolsa
-- da devam eder (engel yoksa). Kendi ilanına yazılamaz. Gövde btrim (boşluk, sekme, satır sonu) sonrası 1-1000 karakterdir ve
-- btrim edilmiş saklanır. Zaman damgaları clock_timestamp() ile atanır (işlem içinde de ilerler; okundu/okunmamış karşılaştırması
-- aynı işlemdeki mesajlarda da doğru çalışır). Hız sınırı, mesaj şikayeti ve push sonraki aşamalardadır (5C, 5D).
--
-- FK: ilan silinince conversations.listing_id null olur (listing_title kopyası kalır, konuşma durur). Hesap silinince
-- buyer_id, seller_id ve sender_id CASCADE: kullanıcının konuşmaları ve mesajları gider (karşı taraf da o konuşmanın geçmişini
-- kaybeder). delete_my_account (0007) ve src/lib/account.ts değişmez: metin verisi, Storage yok.
-- 5C NOTU: mesaj şikayetinde ilgili mesajlar reports'a anlık kopya olarak yazılmalı (delil, hesap silinse de kalır).
--
-- Realtime: YALNIZCA messages supabase_realtime yayınına eklenir (abone select politikasına göre yalnızca kendi
-- konuşmalarının mesajlarını alır). conversations bilerek yayında DEĞİLDİR: realtime'ın kolon yetkilerini uyguladığından emin
-- olunmadığı için conversations güncellemesi buyer_last_read_at / seller_last_read_at değerlerini karşı tarafa sızdırabilirdi.
-- Konuşma listesi yeni mesaj olayıyla ya da list_conversations yeniden çağrılarak tazelenir (5B). Realtime davranışı SQL ile
-- test edilemez: ilk test 5B'de iki hesapla yapılacak.
--
-- Geri alma (sırayla):
--   alter publication supabase_realtime drop table public.messages;
--   drop function public.get_unread_message_count();
--   drop function public.list_conversations(integer, timestamptz);
--   drop function public.mark_conversation_read(uuid);
--   drop function public.send_message(uuid, text);
--   drop function public.start_conversation(uuid, text);
--   drop function public.are_blocked(uuid, uuid);
--   drop table public.messages;
--   drop table public.conversations;

------------------------------------------------------------------------------
-- 1. Tablolar
------------------------------------------------------------------------------

create table public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  listing_id           uuid references public.listings (id) on delete set null,
  buyer_id             uuid not null references public.profiles (id) on delete cascade,
  seller_id            uuid not null references public.profiles (id) on delete cascade,
  listing_title        text not null,
  created_at           timestamptz not null default now(),
  last_message_at      timestamptz not null default now(),
  buyer_last_read_at   timestamptz,
  seller_last_read_at  timestamptz,
  constraint conversations_not_self check (buyer_id <> seller_id),
  constraint conversations_listing_buyer_key unique (listing_id, buyer_id)
);

create index conversations_buyer_last_message_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_last_message_idx on public.conversations (seller_id, last_message_at desc);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  body             text not null,
  created_at       timestamptz not null default clock_timestamp(),
  constraint messages_body_length check (char_length(body) between 1 and 1000),
  constraint messages_body_trimmed check (body = btrim(body, E' \t\r\n'))
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at desc, id desc);
create index messages_sender_idx on public.messages (sender_id);

------------------------------------------------------------------------------
-- 2. RLS ve yetkiler: yalnızca select, yalnızca konuşmanın iki tarafı
------------------------------------------------------------------------------

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy "conversations_select_participant"
  on public.conversations for select
  to authenticated
  using (
    buyer_id = (select auth.uid())
    or seller_id = (select auth.uid())
  );

create policy "messages_select_participant"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
    )
  );

revoke all on table public.conversations from anon, authenticated;
revoke all on table public.messages from anon, authenticated;

grant select (id, listing_id, buyer_id, seller_id, listing_title, created_at, last_message_at)
  on table public.conversations to authenticated;
grant select (id, conversation_id, sender_id, body, created_at)
  on table public.messages to authenticated;

------------------------------------------------------------------------------
-- 3. Yardımcı: iki yönlü engel (istemciden çağrılamaz)
------------------------------------------------------------------------------

create function public.are_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

revoke execute on function public.are_blocked(uuid, uuid) from public, anon, authenticated;

------------------------------------------------------------------------------
-- 4. start_conversation: alıcı konuşmayı başlatır (ya da mevcut konuşmaya yazar) ve ilk mesajı gönderir
------------------------------------------------------------------------------

create function public.start_conversation(p_listing_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_body    text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_seller  uuid;
  v_title   text;
  v_status  text;
  v_expires timestamptz;
  v_conv    uuid;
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

  select c.id into v_conv
  from public.conversations c
  where c.listing_id = p_listing_id and c.buyer_id = v_uid;

  if v_conv is null then
    if v_status <> 'active' or v_expires <= now() then
      raise exception 'Bu ilana şu an mesaj gönderilemiyor.' using errcode = '42501';
    end if;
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
-- 5. send_message: mevcut konuşmaya mesaj (yalnızca iki taraf, engel yokken)
------------------------------------------------------------------------------

create function public.send_message(p_conversation_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_body   text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_buyer  uuid;
  v_seller uuid;
  v_other  uuid;
  v_msg    uuid;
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

------------------------------------------------------------------------------
-- 6. mark_conversation_read: yalnızca çağıranın kendi tarafının okundu zamanı
------------------------------------------------------------------------------

create function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  update public.conversations
     set buyer_last_read_at = case when v_uid = buyer_id then clock_timestamp() else buyer_last_read_at end,
         seller_last_read_at = case when v_uid = seller_id then clock_timestamp() else seller_last_read_at end
   where id = p_conversation_id
     and (buyer_id = v_uid or seller_id = v_uid);
end;
$$;

revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

------------------------------------------------------------------------------
-- 7. list_conversations: konuşma listesi (son mesaj, karşı taraf, okunmamış sayısı)
------------------------------------------------------------------------------

-- p_limit en çok 50 (1'den küçükse 1). Sayfalama: p_before = önceki sayfanın son last_message_at değeri.
-- Engelleyenin listesinde konuşma gizlidir. can_send = false: iki yönden biri engel koymuş.
-- Karşı tarafın okundu zamanı döndürülmez. Profil bilgisi yalnızca izinli kolonlardan (full_name, avatar_url).
create function public.list_conversations(p_limit integer default 20, p_before timestamptz default null)
returns table (
  conversation_id        uuid,
  listing_id             uuid,
  listing_title          text,
  other_user_id          uuid,
  other_full_name        text,
  other_avatar_url       text,
  is_buyer               boolean,
  last_message_body      text,
  last_message_sender_id uuid,
  last_message_at        timestamptz,
  unread_count           integer,
  can_send               boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid   uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  return query
  select
    c.id,
    c.listing_id,
    c.listing_title,
    o.other_id,
    p.full_name,
    p.avatar_url,
    (c.buyer_id = v_uid),
    lm.body,
    lm.sender_id,
    c.last_message_at,
    coalesce(u.n, 0)::integer,
    not public.are_blocked(v_uid, o.other_id)
  from public.conversations c
  cross join lateral (
    select case when c.buyer_id = v_uid then c.seller_id else c.buyer_id end as other_id
  ) o
  left join public.profiles p on p.id = o.other_id
  left join lateral (
    select m.body, m.sender_id
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc, m.id desc
    limit 1
  ) lm on true
  left join lateral (
    select count(*) as n
    from public.messages m2
    where m2.conversation_id = c.id
      and m2.sender_id <> v_uid
      and m2.created_at > coalesce(
        case when c.buyer_id = v_uid then c.buyer_last_read_at else c.seller_last_read_at end,
        '-infinity'::timestamptz
      )
  ) u on true
  where (c.buyer_id = v_uid or c.seller_id = v_uid)
    and not exists (
      select 1 from public.blocks bh
      where bh.blocker_id = v_uid and bh.blocked_id = o.other_id
    )
    and (p_before is null or c.last_message_at < p_before)
  order by c.last_message_at desc, c.id desc
  limit v_limit;
end;
$$;

revoke execute on function public.list_conversations(integer, timestamptz) from public, anon;
grant execute on function public.list_conversations(integer, timestamptz) to authenticated;

------------------------------------------------------------------------------
-- 8. get_unread_message_count: toplam okunmamış (gizli konuşmalar hariç)
------------------------------------------------------------------------------

create function public.get_unread_message_count()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  return coalesce((
    select count(*)
    from public.conversations c
    join public.messages m on m.conversation_id = c.id
    where (c.buyer_id = v_uid or c.seller_id = v_uid)
      and m.sender_id <> v_uid
      and m.created_at > coalesce(
        case when c.buyer_id = v_uid then c.buyer_last_read_at else c.seller_last_read_at end,
        '-infinity'::timestamptz
      )
      and not exists (
        select 1 from public.blocks b
        where b.blocker_id = v_uid
          and b.blocked_id = case when c.buyer_id = v_uid then c.seller_id else c.buyer_id end
      )
  ), 0)::integer;
end;
$$;

revoke execute on function public.get_unread_message_count() from public, anon;
grant execute on function public.get_unread_message_count() to authenticated;

------------------------------------------------------------------------------
-- 9. Realtime (yalnızca messages)
------------------------------------------------------------------------------

alter publication supabase_realtime add table public.messages;
