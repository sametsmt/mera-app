-- 0008_profile_photo_phone: profil fotoğrafı (avatars bucket), gizli telefon numarası ve profiles okuma yetkisinin daraltılması.
-- Bağımlılık: 0001_profiles.sql (public.profiles, public.set_updated_at()), 0002_listings.sql (public.listings),
--             0006_reports_blocks.sql (public.blocks).
--
-- 1) profiles: tablo düzeyindeki SELECT kaldırılır, yalnızca kimlik/görünüm kolonları kolon düzeyinde açılır.
--    Böylece eski phone / phone_verified kolonları (0001'den kalma, hep null) ve ileride eklenecek kolonlar
--    otomatik olarak herkese açık olmaz. Okunabilir kolonlar: id, full_name, avatar_url, account_type, city,
--    district, created_at, updated_at. İSTEMCİ KODU select('*') KULLANMAMALI (useProfile açık kolon listesi kullanır).
-- 2) profile_private: telefon numarası ve "ilanlarımda göster" bayrağı. Satırı YALNIZCA sahibi okur ve yazar;
--    başkası hiçbir yolla (doğrudan sorgu, gömme) okuyamaz. Numara doğrulanmaz (SMS yok).
-- 3) get_listing_phone(listing_id): ilan sahibinin numarasını yalnızca show_phone = true iken döndürür.
--    security definer olduğu için RLS'i atlar; bu yüzden ilan görünürlüğü ve engelleme koşullarını kendisi uygular
--    (ilan görünürlüğü: aktif ve süresi dolmamış ya da çağıranın kendi ilanı) ve engelleme koşullarını kendisi uygular.
--    Engelleme İKİ YÖNLÜDÜR: çağıran satıcıyı engellemişse YA DA satıcı çağıranı engellemişse null. (Bu fonksiyon,
--    listings_hide_blocked_sellers politikasından bilerek daha sıkıdır; ilan görünürlük politikasına dokunulmaz.)
--    Aksi halde null.
-- 4) avatars bucket: public okuma (public URL), yazma/silme yalnızca kendi klasörü ({auth.uid()}/...). Dosya adı her
--    yüklemede yenidir (önbellek); eski dosyayı istemci siler.
--
-- Hesap silme: profile_private satırı profiles -> auth.users cascade zinciriyle silinir. Storage dosyalarını
-- delete_my_account silemez; uygulama (src/lib/account.ts) avatars/{user_id} klasörünü ÖNCE siler.
--
-- Geri alma (sırayla; avatars için önce bucket'taki dosyalar silinmeli):
--   drop function public.get_listing_phone(uuid);
--   drop table public.profile_private;
--   drop policy "avatars_objects_insert_own" on storage.objects;
--   drop policy "avatars_objects_select_own" on storage.objects;
--   drop policy "avatars_objects_delete_own" on storage.objects;
--   delete from storage.buckets where id = 'avatars';
--   grant select on table public.profiles to authenticated;   -- 0001'deki tablo düzeyi yetkiye dönüş

------------------------------------------------------------------------------
-- 1. profiles: kolon düzeyinde SELECT
------------------------------------------------------------------------------

-- RLS (profiles_select_authenticated, using (true)) satırları açar; hangi kolonların okunabildiğini bu yetki belirler.
-- UPDATE yetkisi (full_name, avatar_url, city, district) 0001'den olduğu gibi kalır.
revoke select on table public.profiles from authenticated;
grant select (id, full_name, avatar_url, account_type, city, district, created_at, updated_at)
  on table public.profiles to authenticated;

------------------------------------------------------------------------------
-- 2. profile_private
------------------------------------------------------------------------------

create table public.profile_private (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  -- Normalize biçim: 05XXXXXXXXX (11 hane). Doğrulama istemcide yapılır; burada yalnızca biçim güvencesi.
  phone      text check (phone is null or phone ~ '^05[0-9]{9}$'),
  show_phone boolean not null default false,
  updated_at timestamptz not null default now(),
  -- Numarasız "göster" olamaz.
  constraint profile_private_show_needs_phone check (not show_phone or phone is not null)
);

create trigger profile_private_set_updated_at
  before update on public.profile_private
  for each row execute function public.set_updated_at();

alter table public.profile_private enable row level security;

create policy "profile_private_select_own"
  on public.profile_private for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "profile_private_insert_own"
  on public.profile_private for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "profile_private_update_own"
  on public.profile_private for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- DELETE için policy ve yetki yok: satır yalnızca hesap silinirken cascade ile gider. anon/public erişimi kapalı.
revoke all on table public.profile_private from anon, authenticated;
grant select (user_id, phone, show_phone) on table public.profile_private to authenticated;
grant insert (user_id, phone, show_phone) on table public.profile_private to authenticated;
-- user_id de UPDATE listesinde: PostgREST upsert (on conflict do update) SET listesine user_id'yi de koyar; yetki
-- olmazsa ikinci kayıtta permission denied olur. Güvenlik with check (user_id = auth.uid()) ile korunur: başkasının
-- user_id'sine yazmak ya da satırı başkasına taşımak reddedilir.
grant update (user_id, phone, show_phone) on table public.profile_private to authenticated;

------------------------------------------------------------------------------
-- 3. get_listing_phone
------------------------------------------------------------------------------

-- Argüman: ilan id. Dönüş: numara (05XXXXXXXXX) ya da null. Hata mesajı ayrıştırması yok: ilanın varlığı, sahibi,
-- engel durumu ve bayrağın değeri dönüş değerinden (hep null) anlaşılamaz.
create function public.get_listing_phone(p_listing_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_seller uuid;
  v_phone  text;
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  select l.seller_id into v_seller
  from public.listings l
  where l.id = p_listing_id
    and ((l.status = 'active' and l.expires_at > now()) or l.seller_id = v_uid)
    -- İki yönlü engel: ben satıcıyı engelledim YA DA satıcı beni engelledi.
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = v_uid and b.blocked_id = l.seller_id)
         or (b.blocker_id = l.seller_id and b.blocked_id = v_uid)
    );
  if v_seller is null then
    return null;
  end if;

  select pp.phone into v_phone
  from public.profile_private pp
  where pp.user_id = v_seller
    and pp.show_phone
    and pp.phone is not null;

  return v_phone;
end;
$$;

revoke execute on function public.get_listing_phone(uuid) from public, anon;
grant execute on function public.get_listing_phone(uuid) to authenticated;

------------------------------------------------------------------------------
-- 4. avatars bucket
------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Okuma public URL ile yapılır; anon için storage.objects policy'si yok (listeleme kapalı).
-- Kullanıcı yalnızca kendi klasöründe ({auth.uid()}/...) işlem yapar. UPDATE policy'si yok: her yükleme yeni dosyadır.
create policy "avatars_objects_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- DELETE ... RETURNING SELECT policy'sini de uygular; silme için kendi klasörünü okuyabilmeli.
create policy "avatars_objects_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars_objects_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
