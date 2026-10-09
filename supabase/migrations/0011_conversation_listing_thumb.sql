-- 0011_conversation_listing_thumb: konuşma satırına ilanın ilk fotoğrafı (liste ve sohbet başlığı önizlemesi için).
-- Bağımlılık: 0002/0003 (listing_images: path, thumb_path, position), 0009 (list_conversations), 0010 (get_conversation).
--
-- list_conversations ve get_conversation dönüşüne listing_thumb_path text eklenir: ilanın ilk fotoğrafı
-- (position, id sırasına göre), thumb_path yoksa path. İlan silinmişse (listing_id null) ya da fotoğrafı yoksa null.
-- Değer, ilan sonradan satılsa/kaldırılsa/süresi dolsa da konuşmanın iki tarafına döner (listing_images select politikası
-- ilan görünürlüğüne bağlı olduğu için istemci bunu doğrudan okuyamazdı; fonksiyon security definer'dır).
-- listing_images politikasına dokunulmaz; fonksiyon satır listesi açmaz, yalnızca ilk görselin tek yolunu döndürür.
-- Diğer her kural 0009/0010 ile aynıdır: yalnızca konuşmanın iki tarafı, engelleyenin gözünde gizli (can_send = false
-- engellenende), okundu zamanları döndürülmez, karşı taraf bilgisi yalnızca izinli profiles kolonlarından, security definer,
-- search_path boş, anon execute yok, oturumsuz çağrı 'Oturum gerekli' (42501).
--
-- Dönüş tablosu değiştiği için create or replace yetmez: iki fonksiyon silinip yeniden oluşturulur (yetkiler yeniden verilir).
--
-- Geri alma (eski sürüme dönüş): önce yenileri sil, sonra eski gövdeleri yeniden çalıştır:
--   drop function public.list_conversations(integer, timestamptz);
--   drop function public.get_conversation(uuid);
--   -- list_conversations: 0009_messaging.sql içindeki "7. list_conversations" bölümünün create function ... grant execute satırları
--   -- get_conversation:   0010_get_conversation.sql dosyasının tamamı

begin;

drop function public.list_conversations(integer, timestamptz);
drop function public.get_conversation(uuid);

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
  can_send               boolean,
  listing_thumb_path     text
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
    not public.are_blocked(v_uid, o.other_id),
    lt.thumb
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
  left join lateral (
    select coalesce(li.thumb_path, li.path) as thumb
    from public.listing_images li
    where li.listing_id = c.listing_id
    order by li.position, li.id
    limit 1
  ) lt on true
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

create function public.get_conversation(p_conversation_id uuid)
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
  can_send               boolean,
  listing_thumb_path     text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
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
    not public.are_blocked(v_uid, o.other_id),
    lt.thumb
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
  left join lateral (
    select coalesce(li.thumb_path, li.path) as thumb
    from public.listing_images li
    where li.listing_id = c.listing_id
    order by li.position, li.id
    limit 1
  ) lt on true
  where c.id = p_conversation_id
    and (c.buyer_id = v_uid or c.seller_id = v_uid)
    and not exists (
      select 1 from public.blocks bh
      where bh.blocker_id = v_uid and bh.blocked_id = o.other_id
    );
end;
$$;

revoke execute on function public.get_conversation(uuid) from public, anon;
grant execute on function public.get_conversation(uuid) to authenticated;

commit;
