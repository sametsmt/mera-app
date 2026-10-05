import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  // compact: anahtar solda, etiket sağda, satır içi (ör. fiyat kutusunun yanında).
  compact?: boolean;
};

// Yalnızca ilan formunda kullanılır.
export function SwitchRow({ label, value, onChange, compact }: Props) {
  const toggle = (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.primary, false: colors.line }}
      accessibilityLabel={label}
    />
  );
  if (compact) {
    return (
      <View style={styles.compact}>
        {toggle}
        <Text style={styles.compactLabel}>{label}</Text>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {toggle}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  label: { flex: 1, fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
  compact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  compactLabel: { flexShrink: 1, fontSize: fontSize.sm, color: colors.ink },
});
