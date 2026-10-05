-- 0005_favorites: kullanıcı favorileri (Aşama 3B).
-- Bağımlılık: 0001_profiles.sql (public.profiles), 0002_listings.sql (public.listings).

create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Bileşik anahtar: aynı kullanıcı aynı ilanı iki kez favorileyemez.
  primary key (user_id, listing_id)
);

-- İlan silinince cascade, ilan bazlı aramalar için.
create index favorites_listing_id_idx on public.favorites (listing_id);
-- Favorilerim listesi: kullanıcının favorileri, en yeni üstte.
create index favorites_user_id_created_at_idx on public.favorites (user_id, created_at desc);

alter table public.favorites enable row level security;

-- Kullanıcı yalnızca kendi favorilerini okur. (Favori sayısı hiçbir yerde başkasına açılmaz.)
create policy "favorites_select_own"
  on public.favorites for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Yalnızca kendi adına ve yalnızca şu an herkese görünen (active, süresi dolmamış) ve
-- başkasına ait bir ilan favorilenebilir. Başkasının pending/removed/sold/rejected/süresi dolmuş
-- ilanı ve kendi ilanı eklenemez. Alt sorgu listings RLS'ine de tabidir.
create policy "favorites_insert_own"
  on public.favorites for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'active'
        and l.expires_at > now()
        and l.seller_id <> (select auth.uid())
    )
  );

create policy "favorites_delete_own"
  on public.favorites for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- UPDATE politikası ve grant'i yok. anon yetkisiz.
-- created_at istemciden yazılamaz (INSERT yetkisi kolon bazlı).
revoke all on table public.favorites from anon, authenticated;
grant select on table public.favorites to authenticated;
grant insert (user_id, listing_id) on table public.favorites to authenticated;
grant delete on table public.favorites to authenticated;
