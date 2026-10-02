# Migration'lar

Migration'lar SQL Editor'den elle çalıştırılır (`db push` kullanılmaz). Sırayla çalıştır: `0001_profiles.sql`, sonra `0002_listings.sql`.

## 0002_listings.sql
- Referans tabloları `categories`, `animal_classes`, `breeds` (seed verisiyle) ve `listings`, `listing_images` tablolarını oluşturur.
- RLS hepsinde açık, `anon` yetkisiz. İlanlar yalnızca giriş yapmış kullanıcıya açık: aktif ve süresi dolmamış ilanlar ya da kendi ilanı.
- `expires_at` istemciden yazılamaz (yenileme Aşama 2D'de `renew_listing` RPC ile gelecek). Status geçişlerini ve kategori/sınıf/ırk tutarlılığını trigger denetler; 9. fotoğraf eklenemez.
- Public `listing-images` bucket'ını (5 MB, jpeg/png/webp) ve `{auth.uid()}/...` klasör politikalarını kurar.
- Çalıştırma: SQL Editor → New query → dosyanın tamamını yapıştır → Run. Yarım kalma riskine karşı dosyayı `begin;` ve `commit;` arasına alabilirsin.
- Not: `pending`/`rejected` geçişleri yalnızca `service_role` ile yapılır; SQL Editor'deki doğrudan (JWT'siz) güncellemeler bu muafiyeti almaz.

## Bilinen eksik
- İlan silinince `listing-images` bucket'ındaki dosyalar otomatik silinmez (cascade storage'a işlemez), orphan dosya kalır. Temizlik sonraki aşamaya kalır.
