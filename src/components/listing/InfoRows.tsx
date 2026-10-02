import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

export type InfoItem = { label: string; value: string | null | undefined };

// Boş alanlar gösterilmez.
export function InfoRows({ items }: { items: InfoItem[] }) {
  const rows = items.filter((i) => i.value != null && i.value !== '');
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.label} style={[styles.row, i < rows.length - 1 && styles.divider]}>
          <Text style={styles.label}>{r.label}</Text>
          <Text style={styles.value}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { fontSize: fontSize.md, color: colors.textMuted },
  value: { flexShrink: 1, fontSize: fontSize.md, fontWeight: '600', color: colors.text, textAlign: 'right' },
});
