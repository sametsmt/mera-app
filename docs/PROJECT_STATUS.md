# MERA — Proje Durumu

Son güncelleme: 2026-10-03, Aşama 3A (dal `stage-3a`). `tsc --noEmit` temiz. **2D: DB doğrulandı** (0004 Supabase'de uygulandı, RLS/fonksiyon testleri 1–7b geçti, 3 Ekim 2026); **arayüz ve Storage cihazda denenmedi**. **3A: kod yazıldı, doğrulanmadı** (cihazda ve gerçek veride çalıştırılmadı). "Doğrulanmadı" = koddan çıkarıldı ama denenmedi.

MERA: Türkiye'de büyükbaş / küçükbaş / kanatlı hayvan alım-satım mobil uygulaması (sahibinden tarzı, uygulama içi ödeme yok). Expo SDK 54 + Expo Router + TypeScript (strict) + Supabase. Tüm kullanıcı metinleri Türkçe.

## 1. Aşama durumu

| Aşama | Durum | Not |
|---|---|---|
| 1 İskelet (giriş, sekmeler, profil) | Tamam | Google + Apple giriş, profil düzenleme |
| 2A DB (ilan şeması, RLS, storage) | Tamam | `0002_listings.sql` |
| 2B İlan formu | Tamam | `ListingForm` (2D'de ortak bileşene çıkarıldı) |
| 2C Feed + detay | Tamam | `app/(tabs)/index.tsx`, `app/listing/[id].tsx` |
| 2C.1 Thumbnail | Tamam | `0003_listing_thumbs.sql` |
| 2D İlanlarım / düzenle / sil / yenile / satıldı | DB doğrulandı; UI ve Storage doğrulanmadı | `0004` uygulandı, SQL testleri geçti (`supabase/README_MIGRATIONS.md`). Cihazda denenecek: ekranlar, fotoğraf düzenleme, silince Storage dosyalarının kalmaması |
| 3A Feed'de arama ve filtre | Kod yazıldı, doğrulanmadı | Başlık araması, il, fiyat aralığı; migration yok |
| 3B Favori | Yok | |
| 4 Mesajlaşma, SMS doğrulama, şikayet/engelle, hesap silme | Yok | Mesajlar sekmesi `ComingSoon`, "Mesaj Gönder" butonu pasif |
| 5 Admin paneli, AI ön moderasyon | Yok | `pending`/`rejected` status DB'de hazır, kullanan kod yok |

Migration'lar 0001–0004 uzak Supabase'de uygulanmış kabul edilir (0004 için kullanıcı doğruladı). 3A yeni migration gerektirmez.

## 2. Kararlar (kodda görünmeyebilir)

- SDK 54'te kalınır; Xcode 16.2 SDK 55+'ı derleyemiyor.
- Migration'ları Claude yazar, Samet Supabase SQL Editor'de elle çalıştırır. `db push` yok.
- Supabase'de "Automatically expose new tables" kapalı: her yeni tablo/kolon/fonksiyon için grant açıkça yazılır. Automatic RLS açık.
- Publishable key kullanılır, secret key asla. (Env değişkeni adı hâlâ `EXPO_PUBLIC_SUPABASE_ANON_KEY`.)
- Native paket/plugin değişikliği Xcode'dan yeniden build ister; JS değişikliği Fast Refresh ile yeter.
- Expo Go kullanılamaz (native modül var); dev client kullanılır.

## 3. Genel yapı

Git kökü `mera-app/`. Yol alias'ı: `@/*` → `src/*`.

```
app/                      Expo Router rotaları
  _layout.tsx             AuthProvider + Stack.Protected (oturum varsa (tabs) + stack ekranları, yoksa (auth))
  (auth)/login.tsx        Google / Apple giriş
  (tabs)/index.tsx        Feed (kategori chip + sonsuz kaydırma)
  (tabs)/post.tsx         İlan ver (ListingForm)
  (tabs)/messages.tsx     ComingSoon
  (tabs)/profile.tsx      Profil düzenle, İlanlarım bağlantısı, çıkış
  listing/[id].tsx        İlan detayı (sahibine durum + işlem butonları)
  listing/edit/[id].tsx   İlan düzenle (ListingForm)
  my-listings.tsx         İlanlarım
src/
  providers/AuthProvider  session + loading context
  hooks/                  useListingFeed, useProfile, useReferenceData
  lib/                    supabase, socialAuth(.native/.types), listings, listingForm, listingStatus, format, confirm
  components/             Button, Avatar, ComingSoon, AppleSignInButton(.native)
  components/listing/     ListingForm (ilan ver + düzenle ortak formu), OwnerActions, StatusBadge,
                          ListingCard (ownerView seçeneği), PhotoStrip (sıralama), PhotoGallery ve diğerleri
  constants/turkeyCities  81 il
  theme/, types/database.ts (elle yazılmış tipler, generate edilmemiş; Functions: renew_listing)
supabase/migrations/      0001–0004 (+ README_MIGRATIONS.md: her migration + RLS test SQL'leri)
```

Platform ayrımı: `socialAuth.ts` / `AppleSignInButton.tsx` web sürümü (devre dışı); `.native` dosyalar iOS/Android. Apple yalnızca iOS.

`app.json`: `reactCompiler` ve `typedRoutes` açık, `userInterfaceStyle: light`, bundle id `com.asimsametsimit.mera`, EAS projectId tanımlı. `.expo/types` repoda yok; typedRoutes tipleri dev server ile üretilir. `eas.json`: development / preview / production profilleri.

## 4. Migration'lar

| Dosya | Ne yapar |
|---|---|
| `0001_profiles.sql` | `profiles` (id → auth.users, full_name, avatar_url, phone, phone_verified, account_type bireysel/kurumsal, city, district). `set_updated_at()` ve `handle_new_user()` (security definer; `auth.users` insert trigger'ı ile profil açar). |
| `0002_listings.sql` | `categories` / `animal_classes` / `breeds` (seed: 3 kategori, 15 sınıf, 20 ırk). `listings` (status active/sold/removed/pending/rejected, `expires_at` default now()+30 gün). `listing_images`. `listings_guard()` ve `listing_images_limit()` trigger'ları. Public `listing-images` bucket (5 MB; jpeg/png/webp) ve storage policy'leri. |
| `0003_listing_thumbs.sql` | `listing_images.thumb_path` (nullable). INSERT policy'sini yeniden yazar (`path` `{uid}/`, `thumb_path` `{uid}/thumbs/` ile başlamalı). `grant insert (thumb_path)`. |
| `0004_listing_management.sql` | `listings_guard()` sıkılaştırıldı (aşağıda). `renew_listing(uuid)` RPC: security definer; yalnızca sahibi, `active` ve süresi dolmuş/kalan ≤ 7 gün; yeni süre `expires_at = default`; `execute` yalnız `authenticated`. |

Trigger'lar:
- `listings_guard` (0004 sonrası): animal_class/breed kategoriyle tutarlı olmalı. INSERT yalnızca `active`. UPDATE'te `seller_id` ve `created_at` değişmez. İstemci yalnızca `active/sold/removed` yapabilir. Açık geçişler: `active→sold`, `sold→active`, `active→removed`. `removed` son durumdur (kullanıcıdan değişmez). `pending`/`rejected` ilan istemciden hiç güncellenemez (DELETE serbest); Aşama 5'te bu kontrole admin kolu eklenecek (migration'da TODO). Muafiyet yalnızca `service_role`.
- `listing_images_limit`: ilan başına en fazla 8 fotoğraf; ilan satırını `for update` kilitler.

## 5. RLS ve grant özeti

Genel: tüm tablolarda RLS açık, `anon` hiçbir şeye erişemez (`revoke all` sonrası yalnızca `authenticated` grant'leri). Trigger fonksiyonlarında `revoke execute ... from public, anon, authenticated`. `renew_listing`: `public`/`anon` revoke, `authenticated` execute.

| Tablo | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | tüm authenticated (tüm kolonlar) | yok (trigger açar) | yalnız kendi satırı; kolonlar: full_name, avatar_url, city, district | yok |
| categories / animal_classes / breeds | authenticated | yok | yok | yok |
| listings | `active` ve süresi dolmamış, ya da kendi ilanı (her durum) | `seller_id = auth.uid()`; kolon listesi (status, expires_at yok) | kendi satırı; kolonlar: içerik alanları + `status` (geçişler guard'da); `expires_at` yalnız `renew_listing` ile | kendi satırı (her durumda) |
| listing_images | görünür ilana ait olanlar | ilan sahibi; `path`/`thumb_path` kendi klasöründe | ilan sahibi; yalnız `position` | ilan sahibi |
| storage.objects (`listing-images`) | yalnız kendi klasörü | yalnız kendi klasörü | policy yok | yalnız kendi klasörü |

Okuma storage'da public URL ile yapılır (`getPublicUrl`); `anon` için `storage.objects` policy'si yok (listeleme kapalı).

## 6. Auth akışı

1. `src/lib/supabase.ts`: client `AsyncStorage` ile oturumu saklar, `autoRefreshToken` açık; AppState `active` iken refresh başlar, arka planda durur.
2. `AuthProvider`: açılışta `getSession()`, sonra `onAuthStateChange` dinler. `loading` bitene kadar splash açık, hiçbir ekran render edilmez (`app/_layout.tsx`).
3. Yönlendirme `Stack.Protected` ile: oturum yoksa yalnız `(auth)`, varsa `(tabs)`, `listing/[id]`, `listing/edit/[id]`, `my-listings`.
4. Giriş (`socialAuth.native.ts`): Google → `GoogleSignin.signIn()` → `idToken` → `supabase.auth.signInWithIdToken('google')`. Apple → `AppleAuthentication.signInAsync` → `identityToken` → `signInWithIdToken('apple')`; Apple adı yalnız ilk girişte gelir, profildeki `full_name` boşsa yazılır. Supabase tarafı: Google'da "Skip nonce check" açık olmalı (SETUP.md).
5. Yeni kullanıcıda `handle_new_user` trigger'ı profil satırını açar (ad/avatar `raw_user_meta_data`'dan).
6. Çıkış: `signOutAll()` (Google signOut + `supabase.auth.signOut()`), onay penceresiyle (`confirmAction`).
7. Web'de giriş devre dışı ("Şimdilik mobil uygulamadan giriş yapabilirsiniz").

## 7. İlan akışları (`src/lib/listings.ts`)

### Yükleme (`createListing`)

Form doğrulaması `validate()` (`listingForm.ts`) ile istemcide; çift gönderimi `ListingForm` içindeki `submittingRef` engeller. Sonra:

1. Her fotoğraf için orijinalden iki JPEG üretilir. **Tam kopya** uzun kenar 1600 px, kalite 0.8. **Thumb** uzun kenar 480 px, kalite 0.7. Küçük görsel büyütülmez.
2. Storage'a yüklenir: `{uid}/{uuid}.jpg` ve `{uid}/thumbs/{uuid}.jpg` (`upsert: false`).
3. `listings` satırı insert edilir (`buildPayload`; status/expires_at gönderilmez, DB default'u).
4. `listing_images` satırları toplu insert edilir (`path`, `thumb_path`, `position` = seçim sırası; ilk fotoğraf kapak).
5. Hata olursa: yüklenen tüm dosyalar silinir, açılmış ilan satırı silinir; kullanıcıya Türkçe hata mesajı verilir.

Sınırlar: **en az 1**, en fazla 8 fotoğraf (alt sınır istemcide `validate`/`createListing`/`updateListing`; üst sınır ayrıca DB trigger'ında), başlık 3–100, açıklama ≤2000, fiyat >0 ve ≤999.999.999. Telefon: `showPhone` açıksa `05xxxxxxxxx` doğrulanır, yoksa `contact_phone = null`. Profildeki il/ilçe yeni ilan formuna bir kez ön-doldurulur.

### Düzenleme, silme, durum, yenileme (2D)

Ekranlar: `listing/[id].tsx` (butonlar `OwnerActions`), `listing/edit/[id].tsx`.

- **Form:** İlan ver ve düzenle aynı `ListingForm`'u kullanır. `PhotoItem` iki türlüdür: `new` (galeriden, yüklenecek) ve `existing` (kayıtlı; `id`, `path`, `thumbPath`). Fotoğraflar sola/sağa butonlarıyla sıralanır (ilk = kapak).
- **`updateListing`:** yeni fotoğrafları yükle (tam + thumb) → ilan alanlarını güncelle → kaldırılan fotoğraf satırlarını sil → yeni satırları ekle → `position` yaz (`(listing_id, position)` unique kısıtı yok, doğrudan) → kaldırılanların dosyalarını sil. Satırlar eklenmeden hata olursa yüklenen yeni dosyalar silinir. Satır silme, 8-fotoğraf trigger'ı yüzünden eklemeden önce yapılır.
- **`deleteListing`:** (active/sold ise) `status = removed` → storage dosyaları (tam + thumb) → ilan satırı (fotoğraf satırları cascade). Araya hata girerse ilan gizli "Kaldırıldı" kalır, tekrar silinebilir; kırık görsel/yetim dosya bırakmaz. `pending`/`rejected` ilanda `removed` adımı atlanır (guard izin vermez), DELETE serbest. Onay: `confirmAction`.
- **`setListingStatus`:** `active ↔ sold`. Süresi dolmuş ilan `active`e dönse de görünmez; "Yenile" butonu çıkar.
- **`renewListing`:** `renew_listing` RPC. Kural sunucuda; `canRenew` yalnızca butonu gösterir.
- **Kim neyi yapar:** yalnızca `active` (süresi dolmuş dahil) ilan düzenlenir. `sold` önce geri alınır. `removed`, `pending`, `rejected` yalnızca silinebilir.
- **Görünür durum:** `listingStatus.ts`. "Süresi doldu" ayrı status değil: `active` + `expires_at` geçmiş. Rozet ve kalan süre buradan.

## 8. Feed ve sayfalama

- `fetchListings(FeedFilters & {page})`: `status = active` ve `expires_at > now` (RLS'e ek olarak istemcide de süzülür); `created_at desc, id desc`; `range(page*12, +11)`; her ilan için `listing_images` embed'i `position` sırasıyla `limit(1)` (yalnız kapak). İsteğe bağlı filtreler: kategori, il (`eq city`), fiyat alt/üst (`gte`/`lte`; boş ya da 0 = sınır yok), başlık araması. `hasMore = dönen == PAGE_SIZE (12)`.
- **Arama ve filtre (3A):** arama yalnızca başlıkta, tek `.ilike('title', …)`; ham girdi `.or()` içine konmaz. Desen `src/lib/escapeLike.ts` ile kurulur: `\`, `%`, `_` kaçırılır, `*` (PostgREST `%` gibi okuyabilir) kaldırılır, girdi kırpılır ve 100 karaktere kesilir. Ekranda yazma durunca 400 ms sonra (`useDebouncedValue`) ya da klavyede "Ara" ile hemen sorgulanır. Filtre paneli `FeedFilterSheet` (alttan açılan `Modal`, "Uygula"/"Temizle"; rozet = il (1) + fiyat aralığı (1); kategori ve arama rozete girmez). `useListingFeed` filtre alanlarını ilkel değerlerden bir nesneye toplar; içerik değişince `reset` yenilenir, `epoch` artar, sayfa 0'dan başlar, devam eden `loadMore`/`silentRefresh` yok sayılır ve `busyMore` bırakılır. `silentRefresh`, `loadMore` ve çekip yenileme aynı aktif filtreyle sorgular. Sonuç yoksa ve herhangi bir kriter (arama, il, fiyat, kategori) aktifse "Aradığın kriterlere uygun ilan bulunamadı" + "Filtreleri temizle" (hepsini sıfırlar).
- Sorgular açık kolon listesi kullanır (`LIST_SELECT`, `DETAIL_SELECT`); listede `description` / `contact_phone` çekilmez.
- Sayfalama **offset tabanlı**, `useListingFeed`: `page` ref'i; kategori değişimi/çekip yenileme `epoch` artırır, eski istekler yok sayılır; `loadMore` `busyMore` ile kilitli; `dedupe` çift id'yi eler; yükleme hatasında alt satırda "Tekrar dene".
- `silentRefresh`: sekmeye dönüşte ilk sayfayı çekip listenin başına birleştirir. Taze sayfanın kapsadığı aralıkta olup yanıtta bulunmayan ilanlar (silinen/satılan/süresi dolan) listeden çıkarılır; daha eski (sonraki sayfalardan yüklenmiş) ilanlara dokunulmaz.
- `ListingCard`: `thumb_path ?? path` (eski kayıtlar için tam boyuta düşer). `ownerView`'da alt satır durum rozeti + kalan süredir. `FlatList` `getItemLayout` ile sabit kart yüksekliği kullanır.
- Detay (`fetchListing(id, viewerId)`): UUID regex kontrolü. Sahibi kendi ilanını her durumda görür (select policy zaten izin verir; 0004'te değişmedi), başkası yalnızca `active` ve süresi dolmamış ilanı. Bulunamazsa "Bu ilan artık yayında değil". Ekran odaklanınca sessizce tazelenir (düzenlemeden dönüş).
- İlanlarım (`fetchMyListings`): sahibinin tüm ilanları, en fazla 200, sayfalama yok; ekran odaklanınca tazelenir.
- İletişim: "Ara" (`tel:`) ve "WhatsApp" (`wa.me/90…`) yalnız satıcı telefon paylaştıysa; kendi ilanında yerine `OwnerActions` görünür.

## 9. Bilinen eksikler

- Favori yok. Arama yalnızca başlıkta; ilçe, ırk, hayvan sınıfı filtresi yok. Mesajlaşma, SMS telefon doğrulama, şikayet/engelle, hesap silme yok. Admin/moderasyon yok.
- Kullanım Koşulları / Gizlilik Politikası giriş ekranında düz metin, bağlantı yok.
- Test altyapısı yok (birim/e2e). 2D UI ve RLS testleri elle (SQL: `README_MIGRATIONS.md`).
- `database.ts` tipleri elle yazılı; şema değişince kayma riski.
- Oluşturma/düzenleme sırasında uygulama kapanırsa yüklenmiş ama satıra bağlanmamış storage dosyaları kalabilir; temizleyen iş yok.
- İlanlarım sayfalamasız (200 üstü ilan görünmez).
- Düzenlemede fiyat tam sayıya yuvarlanır (`price` DB'de `numeric(12,2)`, form yalnız tam sayı alır; uygulamadan açılan ilanlar zaten tam sayı).

## 10. Riskler ve tutarsızlıklar

Açık:
1. **Telefon sızıntısı riski.** `profiles` için `grant select` tüm kolonlara açık ve policy `using (true)`: Aşama 4'te `phone`/`phone_verified` dolunca her giriş yapmış kullanıcı herkesin telefonunu okuyabilir. Aşama 4'te ele alınacak (kolon bazlı select ya da view).
2. `contact_phone` detayda her giriş yapmış kullanıcıya görünür (bilinçli; ilan sahibi paylaşmayı seçer). Kazıma/oran sınırı yok.
3. Storage: dosyalar public. Kullanıcı başına yükleme kotası yok.
4. `uuidv4()` `Math.random` kullanır (yol tahmini tehdit değil; klasör uid'e bağlı).
5. Oturum token'ları `AsyncStorage`'ta (şifresiz); `expo-secure-store` kullanılmıyor.
6. `createListing` hata temizliğinde `listings.delete` sonucu kontrol edilmez.
7. Profil ekranında il/ilçe serbest metin; ilan formunda il listeden seçilir. Eşleşmezse form ön-doldurması (`findCity`) boş kalır.
8. Offset sayfalama: kaydırma sırasında yeni ilan gelirse kayma olur (dedupe çiftleri engeller, atlamayı değil).
9. `useProfile` her ekranda ayrı fetch eder; profilden yapılan il/ilçe değişikliği açık ilan formundaki bir kerelik ön-doldurmaya yansımaz.
10. App Store için hesap silme (5.1.1(v)) ve kullanıcı içeriği için şikayet/engelle zorunlu; ikisi Aşama 4'te, yani yayın öncesi engel.
11. Env adı `..._ANON_KEY` ama değer publishable key (bilinçli, değiştirilmedi).
12. **Arama performansı.** `ilike '%…%'` baştaki `%` yüzünden indeks kullanamaz; `status, created_at` indeksiyle daralmış kümede sıralı tarama yapar. Şimdilik ilan sayısı küçük, bu yüzden migration yazılmadı. İlan sayısı büyüyünce `pg_trgm` GIN indeksi (`title gin_trgm_ops`) gerekecek (yeni migration).
13. `*` karakterinin PostgREST'te joker sayılması bilgiye dayanıyor, denenmedi; savunma olarak aramadan siliniyor (başlıkta `*` aranamaz).
14. Filtre sheet'inde il seçici, iOS kısıtı yüzünden `Modal` içinde iç içe `Modal` olarak açılıyor; cihazda denenmedi.

2D'de kapatılanlar (0004 uygulanıp test edilene kadar "doğrulanmadı"):
- `removed → active` kullanıcıya kapandı; `pending`/`rejected` ilan içeriği artık düzenlenemez.
- Silinen ilanın storage dosyaları artık siliniyor (tam + thumb).
- Feed `select('*')` ve listede `contact_phone` kaldırıldı; ilan fotoğrafı zorunlu; `silentRefresh` silinen/satılanı çıkarır.
- `isSupabaseConfigured` (ölü kod) kaldırıldı; `lint` betiği kaldırıldı (eslint kurulu değildi); `SETUP.md`, `README.md`, `README_MIGRATIONS.md` güncellendi.
