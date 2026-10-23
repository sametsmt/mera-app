# MERA — Proje Durumu

Son güncelleme: 2026-10-05 (dal `stage-4a`). `tsc --noEmit` temiz (4A-1 kod değişikliklerinden sonra çalıştırıldı).

Doğrulama dili: **"Samet elle denedi (sözlü bildirim)"** = Samet iOS simülatöründe (iPhone 18 Pro, iOS 27.0) elle denedi ve çalıştığını söyledi; ekran görüntüsü, test kaydı ya da kod kanıtı yok, otomatik test yok. **"SQL testi geçti"** = `README_MIGRATIONS.md`'deki testler Supabase'de çalıştırıldı ve geçti (Samet bildirdi). **"Doğrulanmadı"** = koddan çıkarıldı ama denenmedi.

MERA: Türkiye'de büyükbaş / küçükbaş / kanatlı hayvan alım-satım mobil uygulaması (sahibinden tarzı, uygulama içi ödeme yok). Expo SDK 54 + Expo Router + TypeScript (strict) + Supabase. Tüm kullanıcı metinleri Türkçe.

## 1. Aşama durumu

| Aşama | Durum | Not |
|---|---|---|
| 1 İskelet (giriş, sekmeler, profil) | Tamam | Google + Apple giriş, profil düzenleme |
| 2A DB (ilan şeması, RLS, storage) | Tamam | `0002_listings.sql` |
| 2B İlan formu | Tamam | `ListingForm` (2D'de ortak bileşene çıkarıldı) |
| 2C Feed + detay | Tamam | `app/(tabs)/index.tsx`, `app/listing/[id].tsx` |
| 2C.1 Thumbnail | Tamam | `0003_listing_thumbs.sql` |
| 2D İlanlarım / düzenle / sil / yenile / satıldı | Tamam (kısmen sözlü doğrulama) | `0004` Supabase'de uygulandı; SQL testleri 1–7b geçti, `listings_guard` tetikleyicisi açık, test verisi kalmadı. Ekranlar: Samet elle denedi, çalıştı (sözlü bildirim). Storage dosya silme: bir ilan silindikten sonra tam kopya ve `thumbs/` dosyalarının kalmadığı elle doğrulandı (sözlü bildirim, kayıt yok). **Doğrulanmadı:** B kullanıcısının oturumuyla A'nın Storage dosyasını silme denemesi (ikinci hesap gerekiyor) |
| 3A Feed'de arama ve filtre | Tamam (sözlü doğrulama) | Başlık araması, il, fiyat aralığı; migration yok. Samet simülatörde elle denedi, çalıştı (sözlü bildirim). Kod düzeyinde ayrıca denenmeyenler: PostgREST'te `*` davranışı (Riskler 13), büyük veride arama performansı (Riskler 12) |
| 3B Favori | Kod yazıldı; 0005 Supabase'de uygulandı (kullanıcı bildirdi); testler ve UI doğrulanmadı | `0005_favorites.sql` (yeni tablo `favorites`), kalp düğmesi (kart + detay), Favorilerim ekranı. Hiçbir parçası doğrulanmış sayılmaz; yalnızca `tsc` çalıştırıldı |
| 4A-1 Şikayet ve kullanıcı engelleme | 0006 Supabase'de uygulandı ve doğrulandı (Samet bildirdi); arayüzün denendiği bildirilmedi | `0006_reports_blocks.sql`: `reports`, `blocks`, `listings` üzerinde restrictive select politikası. Detayda "Şikayet et" / "Satıcıyı engelle", Profil > Engellediklerim. Arayüz ekranları (şikayet sayfası, engelle, Engellediklerim) için doğrulama bildirilmedi |
| 4A-2 Hesap silme | 0007 Supabase'de uygulandı ve doğrulandı; hesap silme akışı simülatörde elle denendi (Samet bildirdi) | `0007_delete_account.sql`: `delete_my_account()`; `src/lib/account.ts`; Profil > Hesabı sil, `app/delete-account.tsx`. Apple token iptali eksik (mağaza öncesi) |
| 4A-3 Kullanım Koşulları, Gizlilik Politikası, iletişim | Kod yazıldı; **UI denenmedi** | `app/legal/terms.tsx`, `app/legal/privacy.tsx`, yapılandırma `src/constants/legal.ts` (**yer tutucular dolu değil**), metinler `src/constants/legalTexts.ts`. Giriş ekranından ve Profil > Yasal ve destek'ten açılır. Hukuki inceleme yapılmadı. Bkz. "Mağaza gönderim kontrol listesi" |
| UI Giriş akışı (dal `stage-ui-giris`) | Kod yazıldı; **UI denenmedi** | Üç tanıtım slaydı (yalnızca ilk açılışta) + yenilenen hoş geldin/giriş ekranı. Yalnızca görünüm; giriş mantığı değişmedi. Referans: `docs/design/giris-akisi.png` (5 ekranlı Stitch çıktısı). Fotoğraflar ve nihai logo geçici (açık maddeler aşağıda) |
| UI Tema ve alt çubuk (dal `stage-ui-ortak`) | Kod yazıldı; **UI denenmedi** | Özel alt çubuk (Ana Sayfa, ortada büyük yeşil "+" İlan Ver, Profil), İlan Ver'de çubuk gizli + geri oku, Mesajlar sekmesi gizli (`href: null`), tema'ya tasarım değerleri eklendi. Yalnızca görünüm; veri ve sorgu dosyaları değişmedi |
| UI Ana Sayfa yeniden tasarım (dal `stage-ui-anasayfa`) | Kod yazıldı; **UI denenmedi** | Üst satır (logo + favori kalbi), karşılama, çipler tek satır yatay, "İlanlar" başlığı, kompakt kart. Yalnızca görünüm. **Tek bilinçli sorgu istisnası:** `LIST_SELECT`'e `age_months` ve `weight_kg` eklendi (aşağıda) |
| UI İlan Detayı yeniden tasarım (dal `stage-ui-detay`) | Kod yazıldı; **UI denenmedi** | Alıcı ve sahip görünümü referansa göre; yalnızca görünüm, işlev ve koşullar aynı |
| UI Profil grubu yeniden tasarım (dal `stage-ui-profil`) | Kod yazıldı; **UI denenmedi** | Profil, İlanlarım, Favorilerim (boş durum), Engellediklerim, Hesabı sil. Yalnızca görünüm; veri, sorgu ve işlev aynı. Üç ayrı commit |
| UI İlan Ver yeniden tasarım (dal `stage-ui-ilanver`) | Kod yazıldı; **UI denenmedi** | İlan Ver ve İlan Düzenle'nin ortak formu (`ListingForm`) görünümü. Yalnızca görünüm; form mantığı, doğrulama, fotoğraf işleme/yükleme ve sorgu aynı. Üç ayrı commit |
| 5 Konum altyapısı ve "Sana en yakın ilanlar" (dal `stage-5-konum`) | Kod yazıldı; **UI denenmedi** | İl → ilçe seçici (statik veri), profil konumu, ilk girişte zorunlu konum ekranı, Ana Sayfa yakın ilanlar bölümü. Migration yok |
| UI Foto görüntüleyici: oklar ve yakınlaştırma (dal `stage-5-foto`) | Oklar ve galeri eşlemesi simülatörde denendi (Samet bildirdi); **yakınlaştırma kod yazıldı, denenmedi** | Tam ekran görüntüleyici (`PhotoViewerModal`): sol/sağ ok, "n/N" sayacı, galeriyle indeks eşlemesi, iki parmak ve çift dokunmayla yakınlaştırma |
| 4 (kalan) Mesajlaşma, SMS doğrulama | Yok | Mesajlar sekmesi yalnızca boş durum (EmptyState), "Mesaj Gönder" butonu pasif |
| 5 Admin paneli, AI ön moderasyon | Yok | `pending`/`rejected` status DB'de hazır, kullanan kod yok |

Migration'lar 0001–0004 uzak Supabase'de uygulanmıştır; 0005 uygulandı (kullanıcı bildirdi; testleri ve UI doğrulanmadı); 0006 uygulandı ve doğrulandı (Samet bildirdi); 0007 uygulandı ve doğrulandı (Samet bildirdi) (0004: Samet uygulandığını ve testlerin geçtiğini bildirdi). 3A yeni migration gerektirmez.

**Hiç doğrulanmamış alanlar:** (a) B kullanıcısının oturumuyla A'nın Storage dosyasını silme denemesi, (b) Apple ile giriş, (c) Android'de herhangi bir şey.

## 2. Kararlar (kodda görünmeyebilir)

- SDK 54'te kalınır. Başlangıçtaki neden: Xcode 16.2 SDK 55+'ı derleyemiyordu. Güncel neden: iOS 27 SDK'sıyla (Xcode 27) yerel derleme için SDK 58 gerekir (SDK 58 UIKit scene yaşam döngüsüne geçer). Expo'ya göre SDK 58 beta'sı 15 Eylül 2026'da başladı ve 3–4 hafta sürecek (React Native 0.88 RC); 3 Ekim 2026 itibarıyla kararlı sürümün çıktığı **doğrulanmadı**. SDK 58'e geçiş ayrı karar ister (bkz. [Expo SDK 58 beta](https://expo.dev/changelog/sdk-58-beta)).
- Migration'ları Claude yazar, Samet Supabase SQL Editor'de elle çalıştırır. `db push` yok.
- Supabase'de "Automatically expose new tables" kapalı: her yeni tablo/kolon/fonksiyon için grant açıkça yazılır. Automatic RLS açık.
- Publishable key kullanılır, secret key asla. (Env değişkeni adı hâlâ `EXPO_PUBLIC_SUPABASE_ANON_KEY`.)
- Native paket/plugin değişikliği Xcode'dan yeniden build ister; JS değişikliği Fast Refresh ile yeter.
- Expo Go kullanılamaz (native modül var); dev client kullanılır.

## 2.1 Derleme ve geliştirme ortamı

**Güncel yol (iOS simülatör, EAS bulut):**
- Build: `eas build --profile development-simulator --platform ios`. `eas.json`'daki profil `development`'ı genişletir (`ios.simulator: true`) ve görüntüyü `macos-sequoia-15.6-xcode-26.0` olarak sabitler (Xcode 26.0, Expo'nun SDK 54 eşlemesi; [Expo build altyapısı](https://docs.expo.dev/build-reference/infrastructure/)). `latest` ileride Xcode 27'ye kayabileceği için sabitlendi.
- Kurulum: `eas build:run --platform ios --latest` build'i simülatöre kurar.
- Geliştirme sunucusu: `npx expo start --dev-client`; dev client'ta `http://localhost:8081` girilir.
- Env değişkenleri EAS "development" ortamında tutulur: `eas env:push development --path .env` (Samet bildirdi; komut bu belgede ayrıca denenmedi). Yeni env değişkeni ya da native paket/plugin değişikliği yeni EAS build ister; JS değişikliği Fast Refresh ile yeter.
- **Uygulama ikonu ve açılış görseli:** yeşil (`#2E7D32`) zemin, beyaz "MERA" (uygulamadaki sistem fontu, heavy, geniş harf aralığı). `swift scripts/generate-icons.swift` (macOS, yeni paket yok) `assets/images/` altında `icon.png` (1024×1024, **alfasız**, yazı ~%70), `android-icon-foreground.png` (şeffaf, yazı ~%55, Android güvenli bölgesi içinde), `android-icon-background.png` (1024×1024, alfasız, düz yeşil), `android-icon-monochrome.png`, `splash-icon.png` (1024 genişlik, şeffaf) üretir. `app.json`: splash `backgroundColor` `#2E7D32`, `imageWidth` 200, `adaptiveIcon.backgroundColor` `#2E7D32`. İkon ve splash native yapılandırmadır: yeni EAS build gerekir. Uygulama içi `BrandLogo` da aynı çizgiye getirildi (aşağıya bakın). Cihazda denenmedi.
- `app.json`'daki `ITSAppUsesNonExemptEncryption: false` satırını EAS ekledi (standart şifreleme yanıtı), commit `1b706c6`.

**Çalışmayan yol: yerel Xcode 27 derlemesi.**
- SDK 54 AppDelegate'i UIScene yaşam döngüsünü desteklemiyor. Xcode 27 SDK'sıyla derlenen uygulama açılışta `UIScene life cycle is required for apps built with this SDK` ile çöker. iOS 26 SDK'sı (Xcode 26.x) gerekir, bu yüzden build EAS'ta Xcode 26.0 görüntüsüyle alınır.
- Xcode 27'de Simulator.app yok (Device Hub var). Bu yüzden `npx expo run:ios` ve Metro'daki `i` tuşu simülatörü bulamaz ("Can't determine id of Simulator app").
- *Yalnızca bilgi (artık kullanılmıyor):* yerel Xcode 27 derlemesindeki Pod deployment target hataları (Pod'lar 9.0–13.4 hedefli, Xcode 27 aralığı 15.0–27.0.x) için `ios/Podfile`'ın `post_install` bloğuna 15.0 altındaki hedefleri 15.0'a çıkaran bir yama eklenmişti; derleme geçiyordu. `ios/` klasörü `.gitignore`'da ve `expo prebuild --clean` ile kaybolur.

## 3. Genel yapı

Git kökü `mera-app/`. Yol alias'ı: `@/*` → `src/*`.

```
app/                      Expo Router rotaları
  _layout.tsx             AuthProvider + Stack.Protected (oturum varsa (tabs) + stack ekranları, yoksa (auth))
  (auth)/login.tsx        Google / Apple giriş
  (tabs)/index.tsx        Feed (kategori chip + sonsuz kaydırma)
  (tabs)/post.tsx         İlan ver (ListingForm)
  (tabs)/messages.tsx     boş durum (EmptyState); çubukta görünür
  (tabs)/my-listings.tsx  İlanlarım (eskiden kök Stack ekranıydı); çubukta görünür
  (tabs)/profile.tsx      Profil düzenle, Favorilerim, Engellediklerim ve İlanlarım bağlantıları, çıkış, Hesabı sil (tehlike alanı)
  listing/[id].tsx        İlan detayı (sahibine durum + işlem butonları)
  listing/edit/[id].tsx   İlan düzenle (ListingForm)
  my-listings.tsx         İlanlarım
  location-setup.tsx      İlk giriş konum ekranı (il ve ilçe seçilmeden geçilemez)
  favorites.tsx           Favorilerim
  blocked-users.tsx       Engellediklerim
  delete-account.tsx      Hesabı sil
  (auth)/login.tsx        Giriş kapısı: tanıtım (ilk açılış) ya da hoş geldin
  legal/terms.tsx         Kullanım Koşulları (oturum açıkken ve kapalıyken erişilir)
  legal/privacy.tsx       Gizlilik Politikası (aynı)
src/
  providers/              AuthProvider (session + loading), FavoritesProvider (favori ilan kimlikleri, iyimser toggle), OnboardingProvider, LocationProvider (profil konumu, geçerlilik, kaydet)
  hooks/                  useListingFeed, useProfile, useReferenceData
  lib/                    supabase, socialAuth(.native/.types), listings, nearby, favorites, moderation, account, support, listingForm, listingStatus, escapeLike, format, confirm
  components/             Button, Avatar, ComingSoon, AppleSignInButton(.native)
  components/listing/     ListingForm (ilan ver + düzenle ortak formu), OwnerActions, StatusBadge,
                          ListingCard (ownerView seçeneği, kalp), FavoriteButton, ModerationActions, ReportSheet, FeedFilterSheet, PhotoStrip (sıralama), PhotoGallery ve diğerleri
  constants/turkeyCities  81 il
  constants/turkeyDistricts  il → ilçe listesi (statik, 973 ilçe), districtsOf/findDistrict/isValidLocation
  constants/legal.ts      yasal yapılandırma (yer tutucular!); constants/legalTexts.ts: politika ve koşul metinleri
  components/listing/     ListingCardCompact (Ana Sayfa ve Favorilerim kartı), CategoryChips (tek satır yatay), listingMeta (yaş/kilo biçimi)
  components/location/    LocationPicker (il → ilçe), LocationGateError (konum okunamadı ekranı)
  components/profile/     MenuRow, MenuCard (Profil satırları)
  components/             EmptyState (boş durum: yuvarlak simge, başlık, metin)
  components/navigation/  MeraTabBar (özel alt çubuk), TabsBackButton (İlan Ver geri oku)
  theme/, types/database.ts (elle yazılmış tipler, generate edilmemiş; Functions: renew_listing)
supabase/migrations/      0001–0007 (+ README_MIGRATIONS.md: her migration + RLS test SQL'leri)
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
| `0005_favorites.sql` | `favorites(user_id, listing_id, created_at)`; bileşik birincil anahtar; `profiles` ve `listings` silinince cascade. RLS: kendi satırını okur/siler; ekleme yalnızca kendi adına ve yalnızca başkasının yayındaki (active, süresi dolmamış) ilanı için. **Uygulanmadı.** |
| `0006_reports_blocks.sql` | `blocks(blocker_id, blocked_id)` (bileşik anahtar, kendini engelleme `check`, cascade). `listings` üzerinde yeni **restrictive** select politikası `listings_hide_blocked_sellers`: engellenen satıcının ilanları engelleyene görünmez (mevcut politikalara dokunmaz). `reports(reporter_id, listing_id, seller_id, listing_title, reason, note, status, created_at)`: `unique(reporter_id, listing_id)`, sebep/not/durum `check`'leri, `reports_fill_snapshot()` (security definer) ilandan kopya doldurur. Kullanıcı reports'u okuyamaz, yalnız `service_role`. **Uygulandı ve doğrulandı (Samet bildirdi).** |
| `0007_delete_account.sql` | `delete_my_account()` (argümansız, `security definer`, `search_path = ''`): çağıranın `auth.users` satırını siler; cascade profili, ilanları, fotoğraf satırlarını, favorileri ve iki yönlü engelleri götürür; şikayetler `set null` ile kalır (kanıt kopyası durur). `execute` yalnız `authenticated`. **Uygulandı ve doğrulandı (Samet bildirdi).** |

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
| favorites (0005, uygulanmadı) | yalnız kendi satırların | `user_id = auth.uid()` ve ilan `active`, `expires_at > now()`, `seller_id <> auth.uid()`; kolonlar: `user_id`, `listing_id` | yok | yalnız kendi satırların |
| blocks (0006) | yalnız kendi satırların (`blocker_id = auth.uid()`) | `blocker_id = auth.uid()`; kolonlar: `blocker_id`, `blocked_id` | yok | yalnız kendi satırların |
| reports (0006) | **yok** (yalnız `service_role`) | `reporter_id = auth.uid()` ve görünür, başkasına ait ilan; kolonlar: `reporter_id`, `listing_id`, `reason`, `note` | yok (yalnız `service_role`) | yok (yalnız `service_role`) |
| storage.objects (`listing-images`) | yalnız kendi klasörü | yalnız kendi klasörü | policy yok | yalnız kendi klasörü |

`listings` üzerinde 0006 ile ek bir **restrictive** select politikası var (`listings_hide_blocked_sellers`): mevcut `listings_select_visible` ile VE'lenir. Kendi ilanların her zaman görünür.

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

### Favoriler (3B; 0005 uygulandı (kullanıcı bildirdi), RLS testleri ve UI doğrulanmadı)

- **Durum kaynağı:** `FavoritesProvider` (`src/providers/FavoritesProvider.tsx`), oturum açılınca tek sorgu ile (`fetchFavoriteIds`, en fazla **1000** kimlik, en yeni favori önce) favori ilan kimliklerinin `Set`'ini kurar. Oturum değişince sıfırlanıp yeniden yüklenir. Kart, detay ve Favorilerim aynı durumu paylaşır.
- **Bilinmeyen durum:** ilk yükleme bitene kadar kalp düğmesi pasif ve soluktur (boş görünüp sonra dolmaz). Yükleme hatasında düğme soluk kalır ve dokunuş yeniden yüklemeyi dener.
- **Toggle (`toggle`):** iyimser güncelleme; hata olursa geri alınır ve tek bir `Alert` gösterilir (açıkken yenisi açılmaz). Aynı ilanın isteği sürerken dokunuş yok sayılır. Unique ihlali (`23505`) başarı sayılır.
- **Kalp düğmesi (`FavoriteButton`):** kartta kapak görselinin sağ üstünde, detayda header'da paylaş düğmesinin yanında. Kendi ilanında ve İlanlarım'da görünmez. Favori sayısı hiçbir yerde gösterilmez.
- **Favorilerim (`app/favorites.tsx`):** Profil sekmesinden. `fetchFavorites`: `favorites` + `listings!inner(LIST_SELECT)`, `created_at desc`, **en fazla 100** (sayfalama yok; daha eski favoriler listelenmez ama silinmez, ekranın altında not görünür). `!inner` ve limit, yayında olmayan ilanları ayıkladıktan sonra uygulanır: görünmeyen favoriler 100'lük kotayı yemez.
- **Yayından düşen ilan:** listelenmez, favori satırı silinmez; ilan tekrar yayına girerse (yenilenir, `sold → active`) listede geri gelir. "Artık yayında değil" kartı gösterilemez: başkasının yayında olmayan ilanı RLS yüzünden gelmez. `listings!inner` ve istemcideki `isLive` süzmesi aynı kuralı uygular (`status = active` ve `expires_at > now`), `isLive` yalnızca savunma ve saat farkı içindir; kendi ilanı favorilenemediği için iki sonuç aynı olmalıdır (**koddan çıkarıldı, denenmedi**).
- **Favorilerim'de kalbi kapatmak:** kart listeden hemen çıkmaz, kalp boşalır; kapalı kartlar ekrandan çıkarken ya da yenilemede (çekip yenile, ekrana dönüş) temizlenir.

### Şikayet ve engelleme (4A-1; 0006 uygulandı ve doğrulandı (Samet bildirdi), arayüz doğrulaması bildirilmedi)

- **Şikayet (`ReportSheet` + `ModerationActions`):** ilan detayında "Şikayet et" (alttan sayfa). 5 sebep (Yanıltıcı ilan, Sahte / dolandırıcılık, Uygunsuz içerik, Yasaklı ürün, Diğer), isteğe bağlı not (≤ 500; "Diğer" için ≥ 5 karakter zorunlu, arayüz `validateReport` ve DB `check`). Kendi ilanında görünmez. Yinelenen şikayet `23505` ile "Bu ilanı zaten şikayet ettiniz." olur. İstemci `reports`'a insert ederken `.select()` kullanmaz (SELECT yetkisi yok; `src/lib/moderation.ts`'te yorumlu). Kullanıcı kendi şikayetini okuyamaz, "şikayet edildi" durumu arayüzde önceden gösterilmez. Rapor ilan silinse de kalır (`seller_id`, `listing_title` kopyası).
- **Engelleme:** detayda "Satıcıyı engelle" (onay penceresi: engel sonrası ilanın şikayet edilemeyeceği uyarısı). Başarılı olunca ekran `router.back()` ile kapanır. Engel `blocks`'a yazılır; etkisi veritabanındadır: yeni restrictive select politikası engellenen satıcının ilanlarını engelleyen için feed, arama, Favorilerim, ilan detayı ve `listing_images`'ta gizler. İstemcide feed, `epoch`, `dedupe`, `silentRefresh`, sayfalama değişmedi.
- **Feed yenileme:** engel listesi değişince (`blockUser`/`unblockUser`) `src/lib/moderation.ts` bir sürüm sayacı artırır; ana sayfa (`useBlocksVersion`) bunu izleyip mevcut `retry` (baştan yükleme) yolunu çağırır. Favorilerim ekrana dönünce zaten yeniden çeker.
- **Engellediklerim (`app/blocked-users.tsx`):** Profil sekmesinden; en fazla 200; "Engeli kaldır" (onaylı). Gömme açık kısıt adıyla (`profiles!blocks_blocked_id_fkey`).
- **Tek yönlü:** engellenen kişi engelleyenin ilanlarını görmeye devam eder; engelini görmez. Mesajlaşma (4B) gelince karşılıklı kural eklenecek.
- **Favoriler:** engellenen satıcının favorilediğin ilanları gizlenir, satırlar silinmez; engel kalkınca geri gelir.
- **Sınırlama:** engelledikten sonra ilan görünmez olduğundan o satıcının ilanı şikayet edilemez.

### Hesap silme (4A-2; 0007 uygulandı ve doğrulandı, akış simülatörde elle denendi (Samet bildirdi))

- **Ekran:** Profil sekmesinin altında "Tehlikeli alan" > "Hesabı sil" → `app/delete-account.tsx`. Ne silineceği yazılı ("Hesabınız, ilanlarınız, fotoğraflarınız, favorileriniz ve engelleriniz kalıcı olarak silinir. Şikayet kayıtları güvenlik amacıyla saklanır."), kullanıcı **SİL** yazar ("SİL", "SIL", "sil" kabul; İ/ı/I/i aynı sayılır, `isDeleteConfirmed`), eşleşene kadar buton pasif. İşlem sürerken adım yazısı gösterilir, buton yükleniyor, çift gönderim engelli, `usePreventRemove` ile ekrandan çıkış engelli (hata olursa kilit kalkar).
- **Akış (`src/lib/account.ts`, `deleteMyAccount`):** (a) `active`/`sold` ilanları `removed` yap (hata olursa dur); (b) `{uid}/` ve `{uid}/thumbs/` altındaki tüm dosyaları önce topla (sayfalı `list`), sonra 100'erli sil (hata olursa dur; silinen sayı istenenden azsa `console.warn`); (c) `delete_my_account()` RPC; (d) `signOutAll()` ve yedek `signOut({ scope: 'local' })`. (a) ya da (b) hata verirse hesap silinmez ve yeniden denenebilir. Giriş ekranına dönüş `AuthProvider` oturum değişimiyle.
- **Veritabanı (0007):** `delete_my_account()` yalnızca `auth.users` satırını siler; cascade profili, ilanları, `listing_images` satırlarını, favorileri (iki yönde) ve engelleri (iki yönde) götürür; `reports` satırları `set null` ile kalır, `seller_id` ve `listing_title` kopyası durur. Argümansızdır: başkasının hesabını silmenin yolu yoktur.
- **Oturum değişince durum:** `FavoritesProvider` `userId` değişince sıfırlanıyor (kod okuması); engel için ayrı oturum durumu yok; `(tabs)` oturum kalkınca unmount olur. Çalıştırılarak doğrulanmadı.

### Yasal metinler ve iletişim (4A-3, kod yazıldı; UI denenmedi)

- **Yapılandırma (`src/constants/legal.ts`):** `SUPPORT_EMAIL`, `VERI_SORUMLUSU`, `VERI_SORUMLUSU_ADRES`, `VERI_SAKLAMA_ULKESI`, `POLICY_VERSION`, `POLICY_DATE`; hepsi şimdilik `TODO_DOLDUR`. Ekranlarda `[TODO_DOLDUR]` görünür; hiçbir alana tahmini değer yazılmadı. Geliştirme modunda (`__DEV__`) dosya yüklenince kalan yer tutucular `console.warn` ile listelenir (başlangıçta değil, dosyayı içe aktaran ilk ekranda).
- **Ekranlar:** `app/legal/terms.tsx`, `app/legal/privacy.tsx` (ortak `LegalDocument`: kaydırılabilir düz metin, sürüm/tarih satırı). `_layout.tsx`'te iki `Stack.Protected` grubunun **dışında** kayıtlı: oturum açıkken de kapalıyken de açılır; oturumsuz kullanıcı geri gidince giriş ekranına döner. Giriş ekranındaki "Kullanım Koşulları" ve "Gizlilik Politikası" artık dokunulabilir bağlantılardır. Profil sekmesinde "Yasal ve destek": Gizlilik Politikası, Kullanım Koşulları, Bize ulaşın.
- **Bize ulaşın (`src/lib/support.ts`):** `SUPPORT_EMAIL` yer tutucuyken "İletişim adresi henüz tanımlı değil." uyarısı; doluysa doğrudan `mailto:` açılır (`canOpenURL` kullanılmaz: iOS'ta native izin ister), açılamazsa adresi gösteren uyarı.
- **Metin içeriği koddan ve şemadan çıkarıldı** (veri türleri, görünürlük, cihaz depolaması, hizmet sağlayıcılar, saklama/silme). Doğrulanamayan olgular metne yazılmadı (bkz. kontrol listesi). Metin yeni veri türü, hizmet sağlayıcı ya da SDK eklendiğinde güncellenmelidir.

### Giriş akışı (UI, kod yazıldı; UI denenmedi)

- **Yapı:** `app/(auth)/login.tsx` tek rota ve giriş kapısıdır: tanıtım bayrağı yoksa `OnboardingPager`, varsa `WelcomeScreen` gösterir. Ayrı rota, `Redirect` ya da ikinci `Stack.Protected` yok. `(auth)` grubu zaten yalnızca oturumsuz kullanıcıya açık; oturumu olan kullanıcı tanıtımı ve hoş geldin ekranını hiç görmez. Çıkış yapınca doğrudan hoş geldin ekranı gelir (bayrak kayıtlı).
- **Bayrak (`src/providers/OnboardingProvider.tsx`):** `AsyncStorage` anahtarı `mera.onboarding.seen.v1` (değer `1`). Tanıtım bitince ya da "Atla"ya basılınca yazılır. Okuma en fazla ~1,5 sn bekler; aşılırsa ya da okuma hata verirse "görüldü" kabul edilir; yazma hatası yok sayılır. `app/_layout.tsx`'te oturum yoksa splash bayrak okunana kadar (en fazla ~1,5 sn) açık kalır, oturum varsa beklenmez. `AuthProvider` sırası ve başlık seçenekleri değişmedi.
- **Slayt kaydırma (`OnboardingPager`):** yatay `ScrollView` + `pagingEnabled`, `scrollEventThrottle={16}`, genişlik değişince mevcut slayta yeniden hizalama; paket yok. Sabit kontroller: "Atla" (44 px, hitSlop, Türkçe etiket), 3 nokta, yuvarlak ok düğmesi. Slayt 1'de "01 / 03" sayacı (referansta yalnızca orada). Durum çubuğu: slayt 1 ve 2 koyu içerik, slayt 3 açık içerik, hoş geldin koyu içerik.
- **Slayt 3:** "Ara" ve "WhatsApp" yalnızca süstür: `Pressable`/`onPress` yok, dokunmaya ve erişilebilirliğe kapalı.
- **Hoş geldin (`WelcomeScreen`):** giriş mantığı (`run`, `busy`, `error`, Google düğmesi, yerel Apple düğmesi yalnızca iOS, `socialAuthSupported`) eski `login.tsx`'ten birebir taşındı. Yasal metin ve iki bağlantı korundu (çalıştıkları koddan çıkarım, denenmedi).
- **Uygulanmayanlar (referansta var):** e-posta ile devam et, "veya" ayırıcısı, "Hesabın yok mu? Kayıt ol", "Giriş yapmadan keşfet", konum ekranı, slayt 2'deki 4 adımlı sihirbaz görseli.
- **Geçici öğeler:** yalnızca slayt 2 hâlâ emoji/düz zeminde (`src/constants/onboardingImages.ts`); slayt 1, 3, Hoş geldin ve konum ekranı gerçek görsele geçti (aşağıda "Giriş görselleri"); logo yalnızca "MERA" yazısı (`BrandLogo`: kalın 800, büyük harf, geniş harf aralığı, uygulama ikonuyla tutarlı; sarı M karosu kaldırıldı, referanstaki yaprak simgesi eklenmedi; boyutlar `sm` 20 px/aralık 3 Ana Sayfa, `md` 40/7 Hoş geldin, `lg` 48/8 tanıtım slayt 1; zemin açıksa `#2E7D32`, koyuysa beyaz); başlık vurgu renkleri (`limeOnDark #C5E063`, `headlineOnLight #1B5E20`) referanstan gözle **tahmin**, `src/theme/index.ts`'te tek yerde.

### Tema ve alt çubuk (UI, kod yazıldı; UI denenmedi)

- **Alt çubuk (`src/components/navigation/MeraTabBar.tsx`, `app/(tabs)/_layout.tsx`'te `tabBar` ile):** üç öğe, Ana Sayfa (ev), ortada büyük yuvarlak yeşil "+" (etiketi "İlan Ver", çubuğun üst kenarından yukarı taşar), Profil (kişi). Etkin öğe yeşil dolu simge ve kalın etiket, diğerleri soluk anahat. Çubuk yalnızca `index`, `post`, `profile` rotalarını açık listeyle çizer (`href: null` seçeneklerden çıkarıldığı için `href` okunamaz).
- **Taşan düğme ve dokunma:** özel `tabBar`'ın dış kabı çubuk yüksekliği + taşma payı (28 px) kadardır; satır ve orta hücre bu payı da kapsar, böylece taşan düğmenin etrafı dokunulabilir ve dokunma alanı kabın dışına çıkmaz (yalnız `tabBarButton` ile taşırma Android'de dokunmayı kaybettirirdi). Dış kap sahne zeminiyle aynı renktedir (`colors.background`). Erişilebilirlik: orta düğme `button` rolü, etiket "İlan Ver"; diğerleri `tab` rolü ve `selected` durumu.
- **Gizlenme:** İlan Ver odaktayken ve klavye açıkken çubuk `null` döner (varsayılan `tabBarHideOnKeyboard` yalnızca varsayılan çubukta çalışır; `Keyboard` olaylarıyla yeniden yazıldı). Alt güvenli alan `insets.bottom` ile.
- **İlan Ver:** sekme olarak kalır (dosya taşınmadı, form içeriği ve mantığı değişmedi); başlıkta ortalı "İlan Ver" ve sol üstte geri oku (`headerLeft`, yalnızca bu sekmenin seçeneği; Stack başlıklarına dokunulmadı). Tabs `backBehavior="history"`: geri oku ve **Android donanım geri tuşu** bir önceki sekmeye döner, geçmişte tek sekme varsa uygulama kapanır (koddan çıkarım, **Android'de denenmedi**). Form durumu sekme arka planda yaşadığı için sekmeler arası korunur.
- **Mesajlar:** `messages.tsx` silinmedi, `href: null` ile gizli; `/messages` doğrudan bağlantıyla açılabilir, uygulamada ona giden çağrı yok.
- **Tema:** `src/theme/index.ts`'e yalnızca yeni anahtarlar: `colors.ink #1F2937`, `colors.inkMuted #6B7280`, `colors.line #E5E7EB`, `colors.card #FFFFFF`, `typeScale { caption 13, body 16, title 18, heading 24 }`. Mevcut anahtarlar ve değerler değişmedi. Eşleşme: `ink≈text`, `inkMuted≈textMuted`, `line≈border`, `typeScale.title/heading` mevcut `fontSize.lg/xl`'in tasarım karşılığı (değerler farklı olduğu için yerinde değiştirilmedi). Diğer ekranların bu anahtarlara geçişi sonraki aşamalar.
- **Alt boşluk (koddan çıkarım, denenmedi):** çubuk artık sahnenin altında normal akışta bir dış kap (taşma payı dahil). Ana Sayfa ve Profil içerikleri çubuğun arkasına girmez; kendi alt dolguları (32 ve 64) önceki varsayılan çubuğa göre kalan boşluğu ~28 px artırır, sorun değil. İlan Ver'de çubuk yokken sahne ekranın alt kenarına uzanır; formun alt dolgusu (64) alt güvenli alandan (en çok ~34) büyük, içerik örtülmez.

### Ana Sayfa yeniden tasarım (UI, kod yazıldı; UI denenmedi)

- **Yapı (`app/(tabs)/index.tsx`):** sabit başlık (liste dışı, `ListHeaderComponent` değil): üst satır (yalnızca yeşil "MERA" yazısı: `BrandLogo` `size="sm"`, sarı M karosu yok; sağda favori kalbi, dokununca Favorilerim; "Hoş geldin 👋" ve alt yazısı kaldırıldı), arama kutusu + filtre düğmesi (mantık, rozet ve "İlan başlığında ara" placeholder'ı aynen), `CategoryChips`. Arama kutusu liste dışında kaldığı için liste iskelete, boş ya da hata durumuna geçse bile klavye ve odak korunur. "İlanlar" ve altında soluk satır (aktif il ya da "Tüm iller") `FlatList`'in `ListHeaderComponent`'inde (içinde `TextInput` yok). Başlığın alt çizgisi kaldırıldı, başlık sabit yükseklik değil içeriğe göre uzar.
- **Çipler (`CategoryChips`):** tek satır yatay `ScrollView`, ekran kenarına kadar kayar; seçili dolu yeşil, diğerleri beyaz çerçeveli. `ChipGroup` (iki satıra taşıyan, formda da kullanılan) değişmedi.
- **Kompakt kart (`ListingCardCompact`, yeni):** Ana Sayfa ve Favorilerim kullanır. Solda 96 px kare thumb (`thumb_path ?? path`), sağ üstte kalp (`FavoriteButton`, kendi ilanında gizli), tek satır başlık, soluk satır "ırk (yoksa hayvan sınıfı) · yaş · kilo" (olmayan parçalar gösterilmez), yeşil kalın fiyat ve sağında göreli zaman (aynı satır; uzun fiyat kısalır, zaman kesilmez), "Pazarlık payı var" çipi kendi satırında, konum "İl / İlçe" (detayla tutarlı, eğik çizgi korundu) kendi satırında tam genişlikte. Kalbe yalnızca başlık satırında yer ayrılır; kalp simgesi ve zaman metni kart kenarından aynı iç boşlukta (12 px) biter, kalbin dokunma alanı kartın içinde 44 × 44 px. Beyaz, 16 px yarıçap, ince kenarlık + çok hafif gölge.
- **`ListingCard` değişmedi** (`git diff` boş): İlanlarım (`ownerView`) görünümü birebir aynı. Non-owner dalı artık kullanılmıyor (ölü kod, sonra temizlenebilir).
- **`getItemLayout` Ana Sayfa'dan kaldırıldı:** kart yüksekliği içeriğe göre değişir (çipli kart ~22 px uzun); `FlatList` ölçümü kendisi yapar. Çok hızlı kaydırmada beyaz yanıp sönme riski, denenmedi. `useListingFeed`, `epoch`, `dedupe`, `silentRefresh`, sayfalama değişmedi. `ListingSkeleton`'a isteğe bağlı `compact` prop'u (Ana Sayfa ve Favorilerim; varsayılan eski görünüm).
- **Yaş ve kilo: bilinçli tek sorgu istisnası.** `src/lib/listings.ts`'te yalnızca `LIST_SELECT` dizesine `age_months, weight_kg` ve `ListColumns` tipine ikisi eklendi. `LIST_SELECT` üç sorguyu besler: `fetchListings` (Ana Sayfa), `fetchMyListings` (İlanlarım) ve `FAVORITES_SELECT` (Favorilerim, `listings!inner(${LIST_SELECT})` şablonu). Kolonlar `DETAIL_SELECT`'te zaten okunuyordu; `listings` için tablo düzeyinde `select` grant'i var, RLS satır düzeyinde, kolon grant'i ve migration gerekmedi. `tsc` temiz. İlanlarım ve Favorilerim kullanılmayan alanları görmezden gelir (görünüm değişmez); sorgu dizeleri geçerli (çalıştırılarak doğrulanmadı).
- **Yaş biçimi (`listingMeta.compactAge`):** 12 aydan küçük "N ay"; 12 ay ve üzeri "N yaş", yalnızca 3 yaşından küçükse artan ay eklenir ("1 yaş 6 ay"). Uç değerler Node'da çalıştırıldı (0 → "0 ay", 1 → "1 ay", 11 → "11 ay", 12 → "1 yaş", 18 → "1 yaş 6 ay", 30 → "2 yaş 6 ay", 36 → "3 yaş", 60 → "5 yaş", null/undefined → gösterilmez). Kilo "450 kg" / "450,5 kg".
- **Uygulanmayanlar (tasarımda var, uygulamada veri ya da özellik yok):** bildirim çanı, Keşfet/Mesajlar sekmeleri, kampanya bandı, "Vitrin", her türlü rozet ("Güvenilir Satıcı" vb.), "Aşılı & Küpeli", süt verimi, "Toplu Satış", "Sırala", "Konya ve çevresi (50 km)", "N fotoğraf", "Daha Fazla İlan Yükle".
- **Zemin rengi:** Ana Sayfa `colors.background` (beyaz) kalır; çubuğun dış kabı da aynı renkte. Tasarımın sıcak kırık beyazı (`warmWhite`) ekranlar toplu geçince birlikte uygulanmalı.

### İlan Detayı yeniden tasarım (UI, kod yazıldı; UI denenmedi)

- **Düzen (`app/listing/[id].tsx`):** inset yuvarlak köşeli galeri (`PhotoGallery`, sayaç çipi aynı, yan ok yok); sahipte fotoğrafın altında durum satırı (`OwnerStatusInfo`: dolu yeşil "Yayında" çipi + soluk kalan süre + duruma göre not); fiyat (yeşil, büyük, gerekirse kısalır) ve sağa yaslı "Pazarlık payı var" çipi, altında başlık; beyaz bilgi kartı (`InfoRows`, iki sütun, değer biçimleri aynen: yaş "N yıl", konum "İl / İlçe", tarih); "Açıklama".
- **Alıcı:** tek beyaz satıcı kartı (başlık, `SellerCard`, `ContactActions`): "Ara" ve "WhatsApp" yan yana dolu yeşil (yalnızca telefon paylaşıldıysa; yoksa "Satıcı telefon paylaşmadı"), gri pasif "Mesaj Gönder" ve "Yakında". Kartın dışında "Şikayet et" (yeşil kenarlık) ve "Satıcıyı engelle" (kırmızı) yan yana (`ModerationActions`).
- **Sahip:** satıcı kartı, iletişim ve şikayet gösterilmez (referans). Düğmeler: Düzenle (dolu yeşil), Satıldı olarak işaretle, Yenile, (satıldıda) Yayına geri al, Sil. **Görünürlük ve pasiflik koşulları değişmedi:** `isActive` (Düzenle, Satıldı), `canRenew` (Yenile; aksi halde gizli), `status === 'sold'` (geri al), Sil her zaman, `disabled={busy}`. Eklenen: Yenile gizliyken (active ve kalan süre 7 günden fazla) soluk "Süresi dolmadan 7 gün kala yenilenebilir" satırı; düğme görünürken yok. "İlanı Sil" etiketi "Sil" oldu, simgeler kaldırıldı.
- **Bileşenler:** `Button`'a `outlinePrimary` ve `muted` varyantları eklendi (mevcutlar aynı); `StatusBadge`'e isteğe bağlı `solid` (İlanlarım kartı etkilenmez); `SellerCard` artık çıplak (kart kabı üst bileşende).
- **Silme penceresi:** native `Alert` (`confirmAction`, metin ve çağrı aynen) kaldı; referanstaki özel pencere (kırmızı dolu "Sil") açık madde.
- **Zemin:** ekran `colors.background` (beyaz) kalır, kartlar ince kenarlık ve gölgeyle ayrılır; referanstaki sıcak kırık beyaz başlık seçenekleri değişmediği için uygulanmadı.
- **Uygulanmayanlar:** doğrulama rozeti, puan ve yorum, satıcının diğer ilanları, harita, fotoğraf yan okları, sahipte iletişim ve şikayet.

### Profil grubu yeniden tasarım (UI, kod yazıldı; UI denenmedi)

- **Profil (`app/(tabs)/profile.tsx`):** avatar (kalem yok), ad, hesap türü çipi; "Ad Soyad", "İl", "İlçe" etiket solda kutu sağda (il ve ilçe **düz metin kutusu kaldı**, yalnızca süs konum simgesi; seçici ya da ok yok); dolu yeşil "Kaydet"; beyaz kartta ok simgeli satırlar (İlanlarım, Favorilerim, Engellediklerim; `MenuRow`/`MenuCard`); "Yasal ve destek" kartı (Gizlilik Politikası, Kullanım Koşulları, Bize ulaşın); yeşil kenarlıklı "Çıkış Yap"; "Tehlikeli alan" ve kırmızı kenarlıklı "Hesabı sil" satırı. `useEffect`, `dirty`, `save`, `logout`, `update`, yönlendirmeler ve `openSupportMail` değişmedi (diff'te yok; yalnızca JSX ve stil). Çipin altındaki "İlçe, İl" satırı ve "Tehlikeli alan" açıklaması kaldırıldı.
- **İlanlarım (`app/my-listings.tsx`):** `ListingCardCompact`'ın yeni `ownerView` prop'u (varsayılan `false`; ayrı `OwnerRow`): solda thumb, tek satır başlık, yeşil fiyat, "İl / İlçe", dolu yeşil durum çipi (`displayStatus`) + kalan süre (`remainingText`, eski karttaki işlevler), sağda ok; karta dokununca detay açılır. Ana Sayfa ve Favorilerim yolu değişmedi (diff yalnızca ek, silinen yalnızca `Props` ve işlev imzası). Boş durum, hata durumu, limit (200, sayfalama yok) aynı. İskelet kompakt.
- **Favorilerim:** yalnızca boş durum (`EmptyState`, yuvarlak içinde kalp, "Henüz favori ilanın yok", "Beğendiğin ilanları kalp simgesine dokunarak buraya ekleyebilirsin."); "İlanlara Göz At" düğmesi kaldı (`outlinePrimary`).
- **Engellediklerim:** satırlar avatar + ad + sağda küçük yeşil kenarlıklı "Engeli kaldır" (şehir yok, veri çekilmiyor); boş durum `EmptyState` ("Engellediğin kimse yok", "Engellediğin kullanıcıların ilanlarını görmezsin."). Engel tek yönlü olduğundan referanstaki "sana ulaşmalarını önleyebilirsin" cümlesi kullanılmadı.
- **Hesabı sil:** açık kırmızı uyarı kartı (uyarı simgesi, "Hesabı sil", "Hesabın, ilanların, fotoğrafların, favorilerin ve engellerin kalıcı olarak silinir. Şikayet kayıtları güvenlik amacıyla saklanır." ve "Bu işlem geri alınamaz."), "Onaylamak için SİL yazın", kırmızı dolu `dangerFilled` "Hesabımı kalıcı olarak sil" (eşleşene kadar pasif), altında yeşil "Vazgeç" (`router.back()`, işlem sürerken pasif). `isDeleteConfirmed`, `usePreventRemove(busy, …)` ve `submit` değişmedi (diff'te yok).
- **Bileşenler:** `Button`'a `dangerFilled` varyantı; `EmptyState`, `MenuRow`, `MenuCard` yeni; tema'ya `colors.dangerSoft`.
- **Uygulanmayanlar:** profil fotoğrafı değiştirme/kalem simgesi, bu Stack ekranlarında alt çubuk, engellenen kişinin şehri, mesajlar, rozetler.

### İlan Ver yeniden tasarım (UI, kod yazıldı; UI denenmedi)

- **Ortak form:** `ListingForm` hem `app/(tabs)/post.tsx` (İlan Ver) hem `app/listing/edit/[id].tsx` (İlanı Düzenle) tarafından kullanılır; görünüm değişikliği ikisine de uygulanır. Düzenleme düğme etiketi "Değişiklikleri Kaydet" kaldı.
- **`variant="form"`:** `FormSection`, `TextField`, `SelectField` isteğe bağlı `variant="form"` prop'u aldı (koyu ve kalın etiket, beyaz ince çizgili 12 px kutu, açıklama sayacı kutunun içinde sağ altta). **Varsayılan görünüm değişmedi:** `FeedFilterSheet` ve `ReportSheet` aynı bileşenleri kullanır ve diff'lerinde değişiklik yok.
- **Seçimler:** kategori ve hayvan sınıfı çip (`ChipGroup`, seçili dolu yeşil, diğerleri beyaz çerçeveli), cinsiyet segment görünümü (eşit genişlik, seçili açık yeşil; seçenekler Erkek/Dişi/Karışık ve varsayılan `null` aynı). **Irk ve il çip değil**, mevcut `SelectField` + `PickerModal` olarak kaldı (açılır liste/yeni seçici yazılmadı). `ChipGroup`, `SwitchRow` ve `PhotoStrip` yalnızca `ListingForm`'da kullanıldığından doğrudan yeniden stillendi.
- **Fiyat ve anahtar:** fiyat kutusu ve "Pazarlık payı var" anahtarı yan yana (`SwitchRow compact`); satır `ScrollView` içeriğinin doğrudan çocuğu, `anchor('price')` aynı yerde. Telefon anahtarı ("Telefon numaramı ilanda göster") formda zaten vardı, aynı yapıda.
- **Fotoğraflar (`PhotoStrip`):** 4 sütunlu 8 yuvalı ızgara. Dolu kareler yuvarlak köşeli, ilk karede yeşil "Kapak", sağ üstte "x", kenar ortalarında sıra okları; boş yuvalar kesikli "+" (hepsi aynı `onAdd`'i çağırır, `addPhotos` içindeki izin, seçici, tekrar eleme ve limit uyarıları aynı). Kare boyutu `min(pencere, 560) − 48` genişliğine göre `56–120` px aralığında. İpucu: "En az 1, en fazla 8 fotoğraf. İlk fotoğraf kapak olarak gösterilir." Fotoğraf hatasında boş yuvalar kırmızı çerçeveli (metin `FormSection`'da, hata metni ve kural değişmedi). Not: 8 fotoğrafta boş yuva kalmadığı için ızgaradan "sınır" uyarısı tetiklenmez (önceden sürekli görünen "ekle" karesi tetikliyordu); limit `addPhotos` ve `selectionLimit` ile yine uygulanır.
- **Doğrulama:** `validate`, hata metinleri, ilk hataya kaydırma (`anchors`, `FIELD_ORDER`) ve kırmızı kenarlık/kırmızı yardımcı metin mevcut hâliyle çalışır; yalnızca görünüm.
- **Düğme:** "İlanı Yayınla" dolu yeşil, içeriğin sonunda (sticky değil), `loading`/`submitting` ve devre dışı mantığı aynı.
- **Uygulanmayanlar:** taslak kaydetme, fiyat önerisi, yapay zekâ, fotoğraf düzenleme/filtre, önizleme, harita/konum seçimi, ilçe listesi, açılır liste seçiciler.

### Konum altyapısı (il/ilçe) ve yakın ilanlar (kod yazıldı; UI denenmedi, migration yok)

- **Veri:** `src/constants/turkeyDistricts.ts`: il → ilçe, **statik dosya, dış API yok**. Kaynak: <https://github.com/mumeyyizbuyuk/turkiye-data> (`data/districts.json`, `data/provinces.json`), **MIT** lisansı (Copyright (c) 2026 Kaan Apak Altıntop), commit `a0a453c75134e4a690d6c453cc7e8b514aa1d2c1` (2026-07-08); üst kaynak <https://github.com/ubeydeozdmr/turkiye-api> (MIT), 2025 veri seti. Dosya başlığında kaynak ve lisans notu var (MIT lisansı telif notunun korunmasını ister). Üretim anında kodla doğrulandı: 81 il, her ilde en az bir ilçe, aynı ilde tekrar yok, **toplam 973 ilçe**, il adları `TURKEY_CITIES` ile `normalizeTr` karşılaştırmasıyla birebir eşleşti (eşleşmeyen yok), ilçesi olmayan il ve ilsiz ilçe yok. Örnek kontrol: İstanbul 39, Ankara 25, İzmir 30, Konya 31. Not: `Samsun / 19 Mayıs` rakamla başlar (geçerli ilçe adı). İdari değişiklikler gecikmeli yansıyabilir; güncellemek için veri seti yeniden çekilip dosya yeniden üretilmeli.
- **`LocationPicker`:** il (aranabilir) → ilçe (aranabilir; il seçilince listesi dolar, **il değişince ilçe sıfırlanır**, aynı il yeniden seçilirse ilçe korunur). `form` (İlan Ver, konum ekranı) ve `row` (Profil) görünümü. Kayıtlı ilçe (eski serbest metin dahil) olduğu gibi gösterilir ve kullanıcı değiştirmedikçe saklanır. Fragment döner, modallar sıfır boyutlu mutlak kapta (üst kapsayıcının `gap`'i ve `anchors` `onLayout.y` bozulmasın).
- **İlan Ver / Düzenle:** il `SelectField` + `PickerModal` ve ilçe serbest metin kutusu yerine `LocationPicker`. **Davranış değişikliği:** ilçe artık listeden seçilir; il değişince ilçe sıfırlanır (önceden sıfırlanmıyordu); profil ilçesi forma yalnızca seçilen ilin listesinde varsa yazılır. Doğrulama ve hata metinleri ("İl seçin.", "İlçe girin.") aynı.
- **Profil:** il/ilçe `LocationPicker` (row); `save`, `dirty`, `update({ full_name, city, district })` değişmedi.
- **`LocationProvider`:** oturumlu kullanıcının `profiles.city/district` değerini okur (en çok 8 sn, sonra hata). `hasLocation` = il listede ve ilçe o ilin listesinde; eski serbest metin değerler **geçersiz sayılır**. Oturum değişince yeni kullanıcı okunana kadar durum "loading" (konum ekranı yanıp sönmez).
- **İlk giriş konum ekranı (`app/location-setup.tsx`, kök `_layout.tsx`):** oturumlu ve geçerli konumu olmayan kullanıcı uygulama ekranları yerine bu ekrana düşer (yeni ve eski serbest metin konumlu hesaplar); il ve ilçe seçilmeden "Devam et" pasif, geri hareketi kapalı, "atla" yok; yalnızca "Çıkış yap" bağlantısı var (kilitli kalmasın). Kaydedince durum güncellenir ve `Stack.Protected` uygulama ekranlarına geçer. Konum okunamazsa (ağ yok, uçak modu) uygulama ekranlarına **geçilmez**: "Bağlantı kurulamadı" ekranı, "Tekrar dene" ve "Çıkış yap". Splash, oturumlu kullanıcıda konum okunana kadar (en çok ~8 sn) açık kalır.
- **Yakın ilanlar (`src/lib/nearby.ts`, `useNearbyListings`, Ana Sayfa):** ayrı bölüm "Sana en yakın ilanlar" (`ListHeaderComponent`, arama kutusu liste dışında kaldı): önce aynı il ve ilçe, eksikse aynı ilin diğer ilanları, en çok 5, en yeni önce, aktif ve süresi dolmamış, **kendi ilanların hariç**. Konum yoksa, arama/filtre/kategori aktifse ya da sonuç boşsa gizli. Ana Sayfa odaklanınca konum sessizce yeniden okunur; profilde konum değişince yakın bölüm güncellenir. `LIST_SELECT`'e alan eklenmedi; engellenen satıcılar mevcut RLS ile zaten görünmez. Ana liste değişmedi (yakın ilanlar listede de görünebilir).
- **Yasal metin:** Gizlilik Politikası'nda il ve ilçe sayılıyor, ancak konumun zorunlu olduğu ve yakın ilan eşleştirmesi için kullanıldığı yazmıyor; politika güncellenmeli (bu işte değiştirilmedi).

### Foto görüntüleyici: oklar ve yakınlaştırma (UI)

- **Oklar (simülatörde denendi, Samet bildirdi):** `PhotoViewerModal` sol/sağ ok düğmeleri (44 px, safe area içinde); ilk fotoğrafta sol, son fotoğrafta sağ ok gizli; tek fotoğrafta ok ve "n/N" sayacı yok. Kaydırma aynen çalışır. `onIndexChange` ile `PhotoGallery` görüntüleyicide gezilen fotoğrafa eşlenir: kapatınca galeri o fotoğrafta kalır.
- **Yakınlaştırma (`ZoomableImage`, kod yazıldı; denenmedi):** `react-native-gesture-handler` + `react-native-reanimated` (+ `react-native-worklets`; `package.json`'da zaten vardı, yeni paket yok). İki parmakla yakınlaştırma (merkez etrafında, 1–4), çift dokunma (dokunulan nokta etrafında, 1 ↔ 2,5), yakınlaşmışken tek parmakla sürükleme (sınırlar `boyut × (ölçek − 1) / 2`); yakınlaşmamışken sürükleme kapalı. Yakınlaşmışken `FlatList` `scrollEnabled={false}` (fotoğraf sürüklenir), sıfırlanınca kaydırma döner. Sayfa değişince (kaydırma ya da ok) önceki sayfanın yakınlaşması sıfırlanır; oklar yakınlaşmışken de çalışır. `GestureHandlerRootView` görüntüleyicinin kendi `Modal`'ı içindedir (`_layout.tsx`'e dokunulmadı).
- **Doğrulama durumu:** `tsc` temiz ve `npx expo export --platform ios` JS paketini (Hermes) hatasız üretti (Babel/worklets dönüşümü ve içe aktarmalar çözüldü). **Native bağlantı (mevcut development-simulator build'inin bu paketleri içerdiği) ve davranış cihazda doğrulanmadı.** Görüntüleyiciyi açınca "native module not found" benzeri hata çıkarsa mevcut build bu paketleri içermiyor demektir: yeni EAS build gerekir.
- **Bilinen sınırlar:** pinch odak noktası değil ekran merkezi etrafında; yakınlaşmışken bir sonraki fotoğraf için çift dokunmayla sıfırlama ya da ok gerekir (sınırda kaydırmayla geçiş yok); sürükleme sınırları `contain` ile gösterilen fotoğrafın değil ekran kutusunun boyutuna göre (siyah kenarlara hafif taşabilir).

### Giriş görselleri (UI, kod yazıldı; UI denenmedi)
- **Kaynak ve boyut:** yapay zekâ ile üretilmiş görseller (`assets/CREDITS.md`). Orijinaller `assets/_kaynak/` altında, `.gitignore`'da. Uygulamada kullanılanlar: `onboarding-kesfet.jpg` ve `onboarding-iletisim.jpg` (1024×1536, JPEG %80, ~120-140 KB), `location-farm.jpg` (1080 px genişlik, ~270 KB), `welcome-animals.png` (900 px genişlik, şeffaf, ~1,6 MB).
- **Slayt 1 ve 3:** tam ekran `cover` zemin. Yeni paket yok: `FadeScrim` (`src/components/onboarding/`) ince şeritlerle yumuşak geçiş çizer. Slayt 1: üstte açık sis (beyaz, tepe α0,6; MERA yeşil kalır) + altta koyu geçiş (tepe α0,55). Slayt 3: üstte koyu geçiş (tepe α0,6) + altta hafif geçiş (α0,3). Slayt 2 değişmedi.
- **`FadeScrim` (düzeltme):** yan yana şeritler kesirli piksel sınırında çizgi bırakıyordu; şimdi kenardan uzanan 64 üst üste katman (bileşik opaklık hedef eğriye göre hesaplanır), sınır çizgisi yok.
- **Hoş geldin:** şeffaf hayvan görseli yeşil (`softGreen`) dairenin içinde, alttan kırpılır (görsel genişliği dairenin %95'i, üstten %10 boşluk). Halo temizliği yapılmadı (açık yeşil zeminde belirgin değil).
- **Konum ekranı (`app/location-setup.tsx`):** çiftlik görseli içeriğin en altında tam genişlik şerit (en fazla 220 px + alt güvenli alan, üstü beyaza eriyen geçiş). Ekran yüksekliği < 740 (iPhone SE vb.) ya da klavye açıkken gizlenir; içerik sıkışmaz.
- **Kontrast (390×844 simülasyonu, 59 px üst boşluk; gerçek cihazda ölçülmedi):** slayt 1 logo ort. 4,16:1 (en kötü 4,05); slayt 1 alt metin ort. 12,6:1 (piksellerin ~%1'i 4,5 altında); slayt 3 üst metin ort. 10,9:1 (4,5 altı <%1).

### Ana Sayfa kategori kartları (UI, kod yazıldı; UI denenmedi)
- `CategoryChips` → `src/components/listing/CategoryCards.tsx`: arama kutusunun altında 3 eşit kart (yükseklik 84, yarıçap 16, boşluk 8), `cover` görsel (`category-*.jpg`: kaynaktan hayvan etrafına 4:3 ÖNCEDEN kırpılmış, 600×450, JPEG %80, ~70-80 KB; görsel `categories.slug`'a göre: `buyukbas`, `kucukbas`, `kanatli`, 0002 migration'ında doğrulandı), alttan `FadeScrim`, beyaz kalın ad, sağ altta yeşil ok. "Tümü" kalktı: seçili karta tekrar dokununca seçim kalkar (`noneValue = ALL`). Seçili kart: 3 px yeşil çerçeve + sol üstte yeşil onay işareti. `index.tsx` state/sorgu mantığı, `hasCriteria` ve "Sana en yakın ilanlar" koşulu değişmedi.
- Orijinaller `assets/_kaynak/` altında; `assets/CREDITS.md` güncellendi.
- **Görsel boyut tuzağı (düzeltildi):** `require` ile gelen görselde React Native stilin başına görselin kendi `width/height` değerini ekler (`Image.ios.js`); `StyleSheet.absoluteFill` kapsayıcıyı doldurmaz, görsel kendi piksel boyutunda çizilip kırpılır. Kapsayıcıyı dolduran `require` görselleri `src/constants/imageStyles.ts` içindeki `fillImage` stilini kullanır (kategori kartları, tanıtım slayt 1/3, konum şeridi). `{ uri }` ile gelen uzak görseller etkilenmez.

### Ana Sayfa "Sana en yakın ilanlar" şeridi (UI, kod yazıldı; simülatörde ilk bakış yapıldı, ayrıntılı test yok)
- Alt alta 5 `ListingCardCompact` yerine yatay kaydırmalı kart şeridi: `NearbyStrip` (`FlatList horizontal`, kart genişliği `(ekran − 16 − 2×12 − 28) / 2`: iki tam kart + üçüncünün 28 pt kenarı, ~%41; `snapToInterval` + `decelerationRate="fast"`, kenara taşan negatif kenar boşluğu) ve `ListingCardTile` (5:4 fotoğraf tam boyuttan `path`, arkada `CoverPlaceholder`; sağ üstte 34 pt yarı saydam zeminli kalp (hitSlop 10); fiyat, başlık, il/ilçe, ırk · yaş · kilo; `minHeight` ile kart yükseklikleri eşit). `ListingCardCompact` ve `ListingCard`'a dokunulmadı. Bölüm başlıkları `typeScale.section` (20); mevcut `typeScale` anahtarları değişmedi.
- Gizlenme koşulları, `useNearbyListings`, `fetchNearbyListings` ve `LIST_SELECT` değişmedi. Kalp durumu `FavoritesProvider`'da ortak: şeritte ve ana listede aynı ilanın kalbi birlikte güncellenir.
- **Tümünü gör (`app/nearby.tsx`, "Sana Yakın İlanlar"):** şeritte `NEARBY_LIMIT` (5) ilan varsa başlığın sağında görünür. Sayfalı `fetchNearbyPage` (`src/lib/nearby.ts`): aşama 1 aynı il + ilçe, aşama 2 aynı ilin diğer ilçeleri (`not district ilike`); her aşamada `created_at desc, id desc`, `PAGE_SIZE` 12. `useNearbyFeed` aşama geçişini yönetir (boş sayfa hata sayılmaz, bir sonraki aşamaya geçilir; tekrar eden ilanlar ayıklanır), engel listesi değişince yeniden yükler. Ekran: `ListingCardCompact`, skeleton, çek-yenile, sonsuz kaydırma, boş ve hata durumu. Migration ve SQL yok; `fetchNearbyListings` ve `LIST_SELECT` değişmedi.
- **Zil ve Bildirimler (`app/notifications.tsx`):** Ana Sayfa üst satırında kalbin yanına `NotificationBell` (44 pt, `unreadCount` prop'u hazır ama Ana Sayfa vermez: rozet çizilmez). Ekran şimdilik yalnızca `EmptyState` ("Henüz bildirimin yok"); fiyat düşüşü / süre dolumu bildirimleri için veri ve push altyapısı yok, sahte bildirim gösterilmez. Mesajlar sekmesi gizli kalır.
- **Yakın ilanlar bandı (`NearbyBand`):** başlık satırı + şerit kenardan kenara bir bantta, arkada bulanık çayır görseli (`nearby-bg.jpg`, 1080 px, JPEG %80, ~93 KB; orijinal `assets/_kaynak/`), üstten α0,35 beyaz sis, görsel yüklenene kadar `colors.surfaceGreen` zemin. Band içinde alt başlık `colors.inkSoft` (#4B5563), "Tümünü gör" `primaryDark`: ölçüm (masaüstü simülasyonu, 402×350) en kötü 6,07:1; eski renklerle 3,85–4,32:1 idi. Kartlar (`ListingCardTile`) iki katman: dışta gölge, içte kırpma; kenar çizgisi kalktı. `NearbyStrip` artık negatif kenar boşluğu uygulamaz (band üstlenir). Tuzak: yüzde yükseklik (`height: '100%'`) dolgusuz alanı baz alır; dolgulu kapsayıcıda görsel `absoluteFill` sarmalayıcı içinde durmalı.
- **Kart düzeni (stage-ui-kart-duzen):** `ListingCardTile` 3:2 fotoğraf (167×111), gövde fiyat (20), başlık en çok 2 satır, "konum · ırk" tek satır (ırk sığmazsa kesilir; ilan kullanıcının iliyle aynıysa yalnızca ilçe, değilse "İl / İlçe"), "yaş · kg" en çok 2 satır; `BODY_MIN_HEIGHT` 142, toplam ~253 pt, tüm kartlar eşit. Fotoğraf çerçevesi pencereden %30 yüksek ve üste hizalı (odak yukarı). Band alt kenarında 40 pt beyaza geçiş; kategori kartları ile band arası ~10 pt (liste üst dolgusu kalktı, band yokken "İlanlar" başlığına ek üst boşluk).
- **Alt çubuk 28 pt bandı:** `MeraTabBar` dış kabı artık şeffaf, `marginTop: -TAB_BAR_PROTRUSION`, `pointerEvents="box-none"`: liste beyaz bir şeritte kesilmez, "İlan Ver" düğmesinin arkasında kayar. Liste alt dolgusu `spacing.xl + TAB_BAR_PROTRUSION`. `useBottomTabBarHeight` kullanılmaz (özel çubuk yüksekliği kütüphaneye bildirmez).

### Açılış animasyonu (UI, kod yazıldı; simülatörde oynatıldı, yeni EAS build gerekir)
- `src/components/AnimatedSplash.tsx`: tam ekran opak yeşil (`colors.primary`) örtü; MERA (`BrandLogo onDark lg`) ölçek 0,6 → 1 (0,9 sn, ease-out) ve opaklık 0 → 1; 1,2 sn'ye kadar bekleme; veri hazırsa 0,3 sn solma (toplam ~1,5 sn). Veri hazır değilse son karede bekler. Güvenlik: 2 sn'de bekleme bitmiş sayılır; solma geri çağrısı gelmezse yedek zamanlayıcı örtüyü kaldırır. Veri (oturum, tanıtım bayrağı, konum) arkada paralel yüklenir.
- `app/_layout.tsx`: örtü `RootNavigator`'ın fragment'inde 2. çocuk (yeniden bağlanıp baştan başlamaz). Native splash örtünün ilk `onLayout`'unda kapanır (eskiden `waiting` false olunca). "Hareketi azalt" açıksa (`useReducedMotion`) örtü çizilmez, native splash eskisi gibi veri hazır olunca kapanır. Örtü çizilemezse 3 sn'de native splash zorla kapatılır.
- `app.json`: `expo-splash-screen` ayarından `image` kaldırıldı (zemin `#2E7D32`, `imageWidth` duruyor; `splash-icon.png` silinmedi). Native splash düz yeşil olur: **yeni EAS build gerekir** (ikon + splash + görseller + animasyon tek build'de). Mevcut dev client'ta native splash eski hâlde ya da dev launcher'ın kendi ekranı: yeşilden yeşile geçiş yeni build'de doğrulanmalı.
- `AuthProvider` oturum yüklemesinde (`supabase.auth.getSession()`) zaman aşımı **yok**; yalnızca `.finally` ile `loading` kapanır. Süresi dolmuş token yenilemesi ağda takılırsa splash/örtü takılı kalabilir (animasyondan önce de aynıydı).

### Alt çubuk 5 sekme (UI, kod yazıldı; 402 pt simülatörde baktım, iPhone SE denenmedi)
- Sıra: Ana Sayfa | Mesajlar | İlan Ver (orta, aynı yüzen düğme) | İlanlarım | Profil; hücreler eşit genişlik (402 pt'de 80, SE'de 75). Mesajlar: `app/(tabs)/messages.tsx` boş durum ("Henüz mesajın yok"; mesajlaşma kodu yok), artık `href: null` değil. İlanlarım: `app/my-listings.tsx` `app/(tabs)/my-listings.tsx`'e taşındı (işlev aynı, URL `/my-listings` aynı); kök Stack kaydı ve Profil menüsündeki "İlanlarım" satırı kaldırıldı. Liste alt dolgusu `spacing.xl + TAB_BAR_PROTRUSION`. `ComingSoon.tsx` silindi. Simgeler: `chatbubble`, `list`.

### Profil fotoğrafı, telefon ve Ayarlar (kod yazıldı; **migration 0008 UYGULANMADI**, UI denenmedi, yeni EAS build gerekir)
- **Migration `0008_profile_photo_phone.sql` (Samet SQL Editor'de çalıştıracak):** `profiles` kolon düzeyi select (phone/phone_verified artık okunamaz), `profile_private (user_id, phone, show_phone)` (yalnızca sahibi okur/yazar), `get_listing_phone(listing_id)` RPC (`security definer`; show_phone açık, ilan görünür, **iki yönlü engel yok** ise numara, aksi halde null), `avatars` bucket (public, 1 MB; yazma/silme yalnızca kendi klasörü). RLS testi `supabase/README_MIGRATIONS.md`'de, çalıştırılmadı. Yeni kod 0008'siz de Profil'i açar (`useProfile` açık kolon kullanır); `profile_private` ve `avatars` yokken yalnızca Ayarlar ve avatar yükleme hata verir. **Tersi tehlikeli:** 0008 çalıştırılıp eski kod (`select('*')`) yayında kalırsa Profil ekranı izin hatası verir; önce bu kod, sonra migration.
- **Avatar:** `AvatarPicker` (Profil dairesi, kamera simgesi, iOS'ta ActionSheet / Android'de Alert, Android denenmedi), `src/lib/avatar.ts`: ortadan kare kırp, 512×512 JPEG %80, `avatars/{uid}/avatar-{zaman}-{rastgele}.jpg`, sıra yükle → `profiles.avatar_url` güncelle → eski dosyayı sil (yalnızca bizim bucket'ın URL'siyse; Google/Apple fotoğrafı silinmez). Hesap silmede `account.ts` `avatars/{uid}` klasörünü de siler.
- **Telefon (yalnızca Ayarlar ekranı, `app/settings.tsx`):** numara + "İlanlarımda göster" anahtarı, doğrulanmaz, `listingForm.ts` doğrulama/normalizasyonu yeniden kullanıldı; numara temizlenince `show_phone` aynı upsert'te `false` yazılır. **İlan detayı:** önce `get_listing_phone` (`useListingPhone`), yoksa eski `listings.contact_phone`. SONUÇ: satıcının profil gösterimi kapalıyken (ya da hiç girilmemişken) `contact_phone` dolu eski ilanlarda numara görünmeye devam eder. İlan verme formundaki telefon alanı değişmedi (sonraki işte kaldırılıp eski veri temizlenecek).
- **Ayarlar:** Profil menüsünde "Ayarlar" satırı; "Görünüm (koyu mod)" "Yakında", tıklanamaz.
- **`app.json`:** `expo-image-picker` izin metinleri (`photosPermission` güncellendi, `cameraPermission` eklendi: `NSCameraUsageDescription`) → native değişiklik, yeni EAS build (ikon + splash + görseller + animasyon ile tek build). Mesajlaşma migration'ı 0009 olacak.

### Mesajlaşma ekranları (5B; kod yazıldı; 0009 ve 0010 Supabase'de çalıştırıldı ve testleri geçti (Samet bildirdi); iki hesapla UI/realtime denenmedi)
- **Mesajlar sekmesi** (`app/(tabs)/messages.tsx`): `list_conversations` (karşı taraf adı/avatarı, ilan başlığı, son mesaj önizlemesi, zaman, okunmamış rozeti), çek-yenile, `p_before` sayfalama, odaklanınca ve yeni mesaj olayında tazeleme; boş durum `EmptyState`. Simülatörde yalnızca boş liste görüldü (konuşma yok, hata yok).
- **Sohbet** (`app/chat/[id].tsx`, kök Stack, çubuksuz): ters `FlatList`, balonlar (benim sağda), yalnızca saat, düz metin (bağlantılar açılmaz), `ChatComposer` (çok satırlı, 1000 sınırı, boşken kapalı), yukarı kaydırınca eski sayfalar, açılışta ve yeni mesajda `mark_conversation_read`, `can_send = false` ya da engel/yetki hatasında genel metin; `get_conversation` boş dönerse "Konuşma bulunamadı" (engelleyen taraf dahil).
- **İlan detayı:** "Mesaj Gönder" artık aktif (telefon RPC'sini beklemez); mevcut konuşma varsa doğrudan sohbete, yoksa `StartConversationSheet` ile ilk mesaj → `start_conversation` → sohbet.
- **Realtime:** `MessagingProvider` (RootLayout) tek kanal (`messages` INSERT, filtresiz; güvenlik RLS'e dayanır); oturum kapanınca/hesap değişince kanal kapanır ve dinleyiciler temizlenir; `SUBSCRIBED` yeniden ve `AppState` active olunca `resync`. Tab rozeti `get_unread_message_count`. `__DEV__` logu yalnızca `conversation_id`. Realtime tek teslim yolu; yedek yenileme kaldırıldı. Risk: `messages` için yalnızca kolon düzeyi select yetkisi var, realtime olay teslimi doğrulanmadı.

### Mesajlaşma: 0011 ve 0012 (veritabanı; 0011 ve 0012 Supabase'de uygulandı, testleri geçti (Samet bildirdi))
- **0011:** konuşma satırında ve sohbet şeridinde ilan fotoğrafı (`listing_thumb_path`, `list_conversations` / `get_conversation`).
- **0012 (5C):** konuşma şikayeti (`report_conversation`, `conversation_reports`), hız sınırı (MR001), kopya mesaj koruması (MR002), şikayet sınırı (MR003).
- **5C istemci tarafı yapıldı, simülatörde denendi (Samet bildirdi):** sohbet ekranı ⋯ menüsü, `reportConversation`, parametreli `ReportSheet`, `messagingErrors.ts`, `database.ts` tipi. Şikayet kanıtı mesaj metni içerir; `legal.ts` / gizlilik metni henüz güncellenmedi.
- Dönem projesi (GoF kalıpları, `PATTERNS.md`) ayrı dalda: `stage-donem-projesi`.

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

- **Mağazaya göndermeden önce (açık):** hesap silinirken Apple (Sign in with Apple) token iptali yok; Apple Developer hesabı olmadığı için test edilemiyor. Kullanım Koşulları ve Gizlilik Politikası için bkz. "Mağaza gönderim kontrol listesi".
- **Ana Sayfa açık maddeler:** (1) **çubuk altı boşluk:** liste, çubuğun dış kabındaki 28 px şeffaf bandın üstünde keskin biter (tasarımda kartlar çubuğun arkasına girer). Çözüm adayları: (a) liste altına `colors.background` renginde kademeli solma katmanı (içeriği örter, her ekranda ayrı), (b) `MeraTabBar` dış kabını `position: 'absolute'` yapıp Ana Sayfa ve Profil içeriğine `useBottomTabBarHeight()` kadar alt dolgu vermek (doğru çözüm; her sekme ekranında dolgu, İlan Ver'de çubuk gizliyken sıfır dolgu, klavye durumları riskli). Bu işte uygulanmadı. (2) Detay, Profil, İlan Ver, İlanlarım, Favorilerim, Engellediklerim görünümleri; (3) Favorilerim kompakt karta geçti (görünümü tasarımla birlikte gözden geçirilecek); (4) `ListingCard` non-owner dalı ölü kod.
- **İlan Ver açık maddeler:** (1) **seçim alanları çip:** kategori, sınıf ve cinsiyet çip; referanstaki açılır liste yazılmadı (bağımlı sıfırlama mantığına dokunmak gerekirdi); ırk ve il mevcut `SelectField` + `PickerModal`; (2) **sticky "İlanı Yayınla" düğmesi:** şu an içeriğin sonunda; sticky için `KeyboardAvoidingView` ve `automaticallyAdjustKeyboardInsets` çift ayarı, alt güvenli alan ve ilk hataya kaydırma çakışması denenmeli, ayrı iş; (3) İlan Düzenle ekranı Stack, alt çubuk yok; (4) çubuk altı boşluk; (5) iki dil (sen/resmî); (6) fiyat anahtarı hizası etiket yüksekliğine göre yaklaşık (`priceSwitch` üst boşluğu), yazı boyutu büyütmede kayabilir.
- **Konum açık maddeler:** (1) Gizlilik Politikası ve Kullanım Koşulları güncellenmeli (zorunlu konum, yakın ilan eşleştirmesi); (2) eski ilanlardaki serbest metin ilçeler listedekiyle eşleşmeyebilir, yakın bölümde ilçe katmanında kaçar (il katmanında yakalanır); (3) Yakın sıralama ana listeyi sıralamaz (ayrı bölüm); konuma göre tüm listeyi sıralamak RPC/view ve `useListingFeed` değişikliği gerektirir; (4) ilan sayısı büyüyünce isteğe bağlı indeks (`listings (city, district, created_at desc) where status = 'active'`), şimdilik yok; (5) çevrimdışı kullanıcı konum okunamayınca uygulamaya giremez (kabul edildi); (6) veri seti güncelleme süreci elle; (7) `lint` yok (yalnızca `tsc`).
- **Profil grubu açık maddeler:** (1) **uygulamada iki dil:** yeni ekranlar "sen" (Ana Sayfa, tanıtım, boş durumlar, Hesabı sil kartı), Alert/hata/yasal metinleri ve eski ekranlar resmî ("siz"); tek dile karar verilecek; (2) alt çubuk Profil, İlanlarım, Favorilerim, Engellediklerim ve Hesabı sil gibi Stack ekranlarında yok (referansta var); (3) İlan Ver görünümü; (4) çubuk altı boşluk (Ana Sayfa açık maddesine bakın); (5) `ListingCard.tsx` artık kullanılmıyor (ölü kod), yalnızca `CARD_GAP`/`CARD_HEIGHT` sabitleri `favorites.tsx`, `my-listings.tsx` ve `ListingSkeleton.tsx` tarafından içe aktarılıyor; sabitler taşınıp dosya silinmeli (ayrı iş); (6) Hesabı sil kartı "sen" dilinde, Gizlilik Politikası resmî dilde ("Hesabınızı…"): tek dile karar verilince ikisi birlikte güncellenmeli.
- **İlan Detayı açık maddeler:** (1) özel silme penceresi (ortada kart, "Vazgeç" kenarlıklı, "Sil" kırmızı dolu); şu an native `Alert`; (2) referanstaki sıcak zemin (`warmWhite`) ve başlık rengi ekranlar toplu geçince; (3) başlıktaki kalp ve paylaş referansta var, değiştirilmedi.
- **Tema ve alt çubuk açık maddeler:** (1) Ana Sayfa, İlan Detayı, Profil, İlan Ver ve diğer ekranların tasarıma göre görünümü (bu aşamada yalnızca çubuk ve tema); (2) tasarımda İlanlarım, Favorilerim, Engellediklerim ekranlarında da alt çubuk görünüyor (Profil etkin); bizde bunlar sekmelerin dışında Stack ekranı, çubuk yok; (3) Mesajlar tasarımı v2 (şu an çubukta gizli); (4) başlıkta `headerTitleAlign: 'center'` yalnızca İlan Ver için; diğer sekme başlıkları ve Stack başlıkları değişmedi; (5) Android donanım geri tuşu ve klavye davranışı denenmedi.
- **Giriş akışı açık maddeler:** (1) gerçek ve lisanslı fotoğraflar (referanstaki fotoğraflar mockup, telif belirsiz; kullanılmadı); (2) nihai logo; (3) misafir erişimi: referansta "Giriş yapmadan keşfet" var ama uygulamada anonim ilan okuma yok (`anon` hiçbir şeye erişemez), ayrı bir aşamada ele alınacak ve mağaza kuralı doğrulanmadı; (4) referansın konum ekranı ve "e-posta ile devam et / kayıt ol" akışları sonraki aşamalar; (5) başlık vurgu renklerinin referansla karşılaştırılması.
- Şikayetleri okuyacak/işleyecek admin arayüzü yok (Aşama 5); şikayetler yalnız `service_role` ile okunur. Engel tek yönlüdür. Favorilerim en yeni 100 favoriyi gösterir, sayfalama yok. Arama yalnızca başlıkta; ilçe, ırk, hayvan sınıfı filtresi yok. Mesajlaşma, SMS telefon doğrulama, şikayet/engelle, hesap silme yok. Admin/moderasyon yok.
- Kullanım Koşulları ve Gizlilik Politikası ekranları var (4A-3) ama yer tutucular dolu değil ve hukuki inceleme yapılmadı; uygulama içinden bir kullanıcının "hesap kapatma / ilan kaldırma" yönetimi (hakkın beyanı) için arayüz yok.
- Test altyapısı yok (birim/e2e). 2D UI ve 3A elle denendi (Samet, sözlü bildirim); RLS testleri elle (SQL: `README_MIGRATIONS.md`).
- **Doğrulanmamış kalemler:** (a) B kullanıcısının oturumuyla A'nın Storage dosyasını silme denemesi (ikinci hesap gerekiyor; SQL ile test edilemez, `README_MIGRATIONS.md` Storage notu), (b) Apple ile giriş, (c) Android'de herhangi bir şey.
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
14. Filtre sheet'inde il seçici, iOS kısıtı yüzünden `Modal` içinde iç içe `Modal` olarak açılıyor; Samet iOS 27.0 simülatöründe 3A'yı denedi ve çalıştığını söyledi (sözlü bildirim). Gerçek cihazda ve Android'de denenmedi.
15. **Doğrulanmamış (Storage yetkisi):** B kullanıcısının oturumuyla A'nın klasöründeki Storage dosyasını silme denemesi yapılmadı. Policy 0002'de kendi klasörüyle sınırlı (`listing_images_objects_delete_own`), ama davranış gerçek ikinci hesapla sınanmadı.
16. **Doğrulanmamış (Apple ile giriş):** Apple ile giriş (`signInWithApple`) denenmedi. Apple Developer ve Supabase provider ayarları (SETUP.md) doğrulanmadı.
17. **Doğrulanmamış (Android):** Android'de hiçbir şey (giriş, ilan akışı, Google Play Hizmetleri, fotoğraf izinleri) denenmedi.
18. **Derleme ortamı:** yerel Xcode 27 derlemesi çalışmıyor; iOS build'i EAS'ta Xcode 26.0 görüntüsüyle alınmak zorunda (bkz. 2.1). SDK 58'e geçiş kararı bekliyor.
19. **Favoriler doğrulanmadı.** 0005 uygulandı (kullanıcı bildirdi), ama RLS testleri çalıştırıldığı ve UI denendiği bildirilmedi. Eksik koşullar: `listings!inner` iç içe `referencedTable` (`listings.listing_images`) sıralama/limit sözdizimi denenmedi; kalp ve Alert davranışı cihazda denenmedi.
20. **Favori kimliği üst sınırı:** Provider en fazla 1000 favori kimliği yükler. Daha fazla favorisi olan kullanıcıda en eski favorilerin kalbi yanlışlıkla boş görünür (ve yeniden eklenmeye çalışılırsa unique ihlali başarı sayılır). DB'de satır sayısı sınırı yok.
21. **Favori satırları birikir:** yayından düşen ilanların favori satırları silinmez (ilan silinene kadar kalır); temizleyen iş yok.
22. **Kalp durumu eski olabilir:** başka cihazda yapılan favori değişikliği bu cihazda ancak provider yeniden yüklenince (oturum değişince) görünür; çekip yenileme provider'ı yeniden yüklemez.
23. **Şikayet/engel arayüzü doğrulanmadı.** 0006 DB tarafı Samet tarafından doğrulandı; şikayet sayfası, engelleme akışı, feed'in yeniden yüklenmesi ve Engellediklerim ekranının denendiği bildirilmedi.
24. **Şikayet/engel sınırı yok.** Kullanıcı başına şikayet ya da engel sayısı sınırı yok; spam şikayet edilebilir (Aşama 5).
25. **Engel sonrası şikayet edilemez** (ilan görünmez olur); arayüz uyarır.
26. **Restrictive politika maliyeti:** her `listings` okumasında `blocks` anahtarında bir indeks araması; ölçülmedi, büyük ölçekte izlenmeli.
27. **Engel tek yönlü:** engellenen kişi engelleyenin ilanlarını görür; engelleyen kişi engellenenin ilanlarını göremez. Mesajlaşma gelince (4B) gözden geçirilecek.
28. **Şikayet kayıtlarında kişisel veri:** `reporter_id` hesap silinince `null` olur ama not metni ve ilan başlığı kopyası kalır.
29. **Hesap silme:** 0007 uygulandı ve doğrulandı, akış simülatörde elle denendi (Samet bildirdi); gerçek cihaz ve Android denenmedi.
30. **Apple token iptali yok:** Sign in with Apple ile açılmış hesap silinince Apple tarafındaki yetki iptal edilmiyor. Mağaza inceleme riski; mağazaya göndermeden önce yapılmalı (Apple Developer hesabı gerekir).
31. **Hata penceresi:** dosyalar silindikten sonra RPC düşerse dosyalar gitmiş, hesap duruyor (ilanlar zaten `removed`). Yeniden denemek güvenli; ama araya uygulama kapanırsa kullanıcı görselsiz `removed` ilanlarla kalır.
32. **`removed` kalıcı:** hesap silme akışı yarıda kalırsa ilanlar `removed` kalır ve geri alınamaz (guard `removed`'ı son durum yapar).
33. **Storage sahipliği (doğrulanmadı):** bazı Supabase storage şemalarında `storage.objects.owner` kullanıcıya bağlı olabilir ve dosyası olan kullanıcıyı silmeyi engeller; uygulama dosyaları önce siler. Canlıda ayrıca kontrol edilecek (Samet).
34. **"SİL" eşleşmesi:** `isDeleteConfirmed` elle normalizasyon yapar (Hermes'in `toLocaleUpperCase('tr-TR')` desteğine bağlı değil); `ı` ile `i` de aynı sayıldığı için "sıl" de kabul edilir. Cihazda denenmedi.
35. **`usePreventRemove` içe aktarması** `@react-navigation/native`'den (paket `package.json`'da doğrudan yok, expo-router ile gelir). Başarılı silmede oturum kalkınca ekranın unmount olması koşullu render olduğundan engellenmemeli; cihazda denenmedi.

2D'de kapatılanlar (0004 uygulandı, SQL testleri geçti; ekran ve Storage silme sözlü bildirimle doğrulandı):
- `removed → active` kullanıcıya kapandı; `pending`/`rejected` ilan içeriği artık düzenlenemez.
- Silinen ilanın storage dosyaları artık siliniyor (tam + thumb).
- Feed `select('*')` ve listede `contact_phone` kaldırıldı; ilan fotoğrafı zorunlu; `silentRefresh` silinen/satılanı çıkarır.
- `isSupabaseConfigured` (ölü kod) kaldırıldı; `lint` betiği kaldırıldı (eslint kurulu değildi); `SETUP.md`, `README.md`, `README_MIGRATIONS.md` güncellendi.

## 11. Mağaza gönderim kontrol listesi

Mağazaya göndermeden önce (hiçbiri yapılmadı):
1. **Yer tutucuları doldur** (`src/constants/legal.ts`): `SUPPORT_EMAIL`, `VERI_SORUMLUSU`, `VERI_SORUMLUSU_ADRES`, `VERI_SAKLAMA_ULKESI` (Supabase panelinden doğrulanmalı, tahmin edilmemeli), `POLICY_VERSION`, `POLICY_DATE`.
2. **Hukuki inceleme:** Gizlilik Politikası ve Kullanım Koşulları metinleri bir hukukçu tarafından gözden geçirilmeli (metinde "taslak" notu yok; kullanıcıya görünür değil). Özellikle ilanı kaldırma ve hesabı kapatma hakkı beyanı, sorumluluk sınırı, KVKK ifadeleri. Bu hak için uygulama içi bir yönetim arayüzü henüz yok.
3. **Herkese açık gizlilik politikası URL'si:** mağaza kaydı bir web adresi ister; şu an politika yalnızca uygulama içinde.
4. **Apple token iptali:** hesap silinirken Sign in with Apple yetkisinin iptali yok (Apple Developer hesabı gerekir).
5. **Mağaza gizlilik formları:** App Store gizlilik etiketleri ve Google Play veri güvenliği formu henüz doldurulmadı (toplanan veriler `Gizlilik Politikası`ndaki listeyle tutarlı olmalı).
6. **Doğrulanmayan içerik kalemleri** (metne yazılmadı, doğrulanınca eklenmeli): Supabase proje bölgesi ve yurt dışı aktarım, sunucu günlüğü / IP / yedek saklama süreleri, fotoğraf üstverisinin (ör. konum) yeniden kodlamada silinip silinmediği, yaş sınırı, şikayetlerin kim tarafından ve ne zaman incelendiği, çıkışta oturum bilgilerinin cihazdan kaldırıldığı (kütüphane davranışından çıkarım, denenmedi).
7. **Politikayı güncel tut:** yeni bir SDK (analitik, reklam, çökme raporu), yeni veri türü (telefon doğrulama, mesajlaşma) ya da hizmet sağlayıcı eklenince metin güncellenmeli. Metin şu an "reklam, analitik ya da çökme raporlama hizmeti kullanılmamaktadır" der (bağımlılık taramasına dayanır).

