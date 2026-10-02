import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = { label: string; value: boolean; onChange: (v: boolean) => void };

export function SwitchRow({ label, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  label: { flex: 1, fontSize: fontSize.md, color: colors.text },
});
