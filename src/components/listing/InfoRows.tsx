import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

export type InfoItem = { label: string; value: string | null | undefined };

// Beyaz kart içinde iki sütun: etiket soluk, değer sola yaslı. Boş alanlar gösterilmez.
export function InfoRows({ items }: { items: InfoItem[] }) {
  const rows = items.filter((i) => i.value != null && i.value !== '');
  return (
    <View style={styles.card}>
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
  card: {
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  label: { width: '38%', fontSize: fontSize.md, color: colors.inkMuted },
  value: { flex: 1, fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
});
