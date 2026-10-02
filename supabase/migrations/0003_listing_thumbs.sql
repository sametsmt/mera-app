-- 0003_listing_thumbs: ilan fotoğrafları için küçük resim (thumbnail) yolu.
-- Bağımlılık: 0002_listings.sql (public.listing_images ve policy'leri).

-- Eski kayıtlar null kalır; istemci null durumunda tam boyuta (path) düşer.
alter table public.listing_images
  add column thumb_path text;

-- INSERT policy: path {uid}/ ile, thumb_path ise {uid}/thumbs/ ile başlamalı (ya da null).
drop policy "listing_images_insert_owner" on public.listing_images;

create policy "listing_images_insert_owner"
  on public.listing_images for insert
  to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = (select auth.uid())
    )
    and starts_with(path, (select auth.uid())::text || '/')
    and (
      thumb_path is null
      or starts_with(thumb_path, (select auth.uid())::text || '/thumbs/')
    )
  );

-- Column-level INSERT yetkisi kolon bazlı olduğundan thumb_path için ayrıca verilmeli.
-- UPDATE yetkisi yalnızca position'da kaldığı için thumb_path sonradan değiştirilemez.
grant insert (thumb_path) on table public.listing_images to authenticated;
