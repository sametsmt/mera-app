do $$
declare
  v_a uuid := 'a3000000-0000-0000-0000-00000000000a';
  v_b uuid := 'b3000000-0000-0000-0000-00000000000b';
  v_c uuid := 'c3000000-0000-0000-0000-00000000000c';
  v_d uuid := 'd3000000-0000-0000-0000-00000000000d';
  v_e uuid := 'e3000000-0000-0000-0000-00000000000e';
  v_f uuid := 'f3000000-0000-0000-0000-00000000000f';
  v_l uuid[];
  v_cat int;
  v_cls int;
  c1 uuid;
  c2 uuid;
  c3 uuid;
  cf uuid;
  d1 uuid;
  d2 uuid;
  d3 uuid;
  d4 uuid;
  d5 uuid;
  d6 uuid;
  v_x text := 'Merhaba bu ilan hala satilik mi acaba';
  v_state text;
  v_hint text;
  v_msg text;
  v_n int;
  v_ok boolean;
  v_json jsonb;
  s text;
  i int;
  r record;
begin
  insert into auth.users (id, aud, role, email) values
    (v_a, 'authenticated', 'authenticated', 'a12-test@example.invalid'),
    (v_b, 'authenticated', 'authenticated', 'b12-test@example.invalid'),
    (v_c, 'authenticated', 'authenticated', 'c12-test@example.invalid'),
    (v_d, 'authenticated', 'authenticated', 'd12-test@example.invalid'),
    (v_e, 'authenticated', 'authenticated', 'e12-test@example.invalid'),
    (v_f, 'authenticated', 'authenticated', 'f12-test@example.invalid');
  update profiles set created_at = now() - interval '2 days' where id in (v_c, v_d);
  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';
  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
  select ('a3100000-0000-0000-0000-0000000000' || lpad(g::text, 2, '0'))::uuid, v_a, v_cat, v_cls,
         'L' || lpad(g::text, 2, '0'), 1000, 'Konya', 'Selçuklu'
  from generate_series(1, 12) g;
  select array_agg(id order by title) into v_l from listings where seller_id = v_a;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  c1 := public.start_conversation(v_l[1], 'm1');
  for i in 2..15 loop
    perform public.send_message(c1, 'm' || i);
  end loop;
  v_state := null;
  begin
    perform public.send_message(c1, 'm16');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint, v_msg = message_text;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^message:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 60 then
    raise exception 'TEST BAŞARISIZ: dakikalık mesaj sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  if v_msg not like 'Çok hızlı%' then raise exception 'TEST BAŞARISIZ: mesaj sınırı metni (%)', v_msg; end if;
  reset role;
  select count(*) into v_n from messages where sender_id = v_b;
  if v_n <> 15 then raise exception 'TEST BAŞARISIZ: reddedilen mesaj eklendi (%)', v_n; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(c1, 'cevap');
  reset role;

  update messages set created_at = created_at - interval '2 minutes' where sender_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(c1, 'sonra');
  reset role;

  insert into messages (conversation_id, sender_id, body, created_at)
  select c1, v_b, 'h' || g, clock_timestamp() - interval '30 minutes' from generate_series(1, 184) g;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.send_message(c1, 'saatlik');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^message:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 61 and 3600 then
    raise exception 'TEST BAŞARISIZ: saatlik mesaj sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;

  update messages set created_at = created_at - interval '2 hours' where sender_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(c1, 'serbest');
  c2 := public.start_conversation(v_l[2], 'x');
  c3 := public.start_conversation(v_l[3], 'x');
  perform public.start_conversation(v_l[4], 'x');
  perform public.start_conversation(v_l[5], 'x');
  v_state := null;
  begin
    perform public.start_conversation(v_l[6], 'x');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^conversation:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 600 then
    raise exception 'TEST BAŞARISIZ: 10 dakikalık yeni konuşma sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;

  update conversations set created_at = created_at - interval '11 minutes' where buyer_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.start_conversation(v_l[6], 'x');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^conversation:[0-9]+$' or split_part(v_hint, ':', 2)::int < 601 then
    raise exception 'TEST BAŞARISIZ: yeni hesap günlük konuşma sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;
  update profiles set created_at = now() - interval '2 days' where id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.start_conversation(v_l[6], 'x');
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  for i in 2..6 loop
    perform public.start_conversation(v_l[i], 'c' || i);
  end loop;
  v_state := null;
  begin
    perform public.start_conversation(v_l[7], 'c7');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^conversation:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 600 then
    raise exception 'TEST BAŞARISIZ: eski hesap 10 dakikalık sınır (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;
  update conversations set created_at = created_at - interval '11 minutes' where buyer_id = v_c;
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.start_conversation(v_l[7], 'c7');
  reset role;
  insert into conversations (listing_id, buyer_id, seller_id, listing_title, created_at)
  select null, v_c, v_a, 'h', clock_timestamp() - interval '5 hours' from generate_series(1, 14);
  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.start_conversation(v_l[8], 'c8');
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR001' or v_hint !~ '^conversation:[0-9]+$' or split_part(v_hint, ':', 2)::int < 601 then
    raise exception 'TEST BAŞARISIZ: günlük 20 konuşma sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  d1 := public.start_conversation(v_l[1], v_x);
  d2 := public.start_conversation(v_l[2], v_x);
  d3 := public.start_conversation(v_l[3], v_x);
  d4 := public.start_conversation(v_l[4], v_x);
  d5 := public.start_conversation(v_l[5], v_x);
  reset role;
  update conversations set created_at = created_at - interval '11 minutes' where buyer_id = v_d;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  d6 := public.start_conversation(v_l[6], 'k1');
  v_state := null;
  begin
    perform public.send_message(d6, upper(v_x));
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR002' or v_hint !~ '^duplicate:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 3600 then
    raise exception 'TEST BAŞARISIZ: kopya mesaj sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  perform public.send_message(d1, v_x);
  foreach s in array array['Evet', 'Evet', 'Evet', 'Evet', 'Evet', 'Evet'] loop
    perform public.send_message(d6, s);
  end loop;
  perform public.send_message(d6, 'Farklı bir uzun mesaj metni burada');
  reset role;
  update messages set created_at = created_at - interval '2 hours' where sender_id = v_d and lower(body) = lower(v_x);
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(d6, v_x);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(c2, 'cevap2');
  v_ok := false;
  begin
    perform public.start_conversation(v_l[1], 'kendi ilanım');
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: kendi ilanına yazma hatası değişti'; end if;
  insert into blocks (blocker_id, blocked_id) values (v_a, v_b);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.send_message(c1, 'engelli');
  exception when others then
    v_state := sqlstate;
  end;
  if v_state is distinct from '42501' then raise exception 'TEST BAŞARISIZ: engelde hata kodu değişti (%)', v_state; end if;
  v_ok := false;
  begin
    perform public.send_message(c1, '   ');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: engelli gönderimde doğrulamadan önce yetki denetimi yapılmadı'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.report_conversation(c1, 'taciz', null);
  delete from blocks where blocker_id = v_a and blocked_id = v_b;
  reset role;
  if not exists (select 1 from conversation_reports where reporter_id = v_a and conversation_id = c1 and reported_user_id = v_b and reason = 'taciz') then
    raise exception 'TEST BAŞARISIZ: engelleyen şikayet edemedi';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.report_conversation(c1, 'spam', null);
  perform public.report_conversation(c2, 'sahte_dolandiricilik', E'  yeterince uzun not  ');
  reset role;
  select jsonb_array_length(evidence) into v_n from conversation_reports where reporter_id = v_b and conversation_id = c1;
  if v_n <> 30 then raise exception 'TEST BAŞARISIZ: c1 kanıt uzunluğu % (beklenen 30)', v_n; end if;
  select evidence, note into v_json, s from conversation_reports where reporter_id = v_b and conversation_id = c2;
  if jsonb_array_length(v_json) <> 2 or v_json -> 0 ->> 'sender' <> 'reporter' or v_json -> 1 ->> 'sender' <> 'reported'
     or v_json -> 1 ->> 'body' <> 'cevap2' then
    raise exception 'TEST BAŞARISIZ: c2 kanıtı yanlış (%)', v_json;
  end if;
  if s <> 'yeterince uzun not' then raise exception 'TEST BAŞARISIZ: not kırpılmadı (%)', s; end if;
  if not exists (select 1 from conversation_reports where reporter_id = v_b and conversation_id = c2 and reported_user_id = v_a and status = 'open' and listing_title = 'L02') then
    raise exception 'TEST BAŞARISIZ: şikayet kopya alanları yanlış';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.report_conversation(c1, 'spam', null);
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR003' or v_hint !~ '^conversation_report:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 86400 then
    raise exception 'TEST BAŞARISIZ: aynı konuşmayı tekrar şikayet (durum %, ipucu %)', v_state, v_hint;
  end if;
  foreach s in array array['hile', ''] loop
    v_ok := false;
    begin
      perform public.report_conversation(c3, s, null);
    exception when invalid_parameter_value then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: geçersiz sebep kabul edildi (%)', s; end if;
  end loop;
  v_ok := false;
  begin
    perform public.report_conversation(c3, null, null);
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: null sebep kabul edildi'; end if;
  v_ok := false;
  begin
    perform public.report_conversation(c3, 'diger', 'abc');
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: kısa "diğer" notu kabul edildi'; end if;
  v_ok := false;
  begin
    perform public.report_conversation(c3, 'spam', repeat('n', 501));
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: 501 karakterlik not kabul edildi'; end if;
  reset role;
  select count(*) into v_n from conversation_reports where reporter_id = v_b;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: reddedilen şikayetler eklendi (%)', v_n; end if;

  insert into conversation_reports (reporter_id, conversation_id, reported_user_id, reason, created_at)
  select v_b, null, v_a, 'spam', clock_timestamp() - interval '1 hour' from generate_series(1, 8);
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_state := null;
  begin
    perform public.report_conversation(c3, 'spam', null);
  exception when others then
    v_state := sqlstate;
    get stacked diagnostics v_hint = pg_exception_hint;
  end;
  if v_state is distinct from 'MR003' or v_hint !~ '^daily_report:[0-9]+$' or split_part(v_hint, ':', 2)::int not between 1 and 86400 then
    raise exception 'TEST BAŞARISIZ: günlük şikayet sınırı (durum %, ipucu %)', v_state, v_hint;
  end if;
  reset role;
  update conversation_reports set created_at = created_at - interval '2 days' where reporter_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.report_conversation(c3, 'diger', 'yeterince uzun bir not');
  perform public.report_conversation(c1, 'uygunsuz_icerik', null);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_e, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.report_conversation(c1, 'spam', null);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: üçüncü kişi şikayet edebildi'; end if;
  v_ok := false;
  begin
    perform public.send_message(c1, 'sızma');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: üçüncü kişi mesaj gönderebildi'; end if;
  reset role;

  foreach v_hint in array array[v_a::text, v_b::text, v_e::text] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_hint::uuid, 'role', 'authenticated')::text, true);
    set local role authenticated;
    foreach s in array array[
      'select count(*) from public.conversation_reports',
      'select * from public.conversation_reports',
      'select id from public.conversation_reports',
      'insert into public.conversation_reports (reported_user_id, reason) values (''' || v_a || ''', ''spam'')',
      'update public.conversation_reports set status = ''dismissed''',
      'delete from public.conversation_reports'
    ] loop
      v_ok := false;
      begin
        execute s;
      exception when insufficient_privilege then v_ok := true; end;
      if not v_ok then raise exception 'TEST BAŞARISIZ: istemci conversation_reports erişebildi: %', s; end if;
    end loop;
    reset role;
  end loop;

  set local role anon;
  foreach s in array array[
    'select count(*) from public.conversation_reports',
    'select public.report_conversation(null, ''spam'', null)',
    'select public.send_message(null, ''x'')',
    'select public.start_conversation(null, ''x'')'
  ] loop
    v_ok := false;
    begin
      execute s;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: anon erişebildi: %', s; end if;
  end loop;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  foreach s in array array[
    'select public.report_conversation(null, ''spam'', null)',
    'select public.send_message(null, ''x'')',
    'select public.start_conversation(null, ''x'')'
  ] loop
    v_ok := false;
    begin
      execute s;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz çağrı hata vermedi: %', s; end if;
  end loop;
  reset role;

  foreach s in array array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger'] loop
    if has_table_privilege('authenticated', 'public.conversation_reports', s) or has_table_privilege('anon', 'public.conversation_reports', s) then
      raise exception 'TEST BAŞARISIZ: istemci rolünde % yetkisi var', s;
    end if;
  end loop;
  if not has_table_privilege('service_role', 'public.conversation_reports', 'select') then
    raise exception 'TEST BAŞARISIZ: service_role okuyamıyor';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.conversation_reports'::regclass) then
    raise exception 'TEST BAŞARISIZ: conversation_reports RLS kapalı';
  end if;
  select count(*) into v_n from pg_policies where schemaname = 'public' and tablename = 'conversation_reports';
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: conversation_reports üzerinde politika var (%)', v_n; end if;
  select count(*) into v_n from pg_indexes
  where schemaname = 'public' and indexname in ('messages_sender_created_idx', 'conversations_buyer_created_idx');
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: yeni indeksler yok (%)', v_n; end if;

  for r in
    select p.proname, p.prosecdef, array_to_string(p.proconfig, ',') as cfg, p.proacl::text as acl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('start_conversation', 'send_message', 'report_conversation', 'messaging_retry_after')
  loop
    if not r.prosecdef then raise exception 'TEST BAŞARISIZ: % security definer değil', r.proname; end if;
    if r.cfg is null or r.cfg not like '%search_path=%' then raise exception 'TEST BAŞARISIZ: % search_path ayarlı değil', r.proname; end if;
    if r.acl is null or r.acl ~ '(^|[{,])=X/' or r.acl ~ '(^|[{,])anon=' then raise exception 'TEST BAŞARISIZ: % public/anon execute yetkisi var (%)', r.proname, r.acl; end if;
    if r.proname = 'messaging_retry_after' and r.acl ~ '(^|[{,])authenticated=' then raise exception 'TEST BAŞARISIZ: yardımcı fonksiyon authenticated''a açık'; end if;
    if r.proname <> 'messaging_retry_after' and r.acl !~ '(^|[{,])authenticated=X/' then raise exception 'TEST BAŞARISIZ: % authenticated''a açık değil', r.proname; end if;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated')::text, true);
  set local role authenticated;
  cf := public.start_conversation(v_l[9], 'x1');
  perform public.report_conversation(cf, 'spam', null);
  reset role;
  delete from auth.users where id = v_f;
  select * into r from conversation_reports where reported_user_id = v_a and listing_title = 'L09';
  if not found then raise exception 'TEST BAŞARISIZ: hesap silinince şikayet gitti'; end if;
  if r.reporter_id is not null or r.conversation_id is not null or jsonb_array_length(r.evidence) <> 1
     or r.evidence -> 0 ->> 'body' <> 'x1' then
    raise exception 'TEST BAŞARISIZ: silinen hesabın şikayeti beklenen gibi değil';
  end if;
  if exists (select 1 from conversations where id = cf) then
    raise exception 'TEST BAŞARISIZ: silinen hesabın konuşması kaldı';
  end if;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end $$;
