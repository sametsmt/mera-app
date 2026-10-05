import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

type Option<T> = { value: T; label: string };

type Props<T extends string | number> = {
  options: Option<T>[];
  selected: T | null;
  onSelect: (value: T | null) => void;
  allowClear?: boolean;
  // 'segment': tek satır, eşit genişlikli seçenekler (ör. cinsiyet). Seçim mantığı aynıdır.
  variant?: 'chips' | 'segment';
};

// Yalnızca ilan formunda kullanılır (kategori, hayvan sınıfı, cinsiyet).
export function ChipGroup<T extends string | number>({
  options,
  selected,
  onSelect,
  allowClear,
  variant = 'chips',
}: Props<T>) {
  const segment = variant === 'segment';
  return (
    <View style={[styles.row, segment && styles.rowSegment]}>
      {options.map((o) => {
        const active = o.value === selected;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(active && allowClear ? null : o.value)}
            style={[
              styles.chip,
              segment && styles.chipSegment,
              active && (segment ? styles.chipSegmentActive : styles.chipActive),
            ]}>
            <Text style={[styles.text, active && (segment ? styles.textSegmentActive : styles.textActive)]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rowSegment: { flexWrap: 'nowrap' },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSegment: { flex: 1, alignItems: 'center', borderRadius: radius.md, paddingHorizontal: spacing.sm },
  chipSegmentActive: { backgroundColor: colors.softGreen, borderColor: colors.softGreen },
  text: { fontSize: fontSize.md, color: colors.ink },
  textActive: { color: colors.white, fontWeight: '600' },
  textSegmentActive: { color: colors.headlineOnLight, fontWeight: '700' },
});
