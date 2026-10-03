# MERA

Türkiye'de büyükbaş, küçükbaş ve kanatlı hayvan alım-satım mobil uygulaması (sahibinden tarzı ilan; uygulama içi ödeme yok).

**Yığın:** Expo SDK 54, Expo Router, TypeScript (strict), Supabase (Auth, Postgres + RLS, Storage).

Projenin güncel durumu, mimarisi, RLS özeti ve bilinen riskler için önce [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) dosyasını oku.

## Çalıştırma

Expo Go **çalışmaz** (native modüller var); development build gerekir.

1. `npm install`
2. `.env.example` dosyasını `.env` olarak kopyala ve doldur (Supabase URL, publishable key, Google client ID'leri).
3. Supabase migration'larını SQL Editor'den elle çalıştır (`supabase/README_MIGRATIONS.md`). `db push` kullanılmaz.
4. Development build al (`npx expo run:ios` / `npx expo run:android` ya da EAS) — adımlar için [`SETUP.md`](SETUP.md).
5. `npx expo start --dev-client`

Native paket/plugin değişikliği yeniden build ister; JS değişikliği Fast Refresh ile yeter.

## Komutlar

- `npm run typecheck` — `tsc --noEmit`
- `npx expo-doctor` — proje sağlık kontrolü

## Klasörler

- `app/` — Expo Router rotaları (giriş, sekmeler, ilan detay/düzenle, İlanlarım)
- `src/` — bileşenler, hook'lar, `lib/` (Supabase ve ilan işlemleri), tipler, tema
- `supabase/migrations/` — veritabanı şeması (RLS ve grant'ler dahil)
