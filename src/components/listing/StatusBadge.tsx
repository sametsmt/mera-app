import { StyleSheet, Text, View } from 'react-native';

import { STATUS_LABELS, type DisplayStatus } from '@/lib/listingStatus';
import { colors, fontSize, radius, spacing } from '@/theme';

const TONES: Record<DisplayStatus, { fg: string; bg: string }> = {
  active: { fg: colors.primary, bg: '#E8F3E9' },
  expired: { fg: colors.danger, bg: '#FBEAEA' },
  sold: { fg: '#8A6410', bg: '#FBF1D9' },
  removed: { fg: colors.textMuted, bg: colors.surface },
  pending: { fg: '#8A6410', bg: '#FBF1D9' },
  rejected: { fg: colors.danger, bg: '#FBEAEA' },
};

// solid: yayındaki ilan için dolu yeşil çip (yalnızca detay ekranı kullanır); varsayılan görünüm değişmez.
export function StatusBadge({ status, solid }: { status: DisplayStatus; solid?: boolean }) {
  const tone = solid && status === 'active' ? { fg: colors.white, bg: colors.primary } : TONES[status];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
  },
  text: { fontSize: fontSize.sm - 1, fontWeight: '700' },
});
