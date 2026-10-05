Önce docs/PROJECT_STATUS.md oku.

## MERA Kararları
- Expo SDK 54'te kalınır. iOS 27 SDK'sıyla yerel derleme UIScene hatasıyla çöker; SDK 58 henüz beta.
- Migration'ları Claude yazar, Samet Supabase SQL Editor'de elle çalıştırır. `db push` yok.
- Supabase'de "Automatically expose new tables" kapalı: her yeni tablo/kolon/fonksiyon için grant açıkça yazılır. Automatic RLS açık.
- Publishable key kullanılır, secret key asla.
- Native paket/plugin değişikliği yeni bir EAS development-simulator build'i ister (eas build --profile development-simulator --platform ios); JS değişikliği Fast Refresh ile yeter. Yerel Xcode 27 derlemesi çalışmaz.
- Expo Go kullanılamaz (native modül var); dev client kullanılır.
