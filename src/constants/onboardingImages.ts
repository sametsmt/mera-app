import type { ImageSourcePropType } from 'react-native';

// Tanıtım slaytları ve hoş geldin ekranının zemin/çizim görselleri. Varsayılan null: düz zemin + geçici emoji.
// Gerçek (lisanslı) görsel eklemek için dosyayı önce assets/ altına koy, SONRA buraya require ekle.
// Var olmayan bir dosyaya require yazma: bundle bozulur.
export type OnboardingArtKey = 'slide1' | 'slide2' | 'slide3' | 'welcome';

export const ONBOARDING_IMAGES: Record<OnboardingArtKey, ImageSourcePropType | null> = {
  slide1: null,
  slide2: null,
  slide3: null,
  welcome: null,
};

// GEÇİCİ: gerçek görselle değişecek. Görsel (yukarıdaki kaynak) verildiğinde bu emojiler gösterilmez.
export const TEMP_ART_EMOJI = {
  slide1: '🐄',
  slide3: '🐄',
  categories: [
    { key: 'buyukbas', label: 'Büyükbaş', emoji: '🐄' },
    { key: 'kucukbas', label: 'Küçükbaş', emoji: '🐑' },
    { key: 'kanatli', label: 'Kanatlı', emoji: '🐓' },
  ],
  welcome: { center: '🐄', left: '🐑', right: '🐓' },
} as const;
