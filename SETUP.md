# MERA — Kurulum

Elle yapman gerekenler. Sırayla ilerle.

## 1. Supabase projesi
1. https://supabase.com → **New project**. Bölge: Frankfurt (eu-central-1) uygundur.
2. **Project Settings → API**:
   - **Project URL** → `EXPO_PUBLIC_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_…`; eski projelerde anon public key) → `EXPO_PUBLIC_SUPABASE_ANON_KEY` (değişken adı tarihsel; secret key asla kullanılmaz)
3. `.env.example` dosyasını `.env` olarak kopyala ve değerleri doldur. `.env` dosyasını commit etme.

## 2. Migration (SQL Editor)
1. Supabase → **SQL Editor → New query**.
2. `supabase/migrations/` altındaki dosyaları sırayla (`0001` → `0004`) yapıştırıp her biri için **Run** de. Her dosyanın ne yaptığı için `supabase/README_MIGRATIONS.md`'ye bak.
3. **Table Editor**'da tabloların ve RLS etiketinin açık olduğunu doğrula (`profiles`, `categories`, `animal_classes`, `breeds`, `listings`, `listing_images`); **Storage**'da `listing-images` bucket'ının oluştuğunu doğrula.

> Not: Bu proje CLI ile `db push` kullanmıyor; migration'lar SQL Editor'den elle çalıştırılır.

## 3. Google Cloud — OAuth client ID'leri
1. https://console.cloud.google.com → proje seç/oluştur.
2. **APIs & Services → OAuth consent screen**: uygulama adı MERA, destek e-postası, test kullanıcıları.
3. **Credentials → Create credentials → OAuth client ID** ile üç client oluştur:
   - **Web application** → Client ID'yi `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`'ye yaz. Client secret'ı Supabase'e gireceksin (Adım 4).
   - **iOS** → Bundle ID: `com.asimsametsimit.mera`.
     - Client ID'yi `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`'ye yaz.
     - **iosUrlScheme**: iOS client'ın detay sayfasında "iOS URL scheme" olarak görünür (`com.googleusercontent.apps.XXXX`). `app.json` içindeki `@react-native-google-signin/google-signin` plugin'inde `iosUrlScheme` olarak tanımlıdır; farklı bir client kullanırsan değiştir ve yeniden build al.
   - **Android** → Package name: `com.asimsametsimit.mera`, SHA-1 parmak izi (aşağıda).
4. Android için `.env`'ye ayrı bir değişken gerekmez; Android girişi Web client ID ile çalışır, Android client yalnızca paket adı + SHA-1 eşleşmesi için gerekir.

### Android SHA-1 nasıl alınır
- Yerel debug keystore (`npx expo run:android`):
  ```
  keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
  ```
- EAS build: `eas credentials` → Android → ilgili profil → keystore → **SHA1 Fingerprint**.
- Play Store'a çıkarken Play Console → **App integrity → App signing** altındaki SHA-1'i de ayrı bir Android client olarak ekle.

## 4. Supabase — Provider ayarları
**Authentication → Providers**
- **Google**: Enable. **Client IDs** alanına virgülle ayırarak Web, iOS ve Android client ID'lerini yaz (Web ilk sırada). **Client Secret** = Web client'ın secret'ı. **Skip nonce check** açık olmalı (native giriş nonce'suz çalışır).
- **Apple**: Enable. **Client IDs** alanına `com.asimsametsimit.mera` yaz (native giriş için bundle ID). Secret key gerekmez (yalnızca web OAuth için gerekir).

## 5. Apple Developer — Sign in with Apple
1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles → Identifiers**.
2. `com.asimsametsimit.mera` App ID'sini oluştur (ya da varsa aç) ve **Sign in with Apple** capability'sini işaretle.
3. `eas build` kullanırsan EAS provisioning'i otomatik yönetir. Elle imzalıyorsan profili capability eklendikten sonra yeniden oluştur.
4. Sign in with Apple için ücretli Apple Developer üyeliği gerekir. Simülatörde Apple ID ile giriş yapılmış olmalıdır.

## 6. Development build
Expo Go **çalışmaz** (native modüller var). Development build gerekir.

Önce bağımlılıkları kur:
```
npm install
```

**Seçenek A — yerel:**
```
npx expo run:ios       # Xcode gerekir
npx expo run:android   # Android Studio + SDK gerekir
```

**Seçenek B — EAS:**
```
npm i -g eas-cli
eas login
eas build:configure
eas build --profile development --platform ios      # gerçek cihaz için ad-hoc kayıt gerekir
eas build --profile development --platform android
```
`eas.json` içinde `development` profilinde `"developmentClient": true` olmalı (`eas build:configure` ekler).
`.env` değerlerini EAS build için `eas env:create` ile ya da `eas.json` `env` alanında ver.

Build'i telefona kurduktan sonra:
```
npx expo start --dev-client
```

## 7. Test akışı
1. Uygulamayı aç → giriş ekranı gelir.
2. Google ile (ve iOS'ta Apple ile) giriş yap → sekmeler açılır.
3. Uygulamayı tamamen kapat ve yeniden aç → oturum korunur.
4. Profil sekmesi → ad, il, ilçe değiştir → Kaydet → değerler kalıcı.
5. İlan Ver → en az 1 fotoğraf + zorunlu alanlar → yayınla → Ana Sayfa'da görünür.
6. Profil → İlanlarım → ilan → Düzenle / Yenile / Satıldı olarak işaretle / Sil. Silince Supabase Storage'da ilanın dosyalarının kalmadığını kontrol et.
7. Çıkış Yap → onay → giriş ekranına dönülür.
