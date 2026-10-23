# Migration'lar

Migration'lar SQL Editor'den elle çalıştırılır (`db push` kullanılmaz). Sırayla çalıştır: `0001_profiles.sql`, `0002_listings.sql`, `0003_listing_thumbs.sql`, `0004_listing_management.sql`, `0005_favorites.sql`, `0006_reports_blocks.sql`, `0007_delete_account.sql`.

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

## 0005_favorites.sql
- `favorites(user_id, listing_id, created_at)` tablosunu oluşturur. Birincil anahtar `(user_id, listing_id)` (aynı çift iki kez eklenemez). `user_id` → `profiles`, `listing_id` → `listings`; ikisi de `on delete cascade` (kullanıcı ya da ilan silinince favori satırı gider). İndeksler: `(listing_id)` ve `(user_id, created_at desc)`.
- RLS açık, `anon` yetkisiz. SELECT ve DELETE yalnızca kendi satırların (`user_id = auth.uid()`). UPDATE politikası ve grant'i yok.
- INSERT yalnızca kendi adına ve yalnızca şu an herkese görünen, başkasına ait bir ilan için: `listings.status = 'active'`, `expires_at > now()`, `seller_id <> auth.uid()`. Başkasının `pending`/`removed`/`sold`/`rejected`/süresi dolmuş ilanı ve kendi ilanın eklenemez.
- Grant'ler: `select`, `delete` ve kolon bazlı `insert (user_id, listing_id)`; `created_at` istemciden yazılamaz.
- Mevcut satırlar ilan sonradan yayından düşerse silinmez (ilan tekrar yayına girerse favori geri döner). Favori sayısı hiçbir yerde başkasına gösterilmez ve başkasının favorisi okunamaz.
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0004'ten sonra çalıştırılmalı. Henüz çalıştırılmadı; aşağıdaki testler de çalıştırılmadı.

### RLS testleri (0005)
`<A>` ve `<B>` iki farklı kullanıcının `profiles.id` değeri. Her test kendi `begin`/`rollback` bloğunda; hazırlık bloğunu her testin başına koy. A'nın ilanı `1111…`, B'nin ilanı `2222…`.

```sql
-- Ortak hazırlık (postgres rolüyle): A ve B'nin birer ilanı
begin;
insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
select v.id::uuid, v.seller::uuid, c.id, ac.id, v.title, 1000, 'Konya', 'Selçuklu'
from (values
  ('11111111-1111-1111-1111-111111111111', '<A>', 'A ilanı'),
  ('22222222-2222-2222-2222-222222222222', '<B>', 'B ilanı')
) as v (id, seller, title)
cross join categories c
join animal_classes ac on ac.category_id = c.id
where c.slug = 'buyukbas' and ac.name = 'İnek';
```

```sql
-- 1) A, B'nin yayındaki ilanını favoriler  → Beklenen: 1 satır döner
--    Sonra aynı ilan removed olunca A yeniden ekleyemez  → Beklenen: ERROR: new row violates row-level security policy for table "favorites"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222') returning listing_id;
delete from favorites where listing_id = '22222222-2222-2222-2222-222222222222';
reset role;
update listings set status = 'removed' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');
rollback;
```

```sql
-- 2) A, B adına favori ekleyemez  → Beklenen: ERROR: new row violates row-level security policy for table "favorites"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<B>', '22222222-2222-2222-2222-222222222222');
rollback;
```

```sql
-- 3) A, kendi ilanını favoriye ekleyemez  → Beklenen: ERROR: new row violates row-level security policy for table "favorites"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '11111111-1111-1111-1111-111111111111');
rollback;
```

```sql
-- 4) A, B'nin yayında olmayan ilanını favoriye ekleyemez. Aşağıdaki 5 hazırlık satırından YALNIZCA BİRİNİ
--    çalıştır (her biri ayrı bir test; her seferinde baştan begin ile başla). Beklenen (hepsi için):
--    ERROR: new row violates row-level security policy for table "favorites"
update listings set status = 'sold'    where id = '22222222-2222-2222-2222-222222222222';   -- (a) satıldı
-- update listings set status = 'removed' where id = '22222222-2222-2222-2222-222222222222'; -- (b) kaldırıldı
-- update listings set expires_at = now() - interval '1 day' where id = '22222222-2222-2222-2222-222222222222'; -- (c) süresi doldu
-- alter table public.listings disable trigger listings_guard;                                -- (d) pending / (e) rejected:
-- update listings set status = 'pending'  where id = '22222222-2222-2222-2222-222222222222';  --     guard'ı geçici kapatıp pending
-- alter table public.listings enable trigger listings_guard;                                 --     (rejected için 'rejected' yaz)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');
rollback;
```

```sql
-- 5) Aynı çift ikinci kez eklenemez  → Beklenen: ERROR: duplicate key value violates unique constraint "favorites_pkey" (23505)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');
rollback;
```

```sql
-- 6) B, A'nın favorilerini okuyamaz ve silemez  → Beklenen: ikisi de 0 satır
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');  -- postgres rolüyle A'nın favorisi
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
select * from favorites;
delete from favorites where user_id = '<A>' returning listing_id;
rollback;
```

```sql
-- 7) anon erişemez  → Beklenen: ERROR: permission denied for table favorites
set local role anon;
select * from favorites;
rollback;
```

```sql
-- 8) UPDATE ve created_at yazma kapalı  → Beklenen: her biri ERROR: permission denied for table favorites
--    (iki ifadeyi ayrı ayrı dene; ilki hata verince blok durur)
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
update favorites set created_at = now() where user_id = '<A>';
-- insert into favorites (user_id, listing_id, created_at) values ('<A>', '11111111-1111-1111-1111-111111111111', now());
rollback;
```

```sql
-- 9) İlan silinince favori satırı da gider (cascade)  → Beklenen: 1, sonra 0
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');  -- postgres rolüyle
select count(*) from favorites where listing_id = '22222222-2222-2222-2222-222222222222';
delete from listings where id = '22222222-2222-2222-2222-222222222222';
select count(*) from favorites where listing_id = '22222222-2222-2222-2222-222222222222';
rollback;
```

Kullanıcı (profil) silinince de favoriler gider (`user_id ... on delete cascade`); bu SQL ile ayrıca test edilmedi.

## 0006_reports_blocks.sql
- **`blocks`:** `(blocker_id, blocked_id)` birincil anahtar, `check (blocker_id <> blocked_id)` (kendini engelleyemez), ikisi de `profiles`'a `on delete cascade`. RLS: kullanıcı yalnızca kendi engellerini okur, ekler, siler; UPDATE yok; `anon` yok. Engellenen kişi engellendiğini göremez.
- **Restrictive politika:** `listings_hide_blocked_sellers` (`as restrictive`, `for select`, `to authenticated`). Mevcut `listings_select_visible`'a dokunmaz, onunla VE'lenir: engellenen satıcının ilanları engelleyene feed, arama, Favorilerim, ilan detayı, `listing_images` ve favori ekleme koşulunda görünmez. Satıcı kendi ilanlarını görmeye devam eder (kendini engelleyemez). Tek yönlü: engellenen kişi engelleyenin ilanlarını görmeye devam eder. Geri alma: `drop policy "listings_hide_blocked_sellers" on public.listings;`
- **`reports`:** `reporter_id` (nullable, `on delete set null`), `listing_id` (nullable, `on delete set null`), `seller_id` ve `listing_title` (ilandan trigger ile kopyalanan, FK'siz kanıt kopyaları), `reason` (5 anahtar: `yaniltici`, `sahte_dolandiricilik`, `uygunsuz_icerik`, `yasakli_urun`, `diger`), `note` (≤ 500; `diger` için ≥ 5 karakter), `status` (`open` varsayılan; `reviewed`, `dismissed`, `actioned`), `created_at`. `unique (reporter_id, listing_id)`: aynı ilan iki kez şikayet edilemez.
- **`reports_fill_snapshot()`:** `security definer`, `search_path = ''`, `execute` `public`/`anon`/`authenticated`'dan revoke. `BEFORE INSERT` trigger'ı `seller_id` ve `listing_title`'ı ilandan doldurur.
- **RLS ve grant (reports):** INSERT yalnızca `reporter_id = auth.uid()` ve görünür, başkasına ait bir ilan için; kolon bazlı `insert (reporter_id, listing_id, reason, note)`. Kullanıcı için SELECT/UPDATE/DELETE politikası ve grant'i **yok**: şikayetleri yalnızca `service_role` okur (açık `grant select, update, delete`). **İstemci insert'ten sonra `.select()` kullanamaz** (SELECT yetkisi olmadığı için hata verir); yinelenen şikayet `23505` ile anlaşılır.
- **Bilinen sınırlama:** satıcı engellenince ilanı görünmez olduğundan ondan sonra şikayet edilemez (şikayet INSERT'indeki alt sorgu listings RLS'ine tabidir). Arayüz engel onayında uyarır.
- **`reports` yeni bir `listings` ↔ `profiles` yolu açar.** İstemcide listings → profiles gömmesi açık kısıt adıyla yapılmalıdır (`profiles!listings_seller_id_fkey`); `blocks` için `profiles!blocks_blocked_id_fkey`.
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0005'ten sonra çalıştırılmalı. Henüz çalıştırılmadı; aşağıdaki testler de çalıştırılmadı.

### 0006 uygulama sonrası kontrol
0006'yı çalıştırdıktan sonra, testlerden önce uygulamada şunları dene:
1. **İlan detayı açılıyor mu?** Herhangi bir ilanı aç; "İlan yüklenemedi" çıkmamalı (detay sorgusu `profiles` gömer, `reports` yeni bir yol açtı; `DETAIL_SELECT` açık kısıt adı kullanıyor ama yine de dene).
2. **Feed açılıyor mu?** Ana sayfa ilanları listelemeli (restrictive politika tüm `listings` okumalarından geçer).
3. **Favorilerim açılıyor mu?** (`listings!inner` gömmesi.)
4. Politikaların kurulduğunu SQL ile doğrula:
```sql
select policyname, permissive, cmd from pg_policies
where schemaname = 'public' and tablename = 'listings' order by policyname;
-- Beklenen: listings_hide_blocked_sellers | RESTRICTIVE | SELECT satırı, diğer politikalar PERMISSIVE olarak duruyor
```
Herhangi biri bozuksa, önce `drop policy "listings_hide_blocked_sellers" on public.listings;` ile restrictive politikayı geri al ve kontrolü tekrarla.

### RLS testleri (0006)
`<A>` ve `<B>` iki farklı gerçek kullanıcının `profiles.id` değeri. Üçüncü kullanıcı C, hazırlık bloğunda `auth.users`'a geçici eklenir (`handle_new_user` profil açar) ve `rollback` ile gider. Her test kendi `begin`/`rollback` bloğunda; hazırlık bloğunu her testin başına koy. A'nın ilanı `1111…`, B'nin `2222…`, C'nin `3333…`.

```sql
-- Ortak hazırlık (postgres rolüyle)
begin;
insert into auth.users (id, aud, role, email)
values ('33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated', 'c-test@example.invalid');

insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
select v.id::uuid, v.seller::uuid, c.id, ac.id, v.title, 1000, 'Konya', 'Selçuklu'
from (values
  ('11111111-1111-1111-1111-111111111111', '<A>', 'A ilanı'),
  ('22222222-2222-2222-2222-222222222222', '<B>', 'B ilanı'),
  ('33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', 'C ilanı')
) as v (id, seller, title)
cross join categories c
join animal_classes ac on ac.category_id = c.id
where c.slug = 'buyukbas' and ac.name = 'İnek';
```

**Şikayet (reports)**

```sql
-- R1) A, B'nin ilanını şikayet eder  → Beklenen: INSERT 0 1
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason, note)
values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici', 'Fotoğraf başka hayvana ait');
rollback;
```

```sql
-- R1b) Aynı insert returning ile  → Beklenen: ERROR: permission denied for table reports
--      (kullanıcının SELECT yetkisi yok; istemci insert'ten sonra .select() kullanmamalı)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason)
values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici') returning id;
rollback;
```

```sql
-- R2) Aynı ilan ikinci kez  → Beklenen: ERROR: duplicate key value violates unique constraint "reports_reporter_listing_key" (23505)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'uygunsuz_icerik');
rollback;
```

```sql
-- R3) Kendi ilanını şikayet  → Beklenen: ERROR: new row violates row-level security policy for table "reports"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '11111111-1111-1111-1111-111111111111', 'yaniltici');
rollback;
```

```sql
-- R4) Başkası adına şikayet  → Beklenen: ERROR: new row violates row-level security policy for table "reports"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<B>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
rollback;
```

```sql
-- R5) Yayında olmayan (satılmış) ilan şikayet edilemez  → Beklenen: ERROR: new row violates row-level security policy for table "reports"
update listings set status = 'sold' where id = '22222222-2222-2222-2222-222222222222';
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
rollback;
```

```sql
-- R6) Geçersiz sebep  → Beklenen: ERROR: new row for relation "reports" violates check constraint "reports_reason_check"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'baska');
rollback;
```

```sql
-- R7) 501 karakterlik not  → Beklenen: ERROR: new row for relation "reports" violates check constraint "reports_note_check"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason, note)
values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici', repeat('x', 501));
rollback;
```

```sql
-- R8) "diger" notsuz ya da 4 karakterlik notla  → Beklenen: ERROR: new row for relation "reports" violates check constraint "reports_note_required_for_diger"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason, note)
values ('<A>', '22222222-2222-2222-2222-222222222222', 'diger', 'abcd');
rollback;
```

```sql
-- R9) Kullanıcı şikayetleri okuyamaz, güncelleyemez, silemez  → Beklenen: her biri ERROR: permission denied for table reports
--     (üç ifadeyi ayrı ayrı dene; ilk hata bloğu durdurur)
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select * from reports;
-- update reports set status = 'actioned';
-- delete from reports;
rollback;
```

```sql
-- R10) anon erişemez  → Beklenen: ERROR: permission denied for table reports
set local role anon;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
rollback;
```

```sql
-- R11) service_role okur; seller_id ve listing_title ilandan kopyalanmıştır, status = 'open'
--      → Beklenen: 1 satır; seller_id = <B>, listing_title = 'B ilanı', status = 'open'
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
reset role;
set local role service_role;
select reporter_id, seller_id, listing_title, reason, status from reports;
rollback;
```

```sql
-- R12) İstemci kopya alanlarını ve status'u yazamaz  → Beklenen: her biri ERROR: permission denied for table reports
--      (ifadeleri ayrı ayrı dene)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason, seller_id)
values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici', '<A>');
-- insert into reports (reporter_id, listing_id, reason, status) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici', 'actioned');
rollback;
```

```sql
-- R13) İlan silinince rapor kalır (kanıt)  → Beklenen: listing_id = null, listing_title = 'B ilanı', seller_id = <B>
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');  -- postgres rolüyle
delete from listings where id = '22222222-2222-2222-2222-222222222222';
select listing_id, listing_title, seller_id from reports;
rollback;
```

```sql
-- R14) Şikayetçi hesabı silinince rapor kalır, reporter_id null olur  → Beklenen: reporter_id = null, 1 satır
--      (sahte kullanıcı C ile; C'nin profili auth.users silinince cascade gider)
insert into reports (reporter_id, listing_id, reason)
values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'yaniltici');  -- postgres rolüyle
delete from auth.users where id = '33333333-3333-3333-3333-333333333333';
select reporter_id, listing_id from reports;
rollback;
```

**Engelleme (blocks)**

```sql
-- B1) A, B'yi engeller  → Beklenen: INSERT 0 1
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');
rollback;
```

```sql
-- B2) Kendini engelleme  → Beklenen: ERROR: new row for relation "blocks" violates check constraint "blocks_not_self"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into blocks (blocker_id, blocked_id) values ('<A>', '<A>');
rollback;
```

```sql
-- B3) Aynı çift ikinci kez  → Beklenen: ERROR: duplicate key value violates unique constraint "blocks_pkey" (23505)
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');
rollback;
```

```sql
-- B4) Başkası adına engelleme  → Beklenen: ERROR: new row violates row-level security policy for table "blocks"
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into blocks (blocker_id, blocked_id) values ('<B>', '<A>');
rollback;
```

```sql
-- B5) Engellenen kişi (B), A'nın engellerini göremez ve silemez  → Beklenen: ikisi de 0 satır
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
select * from blocks;
delete from blocks where blocker_id = '<A>' returning blocked_id;
rollback;
```

```sql
-- B6) A kendi engelini kaldırır; B kaldıramaz  → Beklenen: B için 0 satır, A için 1 satır
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
delete from blocks where blocker_id = '<A>' and blocked_id = '<B>' returning blocked_id;   -- 0 satır
reset role;
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
delete from blocks where blocker_id = '<A>' and blocked_id = '<B>' returning blocked_id;   -- 1 satır
rollback;
```

```sql
-- B7) anon erişemez  → Beklenen: ERROR: permission denied for table blocks
set local role anon;
select * from blocks;
rollback;
```

```sql
-- B8) UPDATE ve created_at yazma kapalı  → Beklenen: her biri ERROR: permission denied for table blocks
--     (ifadeleri ayrı ayrı dene)
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
update blocks set created_at = now() where blocker_id = '<A>';
-- insert into blocks (blocker_id, blocked_id, created_at) values ('<A>', '33333333-3333-3333-3333-333333333333', now());
rollback;
```

**Engelin ilan görünürlüğüne etkisi (restrictive politika)**

```sql
-- E1) A, B'yi engelleyince A, B'nin ilanını görmez; kendi ve C'nin ilanını görür. B ve C etkilenmez.
--     → Beklenen: A için 2 satır (A ilanı, C ilanı) ve B ilanı id ile 0 satır;
--       B için 3 satır (A, B, C ilanı); C için 3 satır
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select title from listings where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333') order by title;  -- A ilanı, C ilanı
select title from listings where id = '22222222-2222-2222-2222-222222222222';  -- 0 satır
reset role;
select set_config('request.jwt.claims', json_build_object('sub','<B>','role','authenticated')::text, true);
set local role authenticated;
select title from listings where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333') order by title;  -- 3 satır
reset role;
select set_config('request.jwt.claims', json_build_object('sub','33333333-3333-3333-3333-333333333333','role','authenticated')::text, true);
set local role authenticated;
select title from listings where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333') order by title;  -- 3 satır
rollback;
```

```sql
-- E2) Engeli kaldırınca ilan geri gelir  → Beklenen: önce 0 satır, sonra 1 satır
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select title from listings where id = '22222222-2222-2222-2222-222222222222';  -- 0 satır
delete from blocks where blocker_id = '<A>' and blocked_id = '<B>';
select title from listings where id = '22222222-2222-2222-2222-222222222222';  -- 1 satır
rollback;
```

```sql
-- E3) Engelliyken favoriye eklenemez  → Beklenen: ERROR: new row violates row-level security policy for table "favorites"
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into favorites (user_id, listing_id) values ('<A>', '22222222-2222-2222-2222-222222222222');
rollback;
```

```sql
-- E4) Engelliyken ilan fotoğrafı da görünmez  → Beklenen: engelden önce 1 satır, sonra 0 satır
insert into listing_images (listing_id, path, position) values ('22222222-2222-2222-2222-222222222222', '<B>/x.jpg', 0);  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
select count(*) from listing_images where listing_id = '22222222-2222-2222-2222-222222222222';  -- 1
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');
select count(*) from listing_images where listing_id = '22222222-2222-2222-2222-222222222222';  -- 0
rollback;
```

```sql
-- E5) Engelledikten sonra şikayet edilemez (bilinen sınırlama)
--     → Beklenen: ERROR: new row violates row-level security policy for table "reports"
insert into blocks (blocker_id, blocked_id) values ('<A>', '<B>');  -- postgres rolüyle
select set_config('request.jwt.claims', json_build_object('sub','<A>','role','authenticated')::text, true);
set local role authenticated;
insert into reports (reporter_id, listing_id, reason) values ('<A>', '22222222-2222-2222-2222-222222222222', 'yaniltici');
rollback;
```

## 0007_delete_account.sql
- **`delete_my_account()`**: argümansız, `returns void`, `security definer`, `set search_path = ''`. `auth.uid()` boşsa `Oturum gerekli` (42501). Yalnızca `auth.users`'tan çağıranın satırını siler; geri kalan mevcut FK'lerin `on delete` davranışıdır:
  - `auth.users → profiles → listings → listing_images`: `cascade`.
  - `favorites` ve `blocks`: `cascade`, iki yönde (kullanıcının kendi satırları ve onunla ilgili diğer kullanıcıların satırları).
  - `reports`: `reporter_id` ve `listing_id` `set null`; `seller_id` ve `listing_title` kanıt kopyası kalır (0006 tasarımı değişmedi).
- `execute` yalnızca `authenticated`'a açık (`public`/`anon` revoke). Argümansız olduğu için başkasının hesabını silmenin yolu yoktur.
- **Storage dosyalarını fonksiyon silemez** (`storage.objects`'e doğrudan DELETE engelli). Uygulama (`src/lib/account.ts`) sırayla: (a) kullanıcının `active`/`sold` ilanlarını `removed` yapar, (b) `{uid}/` ve `{uid}/thumbs/` altındaki tüm dosyaları siler, (c) bu fonksiyonu çağırır, (d) oturumu kapatır. (a) ya da (b) hata verirse durur, hesap silinmez.
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0006'dan sonra çalıştırılmalı. Henüz çalıştırılmadı; aşağıdaki test de çalıştırılmadı.
- Geri alma: `drop function public.delete_my_account();` (silinen hesaplar geri gelmez).
- **Bilinmeyenler:** (1) Bazı Supabase storage şemalarında `storage.objects.owner` kullanıcıya bağlı olabilir ve dosyası olan kullanıcıyı silmeyi engelleyebilir; uygulama bu yüzden dosyaları önce siler. Canlıda bir hesabı silince Storage'da dosya kalmadığını ve RPC'nin hata vermediğini ayrıca kontrol et. (2) Dosyalar silinmiş ama RPC düşmüşse hesap durur (ilanlar `removed` ve görselsiz); yeniden denemek güvenlidir.

### Test (0007)
**Gerçek hesapla silme testi YOKTUR.** Test yalnızca sahte kullanıcılar B ve C ile çalışır: tek bir `do` bloğu, sahte kullanıcılar `auth.users`'a eklenir ve sonda `raise exception` ile her şey geri alınır. Başarılıysa son satır `TÜM TESTLER GEÇTİ (geri alındı)` mesajıyla hata olarak biter; `TEST BAŞARISIZ: …` ile başlayan mesaj bir kontrolün tutmadığını gösterir; başka bir hata beklenmedik bir durumdur.

```sql
-- Beklenen: ERROR: TÜM TESTLER GEÇTİ (geri alındı)
-- Bu blok: sahte B'nin ilanı, favorileri, engelleri (iki yönde) ve şikayeti varken B delete_my_account() çağırır.
--   B'nin auth.users, profiles, listings, listing_images, favorites ve blocks satırları gider;
--   iki şikayet de KALIR: B'nin şikayetinde reporter_id null olur, C'nin şikayetinde (B'nin ilanı) listing_id null olur
--   ve listing_title/seller_id kopyası durur; C ve C'nin ilanı etkilenmez.
-- Ayrıca: anon çağıramaz, oturumsuz çağrı hata verir, fonksiyon argüman almaz (pg_proc).
do $$
declare
  v_b uuid := 'b0000000-0000-0000-0000-00000000000b';
  v_c uuid := 'c0000000-0000-0000-0000-00000000000c';
  v_b_listing uuid := 'b1000000-0000-0000-0000-00000000000b';
  v_c_listing uuid := 'c1000000-0000-0000-0000-00000000000c';
  v_cat int;
  v_cls int;
  v_n int;
  v_args int;
  v_secdef boolean;
  v_cfg text;
  v_acl text;
  r record;
begin
  -- Hazırlık (postgres rolüyle): sahte kullanıcılar; handle_new_user profil açar
  insert into auth.users (id, aud, role, email) values
    (v_b, 'authenticated', 'authenticated', 'b-test@example.invalid'),
    (v_c, 'authenticated', 'authenticated', 'c-test@example.invalid');

  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';

  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district) values
    (v_b_listing, v_b, v_cat, v_cls, 'B ilanı', 1000, 'Konya', 'Selçuklu'),
    (v_c_listing, v_c, v_cat, v_cls, 'C ilanı', 1000, 'Konya', 'Selçuklu');
  insert into listing_images (listing_id, path, position) values (v_b_listing, v_b::text || '/x.jpg', 0);
  insert into favorites (user_id, listing_id) values (v_b, v_c_listing), (v_c, v_b_listing);
  insert into blocks (blocker_id, blocked_id) values (v_b, v_c), (v_c, v_b);
  insert into reports (reporter_id, listing_id, reason) values
    (v_b, v_c_listing, 'yaniltici'),   -- B, C'nin ilanını şikayet etti
    (v_c, v_b_listing, 'yaniltici');   -- C, B'nin ilanını şikayet etti

  -- 1) B kendi hesabını siler
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.delete_my_account();
  reset role;

  -- 2) B'ye ait her şey gitti
  if exists (select 1 from auth.users where id = v_b) then raise exception 'TEST BAŞARISIZ: auth.users satırı duruyor'; end if;
  if exists (select 1 from profiles where id = v_b) then raise exception 'TEST BAŞARISIZ: profil duruyor'; end if;
  if exists (select 1 from listings where seller_id = v_b) then raise exception 'TEST BAŞARISIZ: B''nin ilanı duruyor'; end if;
  if exists (select 1 from listing_images where listing_id = v_b_listing) then raise exception 'TEST BAŞARISIZ: B''nin fotoğraf satırı duruyor'; end if;
  if exists (select 1 from favorites where user_id = v_b or listing_id = v_b_listing) then raise exception 'TEST BAŞARISIZ: favori satırı duruyor'; end if;
  if exists (select 1 from blocks where blocker_id = v_b or blocked_id = v_b) then raise exception 'TEST BAŞARISIZ: engel satırı duruyor (iki yön)'; end if;

  -- 3) Şikayetler kalır: B'nin şikayeti (C'nin ilanı) ve C'nin şikayeti (B'nin ilanı)
  select count(*) into v_n from reports;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: şikayet sayısı % (beklenen 2)', v_n; end if;

  select * into r from reports where listing_title = 'C ilanı';
  if r.reporter_id is not null then raise exception 'TEST BAŞARISIZ: B''nin şikayetinde reporter_id null olmalı'; end if;
  if r.listing_id is distinct from v_c_listing or r.seller_id is distinct from v_c then
    raise exception 'TEST BAŞARISIZ: B''nin şikayetinde ilan/satıcı kopyası bozuldu';
  end if;

  select * into r from reports where listing_title = 'B ilanı';
  if r.listing_id is not null then raise exception 'TEST BAŞARISIZ: B''nin ilanı silinince listing_id null olmalı'; end if;
  if r.seller_id is distinct from v_b or r.reporter_id is distinct from v_c then
    raise exception 'TEST BAŞARISIZ: C''nin şikayetinde seller_id kopyası ya da reporter_id bozuldu';
  end if;

  -- 4) C ve C'nin ilanı etkilenmedi
  if not exists (select 1 from auth.users where id = v_c) then raise exception 'TEST BAŞARISIZ: C silindi'; end if;
  if not exists (select 1 from profiles where id = v_c) then raise exception 'TEST BAŞARISIZ: C''nin profili silindi'; end if;
  if not exists (select 1 from listings where id = v_c_listing) then raise exception 'TEST BAŞARISIZ: C''nin ilanı silindi'; end if;

  -- 5) anon çağıramaz
  begin
    set local role anon;
    perform public.delete_my_account();
    reset role;
    raise exception 'TEST BAŞARISIZ: anon fonksiyonu çağırabildi';
  exception when insufficient_privilege then
    reset role;
  end;

  -- 6) Oturumsuz (auth.uid() null) çağrı hata verir
  begin
    perform set_config('request.jwt.claims', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    set local role authenticated;
    perform public.delete_my_account();
    reset role;
    raise exception 'TEST BAŞARISIZ: oturumsuz çağrı geçti';
  exception when insufficient_privilege then
    reset role;
    if sqlerrm <> 'Oturum gerekli' then
      raise exception 'TEST BAŞARISIZ: beklenen "Oturum gerekli", gelen: %', sqlerrm;
    end if;
  end;

  -- 7) Fonksiyon argüman almaz (başkasını silemez), security definer, search_path sabit; yetkiler
  select p.pronargs, p.prosecdef, p.proconfig::text, coalesce(p.proacl::text, '')
    into v_args, v_secdef, v_cfg, v_acl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'delete_my_account';
  if v_args <> 0 then raise exception 'TEST BAŞARISIZ: fonksiyon argüman alıyor (%)', v_args; end if;
  if not v_secdef then raise exception 'TEST BAŞARISIZ: security definer değil'; end if;
  if v_cfg is null or v_cfg not like '%search_path%' then raise exception 'TEST BAŞARISIZ: search_path sabit değil'; end if;
  if position('=X/' in v_acl) > 0 then raise exception 'TEST BAŞARISIZ: public execute yetkisi var'; end if;
  if has_function_privilege('anon', 'public.delete_my_account()', 'execute') then raise exception 'TEST BAŞARISIZ: anon execute yetkisi var'; end if;
  if not has_function_privilege('authenticated', 'public.delete_my_account()', 'execute') then raise exception 'TEST BAŞARISIZ: authenticated execute yetkisi yok'; end if;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end;
$$;
```

## 0008_profile_photo_phone.sql
- **`profiles` kolon düzeyi SELECT:** tablo düzeyi `select` geri alınır; okunabilir kolonlar `id, full_name, avatar_url, account_type, city, district, created_at, updated_at`. Eski `phone` / `phone_verified` kolonları (0001'den kalma, hep null) ve ileride eklenecek kolonlar herkese açık olmaz. **İstemci `select('*')` kullanamaz** (izin hatası); `useProfile` açık kolon listesi kullanır. UPDATE yetkisi (`full_name, avatar_url, city, district`) değişmedi.
- **`profile_private (user_id, phone, show_phone, updated_at)`:** numara ve "ilanlarımda göster" bayrağı. RLS: select/insert/update yalnızca sahibi. DELETE yok (hesap silinince cascade). `phone` normalize `05XXXXXXXXX` (check), numarasız `show_phone = true` olamaz (check). Doğrulama yok (SMS yok). Kolon yetkileri: select/insert/update `(user_id, phone, show_phone)` (update'te user_id PostgREST upsert'in `on conflict do update` SET listesi için gerekli; güvenlik `with check (user_id = auth.uid())` ile). anon/public yok.
- **`get_listing_phone(p_listing_id uuid) returns text`:** `security definer`, `set search_path = ''`. Numarayı yalnızca `show_phone = true` ve numara doluysa döndürür; ilan aktif ve süresi dolmamış ya da çağıranın kendi ilanı olmalı; engelleme **iki yönlü**: çağıran satıcıyı engellemişse YA DA satıcı çağıranı engellemişse `null` (ilan görünürlük politikasından bilerek daha sıkı, o politikaya dokunulmaz). Aksi halde `null` (varlık/sahip/engel bilgisi sızmaz). Oturumsuz çağrı `Oturum gerekli` (42501). `execute` yalnızca `authenticated`.
- **`avatars` bucket:** public okuma, 1 MB, jpeg/png/webp. Yazma/silme yalnızca `{auth.uid()}/...`. UPDATE policy yok (her yükleme yeni dosya). Eski dosyayı istemci siler; hesap silinirken `src/lib/account.ts` `avatars/{uid}` klasörünü de siler.
- **Mevcut kullanıcılar:** `profile_private` boş başlar (satır yok = numara yok, gösterim kapalı). Uygulama ilk kayıtta `upsert` eder. Davranış: `show_phone` kapalıyken ya da satır yokken ilan detayı eski `listings.contact_phone`'a düşer (varsa o numara görünmeye devam eder).
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0007'den sonra. **Henüz çalıştırılmadı; aşağıdaki test de çalıştırılmadı.**
- Geri alma: dosyanın başındaki yorumda.

### RLS ve fonksiyon testleri (0008)
Tek `do` bloğu, sahte kullanıcılar A (satıcı) ve B (alıcı); sonda `raise exception` ile her şey geri alınır. Başarılıysa **`ERROR: TÜM TESTLER GEÇTİ (geri alındı)`**; `TEST BAŞARISIZ: …` bir kontrolün tutmadığını gösterir; başka bir hata beklenmedik bir durumdur.

```sql
do $$
declare
  v_a uuid := 'a8000000-0000-0000-0000-00000000000a';
  v_b uuid := 'b8000000-0000-0000-0000-00000000000b';
  v_l uuid := 'a8100000-0000-0000-0000-00000000000a';   -- A'nın aktif ilanı
  v_cat int;
  v_cls int;
  v_n int;
  v_t text;
  v_ok boolean;
  v_secdef boolean;
  v_cfg text;
  v_acl text;
begin
  -- Hazırlık (postgres rolüyle)
  insert into auth.users (id, aud, role, email) values
    (v_a, 'authenticated', 'authenticated', 'a8-test@example.invalid'),
    (v_b, 'authenticated', 'authenticated', 'b8-test@example.invalid');
  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';
  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
  values (v_l, v_a, v_cat, v_cls, 'A ilanı', 1000, 'Konya', 'Selçuklu');
  insert into profile_private (user_id, phone, show_phone) values (v_a, '05321234567', false);

  -- ===== B (alıcı) olarak =====
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 1) A'nın profile_private satırı B'ye görünmez (doğrudan sorgu)
  select count(*) into v_n from profile_private;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: B profile_private satırı görüyor (%)', v_n; end if;
  select count(*) into v_n from profile_private where user_id = v_a;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: B, A''nın numara satırını görüyor'; end if;

  -- 2) profiles.phone artık okunamaz (kolon düzeyi); görünüm kolonları okunur
  v_ok := false;
  begin
    perform phone from profiles where id = v_a;
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: B profiles.phone okuyabiliyor'; end if;
  v_ok := false;
  begin
    perform * from profiles where id = v_a;   -- select * tüm kolonları ister
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: profiles için select * izin veriyor (phone sızar)'; end if;
  select count(*) into v_n from (select id, full_name, avatar_url, account_type, city, district, created_at from profiles where id = v_a) x;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: B görünüm kolonlarını okuyamıyor'; end if;

  -- 3) show_phone = false iken RPC null
  v_t := public.get_listing_phone(v_l);
  if v_t is not null then raise exception 'TEST BAŞARISIZ: show_phone=false iken numara döndü: %', v_t; end if;

  -- 4) B, A'nın satırına yazamaz / güncelleyemez
  v_ok := false;
  begin
    insert into profile_private (user_id, phone) values (v_a, '05329999999');
  exception when insufficient_privilege or unique_violation then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: B, A adına profile_private ekleyebildi'; end if;
  update profile_private set show_phone = false, phone = '05329999999' where user_id = v_a;
  get diagnostics v_n = row_count;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: B, A''nın satırını güncelledi (% satır)', v_n; end if;

  -- 5) B kendi satırını yazabilir; check kısıtları çalışır
  insert into profile_private (user_id, phone, show_phone) values (v_b, '05441112233', true);
  v_ok := false;
  begin
    update profile_private set phone = '12345' where user_id = v_b;
  exception when check_violation then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: geçersiz telefon biçimi kabul edildi'; end if;
  v_ok := false;
  begin
    update profile_private set phone = null where user_id = v_b;   -- show_phone true iken numarasız olamaz
  exception when check_violation then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: numarasız show_phone=true kabul edildi'; end if;
  v_ok := false;
  begin
    update profile_private set user_id = v_a where user_id = v_b;   -- satırı başkasına taşıma: with check reddeder
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: B satırını A''nın user_id''sine taşıyabildi'; end if;

  -- 5b) PostgREST upsert biçimi: AYNI kullanıcı için iki kez (ikincisi on conflict do update yolunu tetikler).
  --     SET listesinde user_id de vardır (yetki gerektirir).
  insert into profile_private (user_id, phone, show_phone) values (v_b, '05441112233', true)
    on conflict (user_id) do update
      set user_id = excluded.user_id, phone = excluded.phone, show_phone = excluded.show_phone;
  insert into profile_private (user_id, phone, show_phone) values (v_b, '05445556677', false)
    on conflict (user_id) do update
      set user_id = excluded.user_id, phone = excluded.phone, show_phone = excluded.show_phone;
  select count(*) into v_n from profile_private where user_id = v_b and phone = '05445556677' and not show_phone;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: ikinci upsert (do update yolu) uygulanmadı'; end if;
  -- numara temizleme: aynı upsert'te show_phone da false (check kuralı)
  insert into profile_private (user_id, phone, show_phone) values (v_b, null, false)
    on conflict (user_id) do update
      set user_id = excluded.user_id, phone = excluded.phone, show_phone = excluded.show_phone;

  -- 5c) B, A'nın user_id'siyle upsert yapamaz (A'nın satırı var: do update yolu, using/with check reddeder)
  v_ok := false;
  begin
    insert into profile_private (user_id, phone, show_phone) values (v_a, '05329999999', true)
      on conflict (user_id) do update
        set user_id = excluded.user_id, phone = excluded.phone, show_phone = excluded.show_phone;
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: B, A''nın user_id''siyle upsert yapabildi'; end if;
  reset role;
  if (select phone from profile_private where user_id = v_a) is distinct from '05321234567' then
    raise exception 'TEST BAŞARISIZ: A''nın numarası B''nin upsert denemesiyle değişti';
  end if;

  -- ===== A numarayı göstermeyi açar (postgres rolüyle) =====
  update profile_private set show_phone = true where user_id = v_a;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 6) show_phone = true iken RPC numarayı döndürür
  v_t := public.get_listing_phone(v_l);
  if v_t is distinct from '05321234567' then raise exception 'TEST BAŞARISIZ: show_phone=true iken numara dönmedi (%)', coalesce(v_t, 'null'); end if;

  -- 7) B satıcıyı engelleyince null (alıcı -> satıcı yönü)
  insert into blocks (blocker_id, blocked_id) values (v_b, v_a);
  v_t := public.get_listing_phone(v_l);
  if v_t is not null then raise exception 'TEST BAŞARISIZ: engellenen satıcının numarası döndü'; end if;
  delete from blocks where blocker_id = v_b and blocked_id = v_a;
  v_t := public.get_listing_phone(v_l);
  if v_t is null then raise exception 'TEST BAŞARISIZ: engel kalkınca numara dönmedi'; end if;
  reset role;

  -- 7b) Ters yön: A (satıcı) B'yi engelleyince B için null
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into blocks (blocker_id, blocked_id) values (v_a, v_b);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_t := public.get_listing_phone(v_l);
  if v_t is not null then raise exception 'TEST BAŞARISIZ: satıcının engellediği alıcı numarayı aldı'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_a and blocked_id = v_b;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_t := public.get_listing_phone(v_l);
  if v_t is null then raise exception 'TEST BAŞARISIZ: ters engel kalkınca numara dönmedi'; end if;
  reset role;

  -- 8) süresi dolmuş ve removed ilan: B için null, A (sahip) için numara
  update listings set expires_at = now() - interval '1 minute' where id = v_l;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.get_listing_phone(v_l) is not null then raise exception 'TEST BAŞARISIZ: süresi dolmuş ilanda B numarayı aldı'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.get_listing_phone(v_l) is distinct from '05321234567' then raise exception 'TEST BAŞARISIZ: sahip kendi (süresi dolmuş) ilanında numarayı alamadı'; end if;
  reset role;
  update listings set expires_at = now() + interval '30 days', status = 'removed' where id = v_l;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.get_listing_phone(v_l) is not null then raise exception 'TEST BAŞARISIZ: removed ilanda B numarayı aldı'; end if;
  reset role;

  -- 9) A kendi satırını güncelleyebilir
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update profile_private set phone = '05327654321' where user_id = v_a;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: A kendi satırını güncelleyemedi'; end if;
  reset role;

  -- 10) anon: RPC çağıramaz, tabloyu okuyamaz; oturumsuz authenticated çağrı hata verir
  set local role anon;
  v_ok := false;
  begin
    perform public.get_listing_phone(v_l);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon get_listing_phone çağırabildi'; end if;
  v_ok := false;
  begin
    perform 1 from profile_private;
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon profile_private okuyabildi'; end if;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.get_listing_phone(v_l);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz çağrı hata vermedi'; end if;
  reset role;

  -- 11) Fonksiyon özellikleri: security definer, search_path boş, anon execute yok
  select p.prosecdef, array_to_string(p.proconfig, ','), p.proacl::text
    into v_secdef, v_cfg, v_acl
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'get_listing_phone';
  if not v_secdef then raise exception 'TEST BAŞARISIZ: get_listing_phone security definer değil'; end if;
  if v_cfg is null or v_cfg not like '%search_path=%' then raise exception 'TEST BAŞARISIZ: search_path ayarlı değil (%)', v_cfg; end if;
  if v_acl like '%anon=%' or v_acl like '%=X/%' then raise exception 'TEST BAŞARISIZ: anon/public execute yetkisi var (%)', v_acl; end if;

  -- 12) avatars bucket ve storage politikaları
  if not exists (select 1 from storage.buckets where id = 'avatars' and public and file_size_limit = 1048576) then
    raise exception 'TEST BAŞARISIZ: avatars bucket ayarı beklenen gibi değil';
  end if;
  insert into storage.objects (bucket_id, name) values ('avatars', v_a::text || '/old.jpg');   -- A'nın dosyası (postgres)
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', v_a::text || '/evil.jpg');   -- A'nın klasörüne yazma
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: B, A''nın avatar klasörüne yazabildi'; end if;
  insert into storage.objects (bucket_id, name) values ('avatars', v_b::text || '/me.jpg');   -- kendi klasörü: izinli
  delete from storage.objects where bucket_id = 'avatars' and name = v_a::text || '/old.jpg';
  get diagnostics v_n = row_count;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: B, A''nın avatar dosyasını sildi'; end if;
  delete from storage.objects where bucket_id = 'avatars' and name = v_b::text || '/me.jpg';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: B kendi avatar dosyasını silemedi'; end if;
  reset role;
  set local role anon;
  v_ok := false;
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', v_a::text || '/anon.jpg');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon avatars''a yazabildi'; end if;
  reset role;

  -- 13) Hesap silinince profile_private gider (cascade)
  delete from auth.users where id = v_a;
  if exists (select 1 from profile_private where user_id = v_a) then raise exception 'TEST BAŞARISIZ: hesap silinince profile_private kaldı'; end if;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end $$;
```

## 0009_messaging.sql
- **Yalnızca veritabanı ve güvenlik (Aşama 5A).** Ekranlar 5B, şikayet/hız sınırı 5C, push 5D.
- **Tablolar:** `conversations` (`listing_id` set null, `buyer_id`/`seller_id` cascade, `listing_title` kopyası, `last_message_at`, `buyer_last_read_at`, `seller_last_read_at`; `unique (listing_id, buyer_id)`) ve `messages` (`conversation_id` cascade, `sender_id` cascade, `body` btrim edilmiş 1-1000 karakter, `created_at` ve okundu zamanları `clock_timestamp()`). Düzenleme/silme yok.
- **Yetki:** istemciye insert/update/delete yetkisi ve politikası YOK; yalnızca `select` (RLS: konuşmanın iki tarafı). `buyer_last_read_at` ve `seller_last_read_at` select yetkisinden çıkarıldı (kolon düzeyi grant): karşı taraf okundu zamanını göremez; istemci `select *` kullanamaz, açık kolon listesi kullanmalı.
- **RPC'ler (hepsi `security definer`, `search_path` boş, anon yok):** `start_conversation(listing_id, body)` (yalnızca alıcı; yeni konuşma yalnızca aktif ve süresi dolmamış ilanda, mevcut konuşma devam eder; kendi ilanına yazılamaz), `send_message(conversation_id, body)`, `mark_conversation_read(conversation_id)` (yalnızca çağıranın kendi tarafı), `list_conversations(p_limit, p_before)` (en çok 50, `p_before` ile sayfalama, son mesaj lateral, karşı taraf adı/avatarı yalnızca izinli kolonlardan, `unread_count`, `can_send`), `get_unread_message_count()` (toplam, gizli konuşmalar hariç) ve dahili `are_blocked(a, b)` (iki yönlü, istemciden çağrılamaz).
- **Engelleme (iki yönlü):** engelleyen de engellenen de konuşma başlatamaz ve mesaj gönderemez; geçmiş silinmez; engelleyenin listesinde konuşma gizli ve okunmamışı toplama girmez; engellenenin listesinde görünür, `can_send = false`. Hata metinleri genel.
- **Silme zinciri:** ilan silinince `listing_id` null (başlık kopyası kalır, konuşma sürer); hesap silinince konuşmalar ve mesajlar cascade ile gider. `delete_my_account` (0007) ve `account.ts` değişmez. **5C notu:** mesaj şikayetinde ilgili mesajlar `reports`'a anlık kopya olarak yazılmalı (delil).
- **Realtime:** YALNIZCA `messages` `supabase_realtime` yayınına eklenir (`alter publication`, tekrar çalıştırılırsa "already member" hatası verir). `conversations` bilerek yayında DEĞİL: realtime'ın kolon yetkilerini uyguladığından emin olunmadığı için `conversations` güncellemesi `buyer_last_read_at` / `seller_last_read_at` değerlerini karşı tarafa sızdırabilirdi. Konuşma listesi yeni mesaj olayıyla ya da `list_conversations` yeniden çağrılarak tazelenir (5B). **Realtime davranışı SQL ile test edilemez: ilk test 5B'de iki hesapla yapılacak.**
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0008'den sonra. **Henüz çalıştırılmadı; aşağıdaki test de çalıştırılmadı.**
- Geri alma: dosyanın başındaki yorumda.

### RLS ve fonksiyon testleri (0009)
Tek `do` bloğu, sahte kullanıcılar A (satıcı), B (alıcı), C (üçüncü kişi); sonda `raise exception` ile her şey geri alınır. Başarılıysa **`ERROR: TÜM TESTLER GEÇTİ (geri alındı)`**; `TEST BAŞARISIZ: …` bir kontrolün tutmadığını gösterir; başka bir hata beklenmedik bir durumdur.

```sql
do $$
declare
  v_a uuid := 'a9000000-0000-0000-0000-00000000000a';
  v_b uuid := 'b9000000-0000-0000-0000-00000000000b';
  v_c uuid := 'c9000000-0000-0000-0000-00000000000c';
  l1 uuid := 'a9100000-0000-0000-0000-000000000001';
  l2 uuid := 'a9100000-0000-0000-0000-000000000002';
  l3 uuid := 'a9100000-0000-0000-0000-000000000003';
  l4 uuid := 'a9100000-0000-0000-0000-000000000004';
  l5 uuid := 'a9100000-0000-0000-0000-000000000005';
  l6 uuid := 'a9100000-0000-0000-0000-000000000006';
  v_cat int;
  v_cls int;
  v_conv uuid;
  v_conv2 uuid;
  v_n int;
  v_raw int;
  v_t text;
  v_ok boolean;
  v_ts1 timestamptz;
  v_ts2 timestamptz;
  r record;
begin
  insert into auth.users (id, aud, role, email) values
    (v_a, 'authenticated', 'authenticated', 'a9-test@example.invalid'),
    (v_b, 'authenticated', 'authenticated', 'b9-test@example.invalid'),
    (v_c, 'authenticated', 'authenticated', 'c9-test@example.invalid');
  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';
  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district) values
    (l1, v_a, v_cat, v_cls, 'İlan 1', 1000, 'Konya', 'Selçuklu'),
    (l2, v_a, v_cat, v_cls, 'İlan 2', 1000, 'Konya', 'Selçuklu'),
    (l3, v_a, v_cat, v_cls, 'İlan 3', 1000, 'Konya', 'Selçuklu'),
    (l4, v_a, v_cat, v_cls, 'İlan 4', 1000, 'Konya', 'Selçuklu'),
    (l5, v_a, v_cat, v_cls, 'İlan 5', 1000, 'Konya', 'Selçuklu'),
    (l6, v_a, v_cat, v_cls, 'İlan 6', 1000, 'Konya', 'Selçuklu');
  update listings set status = 'sold' where id = l2;
  update listings set status = 'removed' where id = l3;
  update listings set expires_at = now() - interval '1 minute' where id = l4;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_conv := public.start_conversation(l1, E'  Merhaba  ');
  v_conv2 := public.start_conversation(l1, 'İkinci mesaj');
  reset role;
  if v_conv is distinct from v_conv2 then raise exception 'TEST BAŞARISIZ: aynı ilana ikinci çağrı yeni konuşma açtı'; end if;
  select count(*) into v_n from conversations where listing_id = l1 and buyer_id = v_b;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: konuşma sayısı % (beklenen 1)', v_n; end if;
  select count(*) into v_n from messages where conversation_id = v_conv;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: mesaj sayısı % (beklenen 2)', v_n; end if;
  if not exists (select 1 from messages where conversation_id = v_conv and body = 'Merhaba' and sender_id = v_b) then
    raise exception 'TEST BAŞARISIZ: gövde btrim edilmiş saklanmadı';
  end if;
  if not exists (select 1 from conversations where id = v_conv and seller_id = v_a and listing_title = 'İlan 1' and buyer_last_read_at is not null and seller_last_read_at is null) then
    raise exception 'TEST BAŞARISIZ: konuşma alanları beklenen gibi değil';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.start_conversation(l1, 'kendi ilanım');
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: satıcı kendi ilanına yazabildi'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from conversations;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişi konuşma görüyor (%)', v_n; end if;
  select count(*) into v_n from messages;
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişi mesaj görüyor (%)', v_n; end if;
  v_ok := false;
  begin
    perform public.send_message(v_conv, 'sızma');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: üçüncü kişi mesaj gönderebildi'; end if;
  perform public.mark_conversation_read(v_conv);
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişinin listesinde konuşma var'; end if;
  if public.get_unread_message_count() <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişinin okunmamış sayısı sıfır değil'; end if;
  foreach v_t in array array[l2::text, l3::text, l4::text, 'a9100000-0000-0000-0000-0000000000ff'] loop
    v_ok := false;
    begin
      perform public.start_conversation(v_t::uuid, 'merhaba');
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: uygun olmayan ilanda konuşma başlatıldı (%)', v_t; end if;
  end loop;
  reset role;
  if (select seller_last_read_at from conversations where id = v_conv) is not null then
    raise exception 'TEST BAŞARISIZ: üçüncü kişi okundu zamanını değiştirdi';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach v_t in array array[
    format('insert into public.messages (conversation_id, sender_id, body) values (%L, %L, ''x'')', v_conv, v_b),
    format('insert into public.conversations (listing_id, buyer_id, seller_id, listing_title) values (%L, %L, %L, ''x'')', l6, v_b, v_a),
    'update public.conversations set last_message_at = now()',
    'update public.messages set body = ''x''',
    'delete from public.messages',
    'delete from public.conversations'
  ] loop
    v_ok := false;
    begin
      execute v_t;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: doğrudan yazma izinli: %', v_t; end if;
  end loop;
  foreach v_t in array array[
    'select buyer_last_read_at from public.conversations',
    'select seller_last_read_at from public.conversations',
    'select * from public.conversations',
    'select count(*) from public.conversations where seller_last_read_at is null'
  ] loop
    v_ok := false;
    begin
      execute v_t;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: okundu kolonu okunabiliyor: %', v_t; end if;
  end loop;
  select count(*) into v_n from (select id, listing_id, buyer_id, seller_id, listing_title, created_at, last_message_at from conversations) x;
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: B izinli kolonlarla konuşmayı okuyamadı'; end if;
  select count(*) into v_n from (select id, conversation_id, sender_id, body, created_at from messages) x;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: B mesajları okuyamadı (%)', v_n; end if;
  select * into r from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r.unread_count <> 0 or r.last_message_body <> 'İkinci mesaj' or r.last_message_sender_id <> v_b or r.is_buyer is not true or r.other_user_id <> v_a or r.can_send is not true then
    raise exception 'TEST BAŞARISIZ: B''nin liste satırı beklenen gibi değil';
  end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    execute 'select buyer_last_read_at from public.conversations';
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: satıcı alıcının okundu zamanını okuyabildi'; end if;
  select count(*) into v_n from messages;
  if v_n <> 2 then raise exception 'TEST BAŞARISIZ: satıcı mesajları göremiyor (%)', v_n; end if;
  select * into r from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r.unread_count <> 2 or r.other_user_id <> v_b or r.is_buyer is not false or r.can_send is not true or r.listing_title <> 'İlan 1' then
    raise exception 'TEST BAŞARISIZ: A''nın liste satırı beklenen gibi değil (okunmamış %)', r.unread_count;
  end if;
  if public.get_unread_message_count() <> 2 then raise exception 'TEST BAŞARISIZ: A''nın toplam okunmamışı 2 değil'; end if;
  select count(*) into v_n from public.list_conversations(10, '2000-01-01'::timestamptz);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: p_before eski tarih satır döndürdü'; end if;
  select count(*) into v_n from public.list_conversations(10, now() + interval '1 day');
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: p_before gelecek tarih satırı döndürmedi'; end if;
  select count(*) into v_n from public.list_conversations(0, null);
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: p_limit 0 en az 1 satıra çekilmedi'; end if;
  select count(*) into v_n from public.list_conversations(100000, null);
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: büyük p_limit sorunlu'; end if;
  reset role;

  select buyer_last_read_at, seller_last_read_at into v_ts1, v_ts2 from conversations where id = v_conv;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.mark_conversation_read(v_conv);
  if public.get_unread_message_count() <> 0 then raise exception 'TEST BAŞARISIZ: okundu işaretlenince okunmamış sıfırlanmadı'; end if;
  reset role;
  if (select buyer_last_read_at from conversations where id = v_conv) is distinct from v_ts1 then
    raise exception 'TEST BAŞARISIZ: satıcının okundu çağrısı alıcının zamanını değiştirdi';
  end if;
  if (select seller_last_read_at from conversations where id = v_conv) is not distinct from v_ts2 then
    raise exception 'TEST BAŞARISIZ: satıcının okundu zamanı güncellenmedi';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(v_conv, 'Cevap');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r.unread_count <> 1 or r.last_message_body <> 'Cevap' or r.last_message_sender_id <> v_a then
    raise exception 'TEST BAŞARISIZ: B için okunmamış/son mesaj yanlış';
  end if;
  if public.get_unread_message_count() <> 1 then raise exception 'TEST BAŞARISIZ: B toplam okunmamış 1 değil'; end if;
  perform public.mark_conversation_read(v_conv);
  if public.get_unread_message_count() <> 0 then raise exception 'TEST BAŞARISIZ: B okundu sonrası sıfır değil'; end if;
  foreach v_t in array array['', '   ', E'\n\t ', repeat('a', 1001)] loop
    v_ok := false;
    begin
      perform public.send_message(v_conv, v_t);
    exception when invalid_parameter_value then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: geçersiz gövde kabul edildi (uzunluk %)', length(v_t); end if;
  end loop;
  v_ok := false;
  begin
    perform public.send_message(v_conv, null);
  exception when invalid_parameter_value then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: null gövde kabul edildi'; end if;
  perform public.send_message(v_conv, repeat('a', 1000));
  perform public.send_message(v_conv, E'\n x \n');
  reset role;
  if not exists (select 1 from messages where conversation_id = v_conv and body = 'x') then
    raise exception 'TEST BAŞARISIZ: satır sonlu gövde btrim edilmedi';
  end if;

  update listings set status = 'sold' where id = l1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.start_conversation(l1, 'hala duruyor mu') is distinct from v_conv then
    raise exception 'TEST BAŞARISIZ: satılmış ilanda mevcut konuşma devam etmedi';
  end if;
  perform public.send_message(v_conv, 'satıldı mı');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(v_conv, 'satıldı');
  reset role;
  update listings set status = 'active' where id = l1;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(v_conv, 'engelden önce');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.get_unread_message_count() < 1 then raise exception 'TEST BAŞARISIZ: engel öncesi B okunmamışı yok'; end if;
  insert into blocks (blocker_id, blocked_id) values (v_b, v_a);
  foreach v_t in array array['send', 'start'] loop
    v_ok := false;
    begin
      if v_t = 'send' then
        perform public.send_message(v_conv, 'engelli');
      else
        perform public.start_conversation(l6, 'engelli');
      end if;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: engelleyen yazabildi (%)', v_t; end if;
  end loop;
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyenin listesinde konuşma görünüyor'; end if;
  if public.get_unread_message_count() <> 0 then raise exception 'TEST BAŞARISIZ: gizli konuşmanın okunmamışı toplama girdi (engelleyen B)'; end if;
  select count(*) into v_n from messages where conversation_id = v_conv;
  if v_n < 5 then raise exception 'TEST BAŞARISIZ: engel sonrası geçmiş görünmüyor (%)', v_n; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.send_message(v_conv, 'engellenen yazıyor');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: engellenen yazabildi'; end if;
  select * into r from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r.conversation_id is distinct from v_conv or r.can_send is not false then
    raise exception 'TEST BAŞARISIZ: engellenenin listesinde konuşma ya da can_send yanlış';
  end if;
  select count(*) into v_n from messages where conversation_id = v_conv;
  if v_n < 5 then raise exception 'TEST BAŞARISIZ: engellenen geçmişi göremiyor'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_b and blocked_id = v_a;
  perform public.send_message(v_conv, 'engel kalktı');
  select count(*) into v_n from public.list_conversations();
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: engel kalkınca konuşma listeye dönmedi'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(v_conv, 'engelden önce 2');
  reset role;
  select count(*) into v_raw from messages m join conversations c on c.id = m.conversation_id
    where c.id = v_conv and m.sender_id = v_b and m.created_at > coalesce(c.seller_last_read_at, '-infinity');
  if v_raw < 1 then raise exception 'TEST BAŞARISIZ: hazırlık: A için okunmamış mesaj yok'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.get_unread_message_count() <> v_raw then raise exception 'TEST BAŞARISIZ: engel öncesi A okunmamışı % (beklenen %)', public.get_unread_message_count(), v_raw; end if;
  insert into blocks (blocker_id, blocked_id) values (v_a, v_b);
  select count(*) into v_n from public.list_conversations();
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen A''nın listesinde konuşma görünüyor'; end if;
  if public.get_unread_message_count() <> 0 then raise exception 'TEST BAŞARISIZ: gizli konuşmanın okunmamışı toplama girdi (engelleyen A)'; end if;
  v_ok := false;
  begin
    perform public.send_message(v_conv, 'engelleyen yazıyor');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: engelleyen A yazabildi'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.send_message(v_conv, 'engellenen B yazıyor');
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: A''nın engellediği B yazabildi'; end if;
  select * into r from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r.conversation_id is distinct from v_conv or r.can_send is not false then
    raise exception 'TEST BAŞARISIZ: B''nin listesinde konuşma ya da can_send yanlış (A engelledi)';
  end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_a and blocked_id = v_b;
  perform public.send_message(v_conv, 'engel kalktı 2');
  select count(*) into v_n from public.list_conversations();
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: A engeli kaldırınca konuşma dönmedi'; end if;
  reset role;

  set local role anon;
  foreach v_t in array array[
    'select count(*) from public.conversations',
    'select count(*) from public.messages',
    'select public.list_conversations()',
    'select public.get_unread_message_count()',
    'select public.start_conversation(null, ''x'')',
    'select public.send_message(null, ''x'')',
    'select public.mark_conversation_read(null)'
  ] loop
    v_ok := false;
    begin
      execute v_t;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: anon erişebildi: %', v_t; end if;
  end loop;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  foreach v_t in array array[
    'select public.list_conversations()',
    'select public.get_unread_message_count()',
    'select public.start_conversation(null, ''x'')',
    'select public.send_message(null, ''x'')',
    'select public.mark_conversation_read(null)'
  ] loop
    v_ok := false;
    begin
      execute v_t;
    exception when insufficient_privilege then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz çağrı hata vermedi: %', v_t; end if;
  end loop;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ok := false;
  begin
    perform public.are_blocked(v_a, v_b);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: istemci are_blocked çağırabildi'; end if;
  reset role;

  for r in
    select p.proname, p.prosecdef, array_to_string(p.proconfig, ',') as cfg, p.proacl::text as acl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('start_conversation', 'send_message', 'mark_conversation_read', 'list_conversations', 'get_unread_message_count', 'are_blocked')
  loop
    if not r.prosecdef then raise exception 'TEST BAŞARISIZ: % security definer değil', r.proname; end if;
    if r.cfg is null or r.cfg not like '%search_path=%' then raise exception 'TEST BAŞARISIZ: % search_path ayarlı değil', r.proname; end if;
    if r.acl is null or r.acl ~ '(^|[{,])=X/' or r.acl ~ '(^|[{,])anon=' then raise exception 'TEST BAŞARISIZ: % public/anon execute yetkisi var (%)', r.proname, r.acl; end if;
    if r.proname = 'are_blocked' and r.acl ~ '(^|[{,])authenticated=' then raise exception 'TEST BAŞARISIZ: are_blocked authenticated''a açık'; end if;
    if r.proname <> 'are_blocked' and r.acl !~ '(^|[{,])authenticated=X/' then raise exception 'TEST BAŞARISIZ: % authenticated''a açık değil', r.proname; end if;
  end loop;

  foreach v_t in array array[
    format('insert into messages (conversation_id, sender_id, body) values (%L, %L, '' x'')', v_conv, v_b),
    format('insert into messages (conversation_id, sender_id, body) values (%L, %L, %L)', v_conv, v_b, repeat('a', 1001)),
    format('insert into messages (conversation_id, sender_id, body) values (%L, %L, '''')', v_conv, v_b),
    format('insert into conversations (listing_id, buyer_id, seller_id, listing_title) values (%L, %L, %L, ''x'')', l6, v_a, v_a),
    format('insert into conversations (listing_id, buyer_id, seller_id, listing_title) values (%L, %L, %L, ''x'')', l1, v_b, v_a)
  ] loop
    v_ok := false;
    begin
      execute v_t;
    exception when check_violation or unique_violation then v_ok := true; end;
    if not v_ok then raise exception 'TEST BAŞARISIZ: kısıt çalışmadı: %', v_t; end if;
  end loop;

  select count(*) into v_n from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages';
  if v_n <> 1 then raise exception 'TEST BAŞARISIZ: realtime yayınında messages yok (%)', v_n; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_conv2 := public.start_conversation(l5, 'merhaba 5');
  reset role;
  delete from listings where id = l5;
  if not exists (select 1 from conversations where id = v_conv2 and listing_id is null and listing_title = 'İlan 5') then
    raise exception 'TEST BAŞARISIZ: ilan silinince konuşma/başlık kopyası korunmadı';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_message(v_conv2, 'ilan silindi ama yazışma sürüyor');
  reset role;

  delete from auth.users where id = v_a;
  if exists (select 1 from conversations where seller_id = v_a or buyer_id = v_a) then
    raise exception 'TEST BAŞARISIZ: hesap silinince konuşmalar kaldı';
  end if;
  if exists (select 1 from messages where conversation_id in (v_conv, v_conv2)) then
    raise exception 'TEST BAŞARISIZ: hesap silinince mesajlar kaldı';
  end if;
  if not exists (select 1 from profiles where id = v_b) then
    raise exception 'TEST BAŞARISIZ: B''nin profili silindi';
  end if;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end $$;
```

## 0010_get_conversation.sql
- **`get_conversation(p_conversation_id uuid)`:** `list_conversations` ile aynı satır ve aynı kurallar, tek konuşma için (sohbet ekranı üst bilgisi ve `can_send`). Katılımcı değilse, konuşma yoksa ya da id null ise 0 satır; engelleyenin gözünde 0 satır, engellenen satırı görür ve `can_send = false`; okundu zamanları döndürülmez; okunmamış sayısı çağıranın kendi tarafından; karşı tarafın bilgisi yalnızca izinli `profiles` kolonlarından. `security definer`, `search_path` boş, anon yok, oturumsuz çağrı `Oturum gerekli` (42501).
- Çalıştırma: SQL Editor → New query → dosyayı yapıştır → Run. 0009'dan sonra. **Henüz çalıştırılmadı; aşağıdaki test de çalıştırılmadı.**
- Geri alma: `drop function public.get_conversation(uuid);`

### Test (0010)
Tek `do` bloğu, sahte kullanıcılar A (satıcı), B (alıcı), C (üçüncü kişi); sonda `raise exception` ile her şey geri alınır. Başarılıysa **`ERROR: TÜM TESTLER GEÇTİ (geri alındı)`**.

```sql
do $$
declare
  v_a uuid := 'a1000000-0000-0000-0000-00000000000a';
  v_b uuid := 'b1000000-0000-0000-0000-00000000000b';
  v_c uuid := 'c1000000-0000-0000-0000-00000000000c';
  l1 uuid := 'a1100000-0000-0000-0000-000000000001';
  v_cat int;
  v_cls int;
  v_conv uuid;
  v_n int;
  v_ok boolean;
  v_def text;
  r record;
  r2 record;
begin
  insert into auth.users (id, aud, role, email) values
    (v_a, 'authenticated', 'authenticated', 'a10-test@example.invalid'),
    (v_b, 'authenticated', 'authenticated', 'b10-test@example.invalid'),
    (v_c, 'authenticated', 'authenticated', 'c10-test@example.invalid');
  select cat.id, ac.id into v_cat, v_cls
  from categories cat join animal_classes ac on ac.category_id = cat.id
  where cat.slug = 'buyukbas' and ac.name = 'İnek';
  insert into listings (id, seller_id, category_id, animal_class_id, title, price, city, district)
  values (l1, v_a, v_cat, v_cls, 'İlan 1', 1000, 'Konya', 'Selçuklu');

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_conv := public.start_conversation(l1, 'Merhaba');
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_conv);
  if not found then raise exception 'TEST BAŞARISIZ: satıcı konuşmayı alamadı'; end if;
  if r.conversation_id <> v_conv or r.listing_id <> l1 or r.listing_title <> 'İlan 1' or r.other_user_id <> v_b
     or r.is_buyer is not false or r.last_message_body <> 'Merhaba' or r.last_message_sender_id <> v_b
     or r.unread_count <> 1 or r.can_send is not true then
    raise exception 'TEST BAŞARISIZ: satıcının satırı beklenen gibi değil';
  end if;
  select * into r2 from public.list_conversations();
  if not found then raise exception 'TEST BAŞARISIZ: liste satırı yok'; end if;
  if r2.conversation_id is distinct from r.conversation_id or r2.other_user_id is distinct from r.other_user_id
     or r2.unread_count is distinct from r.unread_count or r2.last_message_body is distinct from r.last_message_body
     or r2.can_send is distinct from r.can_send or r2.is_buyer is distinct from r.is_buyer
     or r2.listing_title is distinct from r.listing_title then
    raise exception 'TEST BAŞARISIZ: get_conversation ve list_conversations satırları farklı';
  end if;
  select count(*) into v_n from public.get_conversation(null);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: null id satır döndürdü'; end if;
  select count(*) into v_n from public.get_conversation('a1100000-0000-0000-0000-0000000000ff');
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: olmayan id satır döndürdü'; end if;
  perform public.mark_conversation_read(v_conv);
  select * into r from public.get_conversation(v_conv);
  if not found or r.unread_count <> 0 then raise exception 'TEST BAŞARISIZ: okundu sonrası okunmamış sıfır değil'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_conv);
  if not found then raise exception 'TEST BAŞARISIZ: alıcı konuşmayı alamadı'; end if;
  if r.is_buyer is not true or r.other_user_id <> v_a or r.unread_count <> 0 or r.can_send is not true then
    raise exception 'TEST BAŞARISIZ: alıcının satırı beklenen gibi değil';
  end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.get_conversation(v_conv);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: üçüncü kişi konuşmayı aldı'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into blocks (blocker_id, blocked_id) values (v_b, v_a);
  select count(*) into v_n from public.get_conversation(v_conv);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen B konuşmayı görüyor'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_conv);
  if not found then raise exception 'TEST BAŞARISIZ: engellenen A konuşmayı göremiyor'; end if;
  if r.can_send is not false then raise exception 'TEST BAŞARISIZ: engellenen A için can_send false değil'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_b and blocked_id = v_a;
  select * into r from public.get_conversation(v_conv);
  if not found or r.can_send is not true then raise exception 'TEST BAŞARISIZ: engel kalkınca satır ya da can_send dönmedi'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into blocks (blocker_id, blocked_id) values (v_a, v_b);
  select count(*) into v_n from public.get_conversation(v_conv);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: engelleyen A konuşmayı görüyor'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_conv);
  if not found then raise exception 'TEST BAŞARISIZ: engellenen B konuşmayı göremiyor'; end if;
  if r.can_send is not false then raise exception 'TEST BAŞARISIZ: engellenen B için can_send false değil'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from blocks where blocker_id = v_a and blocked_id = v_b;
  select * into r from public.get_conversation(v_conv);
  if not found or r.can_send is not true then raise exception 'TEST BAŞARISIZ: A engeli kaldırınca satır ya da can_send dönmedi'; end if;
  reset role;

  select pg_get_function_result(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'get_conversation';
  if v_def is null or v_def like '%last_read%' then raise exception 'TEST BAŞARISIZ: dönüş kolonları okundu zamanı içeriyor ya da fonksiyon yok'; end if;

  set local role anon;
  v_ok := false;
  begin
    perform * from public.get_conversation(v_conv);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: anon get_conversation çağırabildi'; end if;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  v_ok := false;
  begin
    perform * from public.get_conversation(v_conv);
  exception when insufficient_privilege then v_ok := true; end;
  if not v_ok then raise exception 'TEST BAŞARISIZ: oturumsuz çağrı hata vermedi'; end if;
  reset role;

  for r in
    select p.prosecdef, array_to_string(p.proconfig, ',') as cfg, p.proacl::text as acl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_conversation'
  loop
    if not r.prosecdef then raise exception 'TEST BAŞARISIZ: get_conversation security definer değil'; end if;
    if r.cfg is null or r.cfg not like '%search_path=%' then raise exception 'TEST BAŞARISIZ: search_path ayarlı değil'; end if;
    if r.acl is null or r.acl ~ '(^|[{,])=X/' or r.acl ~ '(^|[{,])anon=' then raise exception 'TEST BAŞARISIZ: public/anon execute yetkisi var (%)', r.acl; end if;
    if r.acl !~ '(^|[{,])authenticated=X/' then raise exception 'TEST BAŞARISIZ: authenticated''a açık değil'; end if;
  end loop;

  delete from listings where id = l1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.get_conversation(v_conv);
  if not found or r.listing_id is not null or r.listing_title <> 'İlan 1' then
    raise exception 'TEST BAŞARISIZ: ilan silinince satır ya da başlık kopyası yanlış';
  end if;
  reset role;

  delete from auth.users where id = v_a;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.get_conversation(v_conv);
  if v_n <> 0 then raise exception 'TEST BAŞARISIZ: hesap silinince konuşma döndü'; end if;
  reset role;

  raise exception 'TÜM TESTLER GEÇTİ (geri alındı)';
end $$;
```

## 0011_conversation_listing_thumb.sql
`list_conversations` ve `get_conversation` dönüşüne `listing_thumb_path` eklenir: ilanın ilk fotoğrafı (thumb yoksa tam yol); ilan silinmişse ya da fotoğraf yoksa null. Dönüş tablosu değiştiği için iki fonksiyon silinip yeniden oluşturulur. `listing_images` politikasına dokunulmaz. Test: `supabase/tests/0011_conversation_listing_thumb_test.sql`. **Supabase'de uygulandı, testleri geçti (Samet bildirdi).**

## 0012_messaging_safety.sql
Aşama 5C veritabanı tarafı: `conversation_reports` tablosu (RLS açık, politika yok; yalnızca `report_conversation` RPC yazar, yalnızca service_role okur; kanıt olarak son 30 mesaj kopyalanır), hız sınırı ve kopya mesaj koruması (`start_conversation` ve `send_message` aynı imzayla yeniden yazıldı). Yeni hata kodları: MR001 (hız sınırı), MR002 (kopya mesaj), MR003 (çok şikayet). Test: `supabase/tests/0012_messaging_safety_test.sql`. **Supabase'de uygulandı, testleri geçti (Samet bildirdi).** İstemci tarafı (⋯ menüsü, `reportConversation`, `messagingErrors.ts`) henüz yapılmadı.

## Bilinen eksik
- İlan silme akışı (`deleteListing`) önce ilanı `removed` yapar, sonra storage dosyalarını (tam kopya + thumb), sonra ilan satırını siler. Araya hata girerse ilan gizli "Kaldırıldı" olarak kalır ve tekrar silinebilir; yetim dosya bırakmaz. Kalan boşluk: uygulama silme akışı başlamadan, fotoğraf yükleme sırasında kapanırsa (oluşturma/düzenleme) yüklenmiş ama hiçbir satıra bağlanmamış dosyalar kalabilir; şimdilik temizleyen bir iş yok.
