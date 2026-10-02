-- 0002_listings: ilanlar, referans tabloları, ilan fotoğrafları ve storage.
-- Bağımlılık: 0001_profiles.sql (public.profiles, public.set_updated_at()).

------------------------------------------------------------------------------
-- 1. Referans tabloları
------------------------------------------------------------------------------

create table public.categories (
  id         int generated always as identity primary key,
  slug       text not null unique,
  name       text not null,
  sort_order int not null default 0
);

create table public.animal_classes (
  id          int generated always as identity primary key,
  category_id int not null references public.categories (id) on delete cascade,
  name        text not null,
  sort_order  int not null default 0,
  unique (category_id, name)
);

create table public.breeds (
  id          int generated always as identity primary key,
  category_id int not null references public.categories (id) on delete cascade,
  name        text not null,
  sort_order  int not null default 0,
  unique (category_id, name)
);

create index animal_classes_category_id_idx on public.animal_classes (category_id);
create index breeds_category_id_idx on public.breeds (category_id);

-- Başlangıç verisi
insert into public.categories (slug, name, sort_order) values
  ('buyukbas', 'Büyükbaş', 1),
  ('kucukbas', 'Küçükbaş', 2),
  ('kanatli',  'Kanatlı',  3);

insert into public.animal_classes (category_id, name, sort_order)
select c.id, v.name, v.sort_order
from (values
  ('buyukbas', 'İnek',   1),
  ('buyukbas', 'Düve',   2),
  ('buyukbas', 'Tosun',  3),
  ('buyukbas', 'Boğa',   4),
  ('buyukbas', 'Öküz',   5),
  ('buyukbas', 'Buzağı', 6),
  ('kucukbas', 'Koyun',  1),
  ('kucukbas', 'Koç',    2),
  ('kucukbas', 'Kuzu',   3),
  ('kucukbas', 'Keçi',   4),
  ('kucukbas', 'Teke',   5),
  ('kucukbas', 'Oğlak',  6),
  ('kanatli',  'Tavuk',  1),
  ('kanatli',  'Horoz',  2),
  ('kanatli',  'Civciv', 3)
) as v (slug, name, sort_order)
join public.categories c on c.slug = v.slug;

insert into public.breeds (category_id, name, sort_order)
select c.id, v.name, v.sort_order
from (values
  ('buyukbas', 'Holstein',      1),
  ('buyukbas', 'Simental',      2),
  ('buyukbas', 'Montofon',      3),
  ('buyukbas', 'Jersey',        4),
  ('buyukbas', 'Angus',         5),
  ('buyukbas', 'Şarole',        6),
  ('buyukbas', 'Yerli Kara',    7),
  ('buyukbas', 'Diğer',         8),
  ('kucukbas', 'Akkaraman',     1),
  ('kucukbas', 'Merinos',       2),
  ('kucukbas', 'Kıvırcık',      3),
  ('kucukbas', 'Sakız',         4),
  ('kucukbas', 'Karayaka',      5),
  ('kucukbas', 'İvesi',         6),
  ('kucukbas', 'Saanen',        7),
  ('kucukbas', 'Kıl Keçisi',    8),
  ('kucukbas', 'Tiftik Keçisi', 9),
  ('kucukbas', 'Diğer',         10),
  ('kanatli',  'Köy',           1),
  ('kanatli',  'Diğer',         2)
) as v (slug, name, sort_order)
join public.categories c on c.slug = v.slug;

alter table public.categories     enable row level security;
alter table public.animal_classes enable row level security;
alter table public.breeds         enable row level security;

create policy "categories_select_authenticated"
  on public.categories for select to authenticated using (true);
create policy "animal_classes_select_authenticated"
  on public.animal_classes for select to authenticated using (true);
create policy "breeds_select_authenticated"
  on public.breeds for select to authenticated using (true);

revoke all on table public.categories, public.animal_classes, public.breeds
  from anon, authenticated;
grant select on table public.categories, public.animal_classes, public.breeds
  to authenticated;

------------------------------------------------------------------------------
-- 2. listings
------------------------------------------------------------------------------

create table public.listings (
  id               uuid primary key default gen_random_uuid(),
  seller_id        uuid not null references public.profiles (id) on delete cascade,
  category_id      int not null references public.categories (id),
  animal_class_id  int not null references public.animal_classes (id),
  breed_id         int references public.breeds (id),
  title            text not null check (char_length(title) between 3 and 100),
  description      text check (char_length(description) <= 2000),
  price            numeric(12, 2) not null check (price > 0),
  price_negotiable boolean not null default false,
  quantity         integer not null default 1 check (quantity >= 1),
  gender           text check (gender in ('erkek', 'disi', 'karisik')),
  age_months       integer check (age_months >= 0),
  weight_kg        numeric(7, 1) check (weight_kg > 0),
  city             text not null,
  district         text not null,
  contact_phone    text,
  status           text not null default 'active'
                   check (status in ('active', 'sold', 'removed', 'pending', 'rejected')),
  expires_at       timestamptz not null default now() + interval '30 days',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index listings_status_created_at_idx on public.listings (status, created_at desc);
create index listings_category_id_idx on public.listings (category_id);
create index listings_seller_id_idx on public.listings (seller_id);
create index listings_city_idx on public.listings (city);

-- İş kuralları: kategori tutarlılığı, değişmez kolonlar, status geçişleri.
-- Muafiyet yalnızca service_role içindir (moderasyon); authenticated için asla.
create function public.listings_guard()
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
    if new.seller_id is distinct from old.seller_id then
      raise exception 'seller_id değiştirilemez' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'created_at değiştirilemez' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and not is_service then
      if old.status in ('pending', 'rejected') then
        raise exception 'Moderasyondaki ilanın durumu değiştirilemez'
          using errcode = '42501';
      end if;
      if new.status not in ('active', 'sold', 'removed') then
        raise exception 'Bu duruma geçiş yapılamaz: %', new.status
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger listings_guard
  before insert or update on public.listings
  for each row execute function public.listings_guard();

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

alter table public.listings enable row level security;

create policy "listings_select_visible"
  on public.listings for select
  to authenticated
  using (
    (status = 'active' and expires_at > now())
    or seller_id = (select auth.uid())
  );

create policy "listings_insert_own"
  on public.listings for insert
  to authenticated
  with check (seller_id = (select auth.uid()));

create policy "listings_update_own"
  on public.listings for update
  to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

create policy "listings_delete_own"
  on public.listings for delete
  to authenticated
  using (seller_id = (select auth.uid()));

-- Column-level yetki: expires_at, created_at, updated_at, id istemciden yazılamaz.
-- status INSERT'te verilmez (default 'active'); UPDATE'te trigger geçişleri sınırlar.
revoke all on table public.listings from anon, authenticated;
grant select on table public.listings to authenticated;
grant insert (
  seller_id, category_id, animal_class_id, breed_id, title, description,
  price, price_negotiable, quantity, gender, age_months, weight_kg,
  city, district, contact_phone
) on table public.listings to authenticated;
grant update (
  category_id, animal_class_id, breed_id, title, description,
  price, price_negotiable, quantity, gender, age_months, weight_kg,
  city, district, contact_phone, status
) on table public.listings to authenticated;
grant delete on table public.listings to authenticated;

------------------------------------------------------------------------------
-- 3. listing_images
------------------------------------------------------------------------------

create table public.listing_images (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  path       text not null,
  position   int not null default 0,
  created_at timestamptz not null default now()
);

create index listing_images_listing_id_idx on public.listing_images (listing_id);

-- İlan başına en fazla 8 fotoğraf. Eşzamanlı eklemeleri sıralamak için ilan satırı kilitlenir.
create function public.listing_images_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.listings where id = new.listing_id for update;

  if (
    select count(*) from public.listing_images where listing_id = new.listing_id
  ) >= 8 then
    raise exception 'Bir ilana en fazla 8 fotoğraf eklenebilir'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger listing_images_limit
  before insert on public.listing_images
  for each row execute function public.listing_images_limit();

alter table public.listing_images enable row level security;

-- Alt sorgular listings RLS'ine tabidir: yalnızca ilanı görebilen fotoğrafı görür.
create policy "listing_images_select_visible"
  on public.listing_images for select
  to authenticated
  using (
    exists (select 1 from public.listings l where l.id = listing_id)
  );

create policy "listing_images_insert_owner"
  on public.listing_images for insert
  to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
    and starts_with(path, (select auth.uid())::text || '/')
  );

create policy "listing_images_update_owner"
  on public.listing_images for update
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
  );

create policy "listing_images_delete_owner"
  on public.listing_images for delete
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
  );

-- UPDATE yalnızca position için açık: path ve listing_id değiştirilemez.
revoke all on table public.listing_images from anon, authenticated;
grant select on table public.listing_images to authenticated;
grant insert (listing_id, path, position) on table public.listing_images to authenticated;
grant update (position) on table public.listing_images to authenticated;
grant delete on table public.listing_images to authenticated;

------------------------------------------------------------------------------
-- 4. Storage: listing-images bucket
------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Okuma public URL ile yapılır; anon için storage.objects policy'si yok (listeleme kapalı).
-- Kullanıcı yalnızca kendi klasöründe ({auth.uid()}/...) işlem yapar.
create policy "listing_images_objects_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- DELETE ... RETURNING, SELECT policy'sini de uygular; silme için kendi klasörünü okuyabilmeli.
create policy "listing_images_objects_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "listing_images_objects_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

------------------------------------------------------------------------------
-- 5. Trigger fonksiyonları istemciden çağrılamasın
------------------------------------------------------------------------------

revoke execute on function public.listings_guard() from public, anon, authenticated;
revoke execute on function public.listing_images_limit() from public, anon, authenticated;
