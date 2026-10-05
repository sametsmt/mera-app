import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

// outlinePrimary: beyaz zemin, yeşil kenarlık ve metin. muted: gri dolu (pasif görünümlü, ör. "Mesaj Gönder").
// dangerFilled: kırmızı dolu (yıkıcı onay düğmesi; pasifken soluk kırmızı).
type Variant = 'primary' | 'outline' | 'dark' | 'danger' | 'outlinePrimary' | 'muted' | 'dangerFilled';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

const palette: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
  dark: { bg: colors.black, fg: colors.white, border: colors.black },
  outline: { bg: colors.white, fg: colors.text, border: colors.border },
  danger: { bg: colors.white, fg: colors.danger, border: colors.danger },
  outlinePrimary: { bg: colors.white, fg: colors.primary, border: colors.primary },
  muted: { bg: colors.line, fg: colors.inkMuted, border: colors.line },
  dangerFilled: { bg: colors.danger, fg: colors.white, border: colors.danger },
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: Props) {
  const p = palette[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: p.bg, borderColor: p.border },
        pressed && { opacity: 0.85 },
        // muted zaten soluk bir görünümdür; ayrıca saydamlaştırılmaz.
        inactive && variant !== 'muted' && { opacity: 0.55 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={p.fg} style={styles.icon} /> : null}
          <Text style={[styles.label, { color: p.fg }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { marginRight: spacing.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
});
