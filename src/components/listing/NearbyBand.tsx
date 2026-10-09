import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { FadeScrim } from '@/components/onboarding/FadeScrim';
import { fillImage } from '@/constants/imageStyles';
import { colors, spacing } from '@/theme';

// "Sana en yakın ilanlar" bandı: başlık satırı + şerit, arkada bulanık çayır görseli. Kenardan kenara
// (üst listenin yatay dolgusu kadar negatif kenar boşluğu). Görsel yüklenene kadar açık yeşil zemin.
// Üstteki beyaz sis, koyu metinlerin (başlık, alt başlık, Tümünü gör) görselin parlak yerinde okunmasını sağlar.
export function NearbyBand({ children }: { children: ReactNode }) {
  return (
    <View style={styles.band}>
      {/* Yüzde yükseklik dolgusuz alanı baz alır; bandın dolgusu görselde boşluk bırakmasın diye görsel,
          dolgu dahil tüm bandı kaplayan (top/bottom: 0) bir sarmalayıcıda durur. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={require('../../../assets/images/nearby-bg.jpg')}
          style={fillImage}
          resizeMode="cover"
          accessible={false}
        />
      </View>
      <FadeScrim edge="top" height={90} peak={0.35} hold={0.6} rgb="255,255,255" />
      {/* Alt kenarda beyaza yumuşak geçiş ("İlanlar" başlığına doğru). Çocuklardan önce çizilir: kartların altında kalır. */}
      <FadeScrim edge="bottom" height={40} peak={0.98} rgb="255,255,255" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    marginHorizontal: -spacing.md,
    marginTop: 2,
    paddingTop: spacing.md - 4,
    paddingBottom: spacing.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceGreen,
  },
});
