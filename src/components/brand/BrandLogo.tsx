import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = {
  // Logonun durduğu zemin: açık zeminde uygulama yeşili, koyu zeminde beyaz.
  tone: 'onLight' | 'onDark';
  size?: 'sm' | 'md' | 'lg';
  align?: 'center' | 'start';
  showSlogan?: boolean;
};

// Yazı boyutu ve harf aralığı: sm Ana Sayfa üst satırı, md Hoş geldin, lg tanıtım.
const SIZES = {
  sm: { fontSize: 20, letterSpacing: 3 },
  md: { fontSize: 40, letterSpacing: 7 },
  lg: { fontSize: 48, letterSpacing: 8 },
} as const;

// Tek marka bileşeni: yalnızca kalın (800), büyük harfli, geniş aralıklı "MERA" yazısı (sistem fontu, uygulama
// ikonuyla tutarlı). Nihai logo seçilince yalnızca burası değişir.
export function BrandLogo({ tone, size = 'lg', align = 'center', showSlogan = true }: Props) {
  const { fontSize: fs, letterSpacing } = SIZES[size];
  const textColor = tone === 'onLight' ? colors.primary : colors.white;
  const sloganColor = tone === 'onLight' ? colors.text : colors.white;
  return (
    <View
      style={[styles.root, { alignItems: align === 'center' ? 'center' : 'flex-start' }]}
      accessible
      accessibilityRole={size === 'sm' ? 'header' : undefined}
      accessibilityLabel={showSlogan ? "MERA, Türkiye'nin canlı hayvan pazarı" : 'MERA'}>
      <Text
        style={[
          styles.brand,
          { color: textColor, fontSize: fs, letterSpacing },
          // RN harf aralığını son harfin sağına da ekler; ortalı yazı bu yüzden sola kayar, aralık kadar telafi edilir.
          align === 'center' && { paddingLeft: letterSpacing },
        ]}>
        MERA
      </Text>
      {showSlogan ? <Text style={[styles.slogan, { color: sloganColor }]}>Türkiye'nin canlı hayvan pazarı</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  brand: { fontWeight: '800' },
  slogan: { fontSize: fontSize.md, lineHeight: 22, maxWidth: 240 },
});
