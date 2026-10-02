# Migration'lar

Migration'lar SQL Editor'den elle çalıştırılır (`db push` kullanılmaz). Sırayla çalıştır: `0001_profiles.sql`, `0002_listings.sql`, `0003_listing_thumbs.sql`.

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

## Bilinen eksik
- İlan silinince `listing-images` bucket'ındaki dosyalar (tam kopyalar ve `thumbs/` altındaki küçük resimler) otomatik silinmez (cascade storage'a işlemez), orphan dosya kalır. Aşama 2D'de ilan silinirken tam kopya ve thumb storage temizliği birlikte çözülecek.
