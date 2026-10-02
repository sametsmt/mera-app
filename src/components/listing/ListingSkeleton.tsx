import { StyleSheet, View } from 'react-native';

import { CARD_HEIGHT } from '@/components/listing/ListingCard';
import { colors, radius, spacing } from '@/theme';

export function ListingSkeleton() {
  return (
    <View style={styles.card} accessibilityLabel="Yükleniyor">
      <View style={styles.thumb} />
      <View style={styles.lines}>
        <View style={[styles.line, { width: '90%' }]} />
        <View style={[styles.line, { width: '60%' }]} />
        <View style={[styles.line, { width: '40%' }]} />
      </View>
    </View>
  );
}

const SIZE = CARD_HEIGHT - 24;

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    flexDirection: 'row',
    gap: spacing.sm + 2,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  thumb: { width: SIZE, height: SIZE, borderRadius: radius.sm, backgroundColor: colors.surface },
  lines: { flex: 1, gap: spacing.sm, paddingTop: 4 },
  line: { height: 14, borderRadius: 7, backgroundColor: colors.surface },
});
