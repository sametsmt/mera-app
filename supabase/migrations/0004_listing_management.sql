-- 0004_listing_management: ilan yönetimi (Aşama 2D).
-- Bağımlılık: 0002_listings.sql (public.listings, public.listings_guard()).
--
-- 1) listings_guard sıkılaştırılır:
--    - removed durumundaki ilanın status'ü kullanıcı tarafından değiştirilemez (removed -> active kapalı).
--      sold -> active ve active -> removed/sold açık kalır.
--    - pending/rejected ilanda service_role dışında HER UPDATE reddedilir (içerik dahil).
--      DELETE guard'a takılmaz: kullanıcı kendi pending/rejected ilanını silebilir.
-- 2) renew_listing(uuid) RPC: ilan süresini yeniler.
--
-- Not: create or replace function mevcut yetkileri (execute revoke'ları) korur; trigger
-- fonksiyonu istemciden çağrılamaz durumda kalır.

------------------------------------------------------------------------------
-- 1. listings_guard
------------------------------------------------------------------------------

create or replace function public.listings_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_service boolean := coalesce((select auth.role()), '') = 'service_role';
begin
  if not exists (
    select 1 from public.animal_classes ac
    where ac.id = new.animal_class_id and ac.category_id = new.category_id
  ) then
    raise exception 'animal_class_id seçilen kategoriye ait değil'
      using errcode = '23514';
  end if;

  if new.breed_id is not null and not exists (
    select 1 from public.breeds b
    where b.id = new.breed_id and b.category_id = new.category_id
  ) then
    raise exception 'breed_id seçilen kategoriye ait değil'
      using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if not is_service and new.status <> 'active' then
      raise exception 'Yeni ilan yalnızca active durumunda oluşturulabilir'
        using errcode = '42501';
    end if;
  else
    -- Moderasyondaki ilan istemciden hiç güncellenemez.
    -- TODO (Aşama 5): admin kolu eklenecek (ör. admin rolü / claim kontrolü); şimdilik yalnızca service_role.
    if not is_service and old.status in ('pending', 'rejected') then
      raise exception 'Moderasyondaki ilan güncellenemez'
        using errcode = '42501';
    end if;

    if new.seller_id is distinct from old.seller_id then
      raise exception 'seller_id değiştirilemez' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'created_at değiştirilemez' using errcode = '42501';
    end if;

    if new.status is distinct from old.status and not is_service then
      if new.status not in ('active', 'sold', 'removed') then
        raise exception 'Bu duruma geçiş yapılamaz: %', new.status
          using errcode = '42501';
      end if;
      -- removed son durumdur: ne active ne sold'a dönebilir (kullanıcı yalnızca silebilir).
      if old.status = 'removed' then
        raise exception 'Kaldırılan ilanın durumu değiştirilemez'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

------------------------------------------------------------------------------
-- 2. renew_listing
------------------------------------------------------------------------------

-- Yalnızca ilan sahibi, yalnızca active ilan ve süresi dolmuş ya da kalan süre <= 7 gün ise yeniler.
-- Yeni süre için "expires_at = default" kullanılır: tek kaynak listings.expires_at default'u
-- (0002'de now() + 30 gün); iki yerde ayrı süre tutulmaz.
-- Tek hata mesajı: ilanın varlığı/sahibi bilgisi sızdırılmaz.
create function public.renew_listing(p_listing_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_expires timestamptz;
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  update public.listings
     set expires_at = default
   where id = p_listing_id
     and seller_id = v_uid
     and status = 'active'
     and expires_at <= now() + interval '7 days'
  returning expires_at into v_expires;

  if v_expires is null then
    raise exception 'İlan yenilenemez' using errcode = '42501';
  end if;

  return v_expires;
end;
$$;

revoke execute on function public.renew_listing(uuid) from public, anon;
grant execute on function public.renew_listing(uuid) to authenticated;
