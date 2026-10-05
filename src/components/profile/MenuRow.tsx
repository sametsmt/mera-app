import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  // danger: kırmızı kenarlıklı tek başına satır (ör. "Hesabı sil").
  tone?: 'default' | 'danger';
  style?: ViewStyle;
};

// Soldaki simge, etiket ve sağdaki okla dokunulabilir satır.
export function MenuRow({ icon, label, onPress, tone = 'default', style }: RowProps) {
  const danger = tone === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, danger && styles.rowDanger, pressed && { opacity: 0.85 }, style]}>
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.primary} />
      <Text style={[styles.label, danger && { color: colors.danger, fontWeight: '600' }]} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={20} color={danger ? colors.danger : colors.inkMuted} />
    </Pressable>
  );
}

// Satırları beyaz kart içinde ince ayraçlarla gruplar.
export function MenuCard({ children }: { children: React.ReactNode[] | React.ReactNode }) {
  const items = Array.isArray(children) ? children : [children];
  return (
    <View style={styles.card}>
      {items.map((child, i) => (
        <View key={i} style={i < items.length - 1 && styles.divider}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  rowDanger: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  label: { flex: 1, fontSize: fontSize.md, color: colors.ink },
});
