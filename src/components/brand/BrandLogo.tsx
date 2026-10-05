import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = {
  // Logonun durduğu zemin: açık zeminde yeşil, koyu zeminde beyaz yazı.
  tone: 'onLight' | 'onDark';
  size?: 'sm' | 'lg';
  align?: 'center' | 'start';
  showSlogan?: boolean;
};

// Tek marka bileşeni: nihai logo seçilince yalnızca burası değişir.
export function BrandLogo({ tone, size = 'lg', align = 'center', showSlogan = true }: Props) {
  const tile = size === 'lg' ? 64 : 44;
  const textColor = tone === 'onLight' ? colors.primary : colors.white;
  const sloganColor = tone === 'onLight' ? colors.text : colors.white;
  return (
    <View
      style={[styles.root, { alignItems: align === 'center' ? 'center' : 'flex-start' }]}
      accessible
      accessibilityLabel={showSlogan ? "MERA, Türkiye'nin canlı hayvan pazarı" : 'MERA'}>
      <View style={[styles.tile, { width: tile, height: tile, borderRadius: tile / 4 }]}>
        <Text style={[styles.tileText, { fontSize: tile * 0.5 }]}>M</Text>
      </View>
      <Text style={[styles.brand, { color: textColor, fontSize: size === 'lg' ? 34 : 26 }]}>MERA</Text>
      {showSlogan ? <Text style={[styles.slogan, { color: sloganColor }]}>Türkiye'nin canlı hayvan pazarı</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  tile: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontWeight: '800', color: colors.white },
  brand: { fontWeight: '800', letterSpacing: 4, marginTop: spacing.xs },
  slogan: { fontSize: fontSize.md, lineHeight: 22, maxWidth: 240 },
});
