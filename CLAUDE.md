Önce docs/PROJECT_STATUS.md oku.

## MERA Kararları
- Expo SDK 54'te kalınır; Xcode 16.2 SDK 55+'ı derleyemiyor.
- Migration'ları Claude yazar, Samet Supabase SQL Editor'de elle çalıştırır. `db push` yok.
- Supabase'de "Automatically expose new tables" kapalı: her yeni tablo/kolon/fonksiyon için grant açıkça yazılır. Automatic RLS açık.
- Publishable key kullanılır, secret key asla.
- Native paket/plugin değişikliği Xcode'dan yeniden build ister; JS değişikliği Fast Refresh ile yeter.
- Expo Go kullanılamaz (native modül var); dev client kullanılır.
