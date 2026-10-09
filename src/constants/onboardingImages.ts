import type { ImageSourcePropType } from 'react-native';

// Tanıtım slaytları ve hoş geldin ekranının zemin/çizim görselleri. Varsayılan null: düz zemin + geçici emoji.
// Gerçek (lisanslı) görsel eklemek için dosyayı önce assets/ altına koy, SONRA buraya require ekle.
// Var olmayan bir dosyaya require yazma: bundle bozulur.
export type OnboardingArtKey = 'slide1' | 'slide2' | 'slide3' | 'welcome';

export const ONBOARDING_IMAGES: Record<'slide1' | 'slide3' | 'welcome', ImageSourcePropType> &
  Record<'slide2', ImageSourcePropType | null> = {
  slide1: require('../../assets/images/onboarding-kesfet.jpg'),
  slide2: null,
  slide3: require('../../assets/images/onboarding-iletisim.jpg'),
  welcome: require('../../assets/images/welcome-animals.png'),
};

// GEÇİCİ: gerçek görselle değişecek. Görsel (yukarıdaki kaynak) verildiğinde bu emojiler gösterilmez.
export const TEMP_ART_EMOJI = {
  categories: [
    { key: 'buyukbas', label: 'Büyükbaş', emoji: '🐄' },
    { key: 'kucukbas', label: 'Küçükbaş', emoji: '🐑' },
    { key: 'kanatli', label: 'Kanatlı', emoji: '🐓' },
  ],
} as const;
