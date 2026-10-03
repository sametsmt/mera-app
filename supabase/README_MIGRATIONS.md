# Migration'lar

Migration'lar SQL Editor'den elle çalıştırılır (`db push` kullanılmaz). Sırayla çalıştır: `0001_profiles.sql`, `0002_listings.sql`, `0003_listing_thumbs.sql`, `0004_listing_management.sql`.

Yeni migration'dan önce bu klasördeki dosyaları listele ve kullanılmamış sıradaki numarayı al. Uygulandığını varsayma: SQL Editor'de çalıştırıp Table Editor'dan doğrula.

## 0001_profiles.sql
- `profiles` tablosunu (id → `auth.users`, ad, avatar, telefon, `phone_verified`, `account_type`, il/ilçe) ve `set_updated_at()` ile `handle_new_user()` fonksiyonlarını oluşturur. `handle_new_user` (security definer) `auth.users` insert trigger'ı ile her yeni kullanıcıya profil satırı açar.
- RLS açık, `anon` yetkisiz. Giriş yapmış herkes tüm profilleri okur; yalnızca kendi satırını ve yalnızca `full_name`, `avatar_url`, `city`, `district` kolonlarını günceller. `phone`, `phone_verified`, `account_type` istemciden yazılamaz. INSERT/DELETE istemciye kapalı.
- Trigger fonksiyonları istemciden çağrılamaz (`revoke execute`).

## 0002_listings.sql
- Referans tabloları `categories`, `animal_classes`, `breeds` (seed verisiyle) ve `listings`, `listing_images` tablolarını oluşturur.
- RLS hepsinde açık, `anon` yetkisiz. İlanlar yalnızca giriş yapmış kullanıcıya açık: aktif ve süresi dolmamış ilanlar ya da kendi ilanı.
- `expires_at` istemciden yazılamaz (yenileme Aşama 2D'de `renew_listing` RPC ile gelecek). Status geçişlerini ve kategori/sınıf/ırk tutarlılığını trigger denetler; 9. fotoğraf eklenemez.
- Public `listing-images` bucket'ını (5 MB, jpeg/png/webp) ve `{auth.uid()}/...` klasör politikalarını kurar.
- Çalıştırma: SQL Editor → New query → dosyanın tamamını yapıştır → Run. Yarım kalma riskine karşı dosyayı `begin;` ve `commit;` arasına alabilirsin.
- Not: `pending`/`rejected` geçişleri yalnızca `service_role` ile yapılır; SQL Editor'deki doğrudan (JWT'siz) güncellemeler bu muafiyeti almaz.

## 0003_listing_thumbs.sql
- `listing_images`'a nullable `thumb_path` kolonu ekler (~480 px küçük resim yolu: `{uid}/thumbs/{uuid}.jpg`). Eski kayıtlar null kalır; uygulama null durumunda tam boyuta (`path`) düşer.
- INSERT policy'sini yeniden yazar: `path` `{uid}/` ile, `thumb_path` ise null ya da `{uid}/thumbs/` ile başlamalı. Insert yetkisi kolon bazlı olduğu için `grant insert (thumb_path)` eklenir (yoksa insert `permission denied` verir).
- UPDATE yetkisi yalnızca `position`'da kaldığı için `thumb_path` sonradan değiştirilemez (ayrı trigger gerekmez).
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0002'den sonra çalıştırılmalı.

### RLS testleri (0003)
`<A>` bir kullanıcının `profiles.id` değeri, `<B>` başka bir kullanıcınınki. Her test kendi `begin`/`rollback` bloğunda.

```sql
-- Ortak hazırlık (her bloğun başına): A'nın ilanı
begin;
insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
select '11111111-1111-1111-1111-111111111111', '<A>', c.id, ac.id, 'Test inek', 1000, 'Konya', 'Selçuklu'
from categories c join animal_classes ac on ac.category_id = c.id
where c.slug = 'buyukbas' and ac.name = 'İnek';
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;

-- 1) Başka kullanıcının klasörüne thumb_path → reddedilmeli
--    "new row violates row-level security policy"
insert into listing_images (listing_id, path, thumb_path)
values ('11111111-1111-1111-1111-111111111111', '<A>/a.jpg', '<B>/thumbs/b.jpg');
rollback;
```
```sql
-- 2) Kendi klasöründe ama thumbs/ dışında → reddedilmeli
--    "new row violates row-level security policy"
-- (aynı hazırlık bloğunu çalıştır, sonra:)
insert into listing_images (listing_id, path, thumb_path)
values ('11111111-1111-1111-1111-111111111111', '<A>/a.jpg', '<A>/a-thumb.jpg');
rollback;
```
```sql
-- 3) Geçerli thumb eklenir, sonra thumb_path güncellemesi → permission denied
-- (aynı hazırlık bloğunu çalıştır, sonra:)
insert into listing_images (listing_id, path, thumb_path)
values ('11111111-1111-1111-1111-111111111111', '<A>/a.jpg', '<A>/thumbs/a.jpg');   -- başarılı
update listing_images set thumb_path = '<A>/thumbs/x.jpg'
where listing_id = '11111111-1111-1111-1111-111111111111';
-- beklenen: "permission denied for table listing_images"
rollback;
```

## 0004_listing_management.sql
- `listings_guard()` yeniden yazılır (`create or replace`, yetkiler korunur):
  - `removed` ilanın status'ü kullanıcıdan değiştirilemez (`removed → active` ve `removed → sold` kapalı). `active → removed`, `active → sold`, `sold → active` açık kalır.
  - `pending`/`rejected` ilanda `service_role` dışında her UPDATE reddedilir (içerik dahil). DELETE guard'a takılmaz. Aşama 5'te bu kontrole admin kolu eklenecek (migration'da TODO).
- `renew_listing(p_listing_id uuid) returns timestamptz` (security definer): yalnızca ilan sahibi, yalnızca `active` ve süresi dolmuş ya da kalan süre ≤ 7 gün ise `expires_at = default` (0002'deki `now() + 30 gün`) yapar; aksi halde `İlan yenilenemez` hatası. `execute` yalnızca `authenticated`'a açık (`public`/`anon` revoke).
- Storage `DELETE` policy'si (`listing_images_objects_delete_own`) 0002'de zaten vardı; 0004 eklemedi. `listing_images` üzerinde `(listing_id, position)` unique kısıtı yoktur, sıra doğrudan güncellenir.
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0003'ten sonra çalıştırılmalı.
- Bilinen not: SQL Editor'den (JWT'siz) yapılan doğrudan UPDATE'ler `service_role` muafiyetini almaz; `pending`/`rejected` ilanı elle değiştirmek için guard trigger'ı geçici kapatmak gerekir (aşağıdaki testlerde gösterildi).

### RLS ve fonksiyon testleri (0004)
`<A>` bir kullanıcının `profiles.id` değeri, `<B>` başka bir kullanıcınınki. Her test kendi `begin`/`rollback` bloğunda; hazırlık bloğunu her testin başına koy. "Beklenen" satırı sonucu söyler.

```sql
-- Ortak hazırlık: A'nın ilanı (postgres rolüyle eklenir)
begin;
insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
select '11111111-1111-1111-1111-111111111111', '<A>', c.id, ac.id, 'Test inek', 1000, 'Konya', 'Selçuklu'
from categories c join animal_classes ac on ac.category_id = c.id
where c.slug = 'buyukbas' and ac.name = 'İnek';
```

```sql
-- 1) B, A'nın ilanını güncelleyemez / durumunu değiştiremez / silemez  → her biri 0 satır
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
update listings set title = 'ele geçirildi' where id = '11111111-1111-1111-1111-111111111111' returning id;
update listings set status = 'sold'         where id = '11111111-1111-1111-1111-111111111111' returning id;
delete from listings                        where id = '11111111-1111-1111-1111-111111111111' returning id;
rollback;
```

```sql
-- 2) B, A'nın ilanını yenileyemez  → ERROR: İlan yenilenemez
--    (expires_at'i önce ≤ 7 güne çek ki sebep sahiplik olsun)
update listings set expires_at = now() + interval '1 day' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
select renew_listing('11111111-1111-1111-1111-111111111111');
rollback;
```

```sql
-- 3) A, kalan süresi > 7 gün olan ilanı yenileyemez  → ERROR: İlan yenilenemez
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select renew_listing('11111111-1111-1111-1111-111111111111');
rollback;
```

```sql
-- 4) A, kalan süresi ≤ 7 gün ya da süresi dolmuş active ilanı yeniler  → ~ now() + 30 gün döner
update listings set expires_at = now() - interval '2 days' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select renew_listing('11111111-1111-1111-1111-111111111111');
-- sold ilan yenilenemez  → ERROR: İlan yenilenemez
update listings set status = 'sold' where id = '11111111-1111-1111-1111-111111111111';
select renew_listing('11111111-1111-1111-1111-111111111111');
rollback;
```

```sql
-- 5) anon renew_listing çağıramaz  → ERROR: permission denied for function renew_listing
set local role anon;
select renew_listing('11111111-1111-1111-1111-111111111111');
rollback;
```

```sql
-- 6) removed → active kullanıcıya kapalı; sold → active açık; active → removed açık
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
update listings set status = 'sold'   where id = '11111111-1111-1111-1111-111111111111';  -- başarılı
update listings set status = 'active' where id = '11111111-1111-1111-1111-111111111111';  -- başarılı (sold → active)
update listings set status = 'removed' where id = '11111111-1111-1111-1111-111111111111'; -- başarılı (active → removed)
update listings set status = 'active' where id = '11111111-1111-1111-1111-111111111111';
-- beklenen: ERROR: Kaldırılan ilanın durumu değiştirilemez
rollback;
```

```sql
-- 7) pending/rejected ilanda kullanıcı UPDATE yapamaz, DELETE yapabilir
--    (guard'ı geçici kapatıp pending'e çekiyoruz; hepsi rollback ile geri alınır)
alter table public.listings disable trigger listings_guard;
update listings set status = 'pending' where id = '11111111-1111-1111-1111-111111111111';
alter table public.listings enable trigger listings_guard;
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
update listings set title = 'yeni başlık' where id = '11111111-1111-1111-1111-111111111111';
-- beklenen: ERROR: Moderasyondaki ilan güncellenemez
rollback;
```

```sql
-- 7b) (aynı hazırlık + pending'e çekme bloğu, sonra:)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
delete from listings where id = '11111111-1111-1111-1111-111111111111' returning id;  -- beklenen: 1 satır
rollback;
```

Storage tarafı SQL ile test edilemez (`storage.objects`'e doğrudan DELETE engelli). Uygulamadan elle doğrula: ilan sil → Dashboard → Storage → `listing-images` altında o ilana ait tam kopya ve `thumbs/` dosyaları kalmamış olmalı. B kullanıcısının oturumuyla A'nın klasöründeki dosyayı silme denemesi (`supabase.storage.from('listing-images').remove(['<A>/...'])`) dosyayı silmemeli.

## Bilinen eksik
- İlan silme akışı (`deleteListing`) önce ilanı `removed` yapar, sonra storage dosyalarını (tam kopya + thumb), sonra ilan satırını siler. Araya hata girerse ilan gizli "Kaldırıldı" olarak kalır ve tekrar silinebilir; yetim dosya bırakmaz. Kalan boşluk: uygulama silme akışı başlamadan, fotoğraf yükleme sırasında kapanırsa (oluşturma/düzenleme) yüklenmiş ama hiçbir satıra bağlanmamış dosyalar kalabilir; şimdilik temizleyen bir iş yok.
