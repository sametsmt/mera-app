import { Alert, Linking } from 'react-native';

import { SUPPORT_EMAIL, isPlaceholder } from '@/constants/legal';

// canOpenURL iOS'ta Info.plist izni ister (native değişiklik); bu yüzden doğrudan openURL denenir.
export async function openSupportMail(): Promise<void> {
  if (isPlaceholder(SUPPORT_EMAIL)) {
    Alert.alert('İletişim', 'İletişim adresi henüz tanımlı değil.');
    return;
  }
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
  } catch {
    Alert.alert('E-posta uygulaması açılamadı', `Bize şu adresten ulaşabilirsiniz: ${SUPPORT_EMAIL}`);
  }
}
