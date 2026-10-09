-- 0010_get_conversation: tek konuşmanın liste satırı (sohbet ekranı üst bilgisi ve can_send için).
-- Bağımlılık: 0009_messaging.sql (conversations, messages, are_blocked), 0008 (profiles kolon düzeyi select).
--
-- get_conversation(p_conversation_id) list_conversations ile AYNI satırı ve AYNI kuralları uygular:
--   - yalnızca konuşmanın iki tarafı görür; katılımcı değilse, konuşma yoksa ya da id null ise boş (0 satır);
--   - engelleyenin gözünde konuşma gizlidir (0 satır), engellenen satırı görür ve can_send = false olur;
--   - okundu zamanları döndürülmez, okunmamış sayısı çağıranın kendi tarafından hesaplanır;
--   - karşı tarafın bilgisi yalnızca izinli profiles kolonlarından (full_name, avatar_url).
-- security definer, search_path boş, anon execute yok. Oturumsuz çağrı 'Oturum gerekli' (42501).
--
-- Geri alma:
--   drop function public.get_conversation(uuid);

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
  can_send               boolean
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
