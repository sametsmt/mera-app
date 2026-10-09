do $$
declare
  v_a uuid := 'a2000000-0000-0000-0000-00000000000a';
  v_b uuid := 'b2000000-0000-0000-0000-00000000000b';
  v_c uuid := 'c2000000-0000-0000-0000-00000000000c';
  l1 uuid := 'a2100000-0000-0000-0000-000000000001';
  l2 uuid := 'a2100000-0000-0000-0000-000000000002';
  l3 uuid := 'a2100000-0000-0000-0000-000000000003';
  l4 uuid := 'a2100000-0000-0000-0000-000000000004';
  v_cat int;
  v_cls int;
  v_ids uuid[];
  v_exp text[];
  v_u uuid;
  i int;
  v_n int;
  v_ok boolean;
  v_def text;
  r record;
  r2 record;
begin
  insert into auth.users (id, aud, role, email) values
    (v_a, 'authenticated', 'authenticated', 'a11-test@example.invalid'),
    (v_b, 'authenticated', 'authenticated', 'b11-test@example.invalid'),
    (v_c, 'authenticated', 'authenticated', 'c11-test@example.invalid');
  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';
  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district) values
    (l1, v_a, v_cat, v_cls, 'İlan 1', 1000, 'Konya', 'Selçuklu'),
    (l2, v_a, v_cat, v_cls, 'İlan 2', 1000, 'Konya', 'Selçuklu'),
    (l3, v_a, v_cat, v_cls, 'İlan 3', 1000, 'Konya', 'Selçuklu'),
    (l4, v_a, v_cat, v_cls, 'İlan 4', 1000, 'Konya', 'Selçuklu');
  insert into listing_images (listing_id, path, thumb_path, position) values
    (l1, v_a::text || '/p2.jpg', v_a::text || '/thumbs/t2.jpg', 1),
    (l1, v_a::text || '/p1.jpg', v_a::text || '/thumbs/t1.jpg', 0),
    (l2, v_a::text || '/q.jpg', null, 0),
    (l4, v_a::text || '/d.jpg', v_a::text || '/thumbs/d.jpg', 0);

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ids := array[
    public.start_conversation(l1, 'm1'),
    public.start_conversation(l2, 'm2'),
    public.start_conversation(l3, 'm3'),
    public.start_conversation(l4, 'm4')
  ];
  reset role;
  v_exp := array[v_a::text || '/thumbs/t1.jpg', v_a::text || '/q.jpg', null, v_a::text || '/thumbs/d.jpg'];

  foreach v_u in array array[v_a, v_b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_n from public.list_conversations();
    if v_n <> 4 then raise exception 'TEST BAŞARISIZ: liste satır sayısı % (beklenen 4)', v_n; end if;
    for i in 1..4 loop
      select * into r from public.list_conversations() where conversation_id = v_ids[i];
      if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok (%)', i; end if;
      if r.listing_thumb_path is distinct from v_exp[i] then
        raise exception 'TEST BAŞARISIZ: liste görsel yolu yanlış (satır %, değer %)', i, coalesce(r.listing_thumb_path, 'null');
      end if;
      select * into r2 from public.get_conversation(v_ids[i]);
      if not found then raise exception 'TEST BAŞARISIZ: get_conversation satırı yok (%)', i; end if;
      if r2.listing_thumb_path is distinct from r.listing_thumb_path then
        raise exception 'TEST BAŞARISIZ: iki RPC farklı görsel döndürdü (satır %)', i;
      end if;
      if r2.conversation_id is distinct from r.conversation_id or r2.listing_id is distinct from r.listing_id
         or r2.listing_title is distinct from r.listing_title or r2.other_user_id is distinct from r.other_user_id
         or r2.unread_count is distinct from r.unread_count or r2.can_send is distinct from r.can_send then
        raise exception 'TEST BAŞARISIZ: iki RPC satırı farklı (satır %)', i;
      end if;
    end loop;
    reset role;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişi liste görüyor'; end if;
  for i in 1..4 loop
    select count(*) into v_n from public.get_conversation(v_ids[i]);
    if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişi get_conversation aldı (%)', i; end if;
  end loop;
  select count(*) into v_n from listing_images where listing_id = l1;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: aktif ilanın görselleri üçüncü kişiye normal RLS ile görünmeli (%)', v_n; end if;
  reset role;

  update listings set status = 'sold' where id = l2;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from listing_images where listing_id = l2;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: satılmış ilanın görselleri alıcıya doğrudan görünüyor (RLS değişmemeli)'; end if;
  select * into r from public.list_conversations() where conversation_id = v_ids[2];
  if not found or r.listing_thumb_path is distinct from v_a::text || '/q.jpg' then
    raise exception 'TEST BAŞARISIZ: satılmış ilanda görsel yolu dönmedi';
  end if;
  select * into r from public.get_conversation(v_ids[2]);
  if not found or r.listing_thumb_path is distinct from v_a::text || '/q.jpg' then
    raise exception 'TEST BAŞARISIZ: satılmış ilanda get_conversation görsel yolu dönmedi';
  end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into blocks (blocker_id, blocked_id) values (v_b, v_a);
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen B listede konuşma görüyor'; end if;
  select count(*) into v_n from public.get_conversation(v_ids[1]);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen B get_conversation aldı'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.list_conversations() where conversation_id = v_ids[1];
  if not found then raise exception 'TEST BAŞARISIZ: engellenen A satırı göremiyor'; end if;
  if r.can_send is not false or r.listing_thumb_path is distinct from v_a::text || '/thumbs/t1.jpg' then
    raise exception 'TEST BAŞARISIZ: engellenen A için can_send ya da görsel yanlış';
  end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_b and blocked_id = v_a;
  select count(*) into v_n from public.list_conversations();
  if v_n <> 4 then raise exception 'TEST BAŞARISIZ: engel kalkınca liste dönmedi (%)', v_n; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into blocks (blocker_id, blocked_id) values (v_a, v_b);
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen A listede konuşma görüyor'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_ids[1]);
  if not found then raise exception 'TEST BAŞARISIZ: engellenen B satırı göremiyor'; end if;
  if r.can_send is not false or r.listing_thumb_path is distinct from v_a::text || '/thumbs/t1.jpg' then
    raise exception 'TEST BAŞARISIZ: engellenen B için can_send ya da görsel yanlış';
  end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_a and blocked_id = v_b;
  reset role;

  delete from listings where id = l4;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.list_conversations() where conversation_id = v_ids[4];
  if not found then raise exception 'TEST BAŞARISIZ: silinmiş ilanın konuşması listede yok'; end if;
  if r.listing_id is not null or r.listing_thumb_path is not null or r.listing_title <> 'İlan 4' then
    raise exception 'TEST BAŞARISIZ: silinmiş ilan satırı yanlış (id %, görsel %)', r.listing_id, coalesce(r.listing_thumb_path, 'null');
  end if;
  select * into r from public.get_conversation(v_ids[4]);
  if not found or r.listing_id is not null or r.listing_thumb_path is not null then
    raise exception 'TEST BAŞARISIZ: silinmiş ilan get_conversation satırı yanlış';
  end if;
  reset role;

  for r in
    select p.proname, pg_get_function_result(p.oid) as res, p.prosecdef, array_to_string(p.proconfig, ',') as cfg, p.proacl::text as acl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('list_conversations', 'get_conversation')
  loop
    if r.res not like '%listing_thumb_path%' then raise exception 'TEST BAŞARISIZ: % dönüşünde listing_thumb_path yok', r.proname; end if;
    if r.res like '%last_read%' then raise exception 'TEST BAŞARISIZ: % dönüşünde okundu zamanı var', r.proname; end if;
    if not r.prosecdef then raise exception 'TEST BAŞARISIZ: % security definer değil', r.proname; end if;
    if r.cfg is null or r.cfg not like '%search_path=%' then raise exception 'TEST BAŞARISIZ: % search_path ayarlı değil', r.proname; end if;
    if r.acl is null or r.acl ~ '(^|[{,])=X/' or r.acl ~ '(^|[{,])anon=' then raise exception 'TEST BAŞARISIZ: % public/anon execute yetkisi var (%)', r.proname, r.acl; end if;
    if r.acl !~ '(^|[{,])authenticated=X/' then raise exception 'TEST BAŞARISIZ: % authenticated''a açık değil', r.proname; end if;
  end loop;

  set local role anon;
  v_ok := false;
  begin
    perform * from public.list_conversations();
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon list_conversations çağırabildi'; end if;
  v_ok := false;
  begin
    perform * from public.get_conversation(v_ids[1]);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon get_conversation çağırabildi'; end if;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  v_ok := false;
  begin
    perform * from public.list_conversations();
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz list_conversations hata vermedi'; end if;
  v_ok := false;
  begin
    perform * from public.get_conversation(v_ids[1]);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz get_conversation hata vermedi'; end if;
  reset role;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end $$;
