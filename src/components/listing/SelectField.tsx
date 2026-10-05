import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { FormSection } from '@/components/listing/FormSection';
import { colors, fontSize, radius, spacing } from '@/theme';
import type { LayoutChangeEvent } from 'react-native';

type Props = {
  label: string;
  value: string | null;
  placeholder: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  // 'form': ilan formu görünümü. Varsayılan (filtre paneli) değişmez.
  variant?: 'default' | 'form';
  onPress: () => void;
  onAnchorLayout?: (e: LayoutChangeEvent) => void;
};

export function SelectField({
  label,
  value,
  placeholder,
  required,
  error,
  disabled,
  variant = 'default',
  onPress,
  onAnchorLayout,
}: Props) {
  const form = variant === 'form';
  return (
    <FormSection label={label} required={required} error={error} variant={variant} onLayout={onAnchorLayout}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={disabled}
        style={[styles.box, form && styles.boxForm, error ? styles.boxError : null, disabled && { opacity: 0.55 }]}>
        <Text style={[styles.text, !value && styles.placeholder]} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
      </Pressable>
    </FormSection>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
  },
  boxForm: { borderColor: colors.line, backgroundColor: colors.card },
  boxError: { borderColor: colors.danger },
  text: { flex: 1, fontSize: fontSize.md, color: colors.text },
  placeholder: { color: colors.textMuted },
});
