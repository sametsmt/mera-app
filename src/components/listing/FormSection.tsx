import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  // 'form': ilan formu görünümü (koyu ve kalın etiket). Varsayılan görünüm filtre paneli ve şikayet sayfası için aynı kalır.
  variant?: 'default' | 'form';
  onLayout?: (e: LayoutChangeEvent) => void;
  children: ReactNode;
};

export function FormSection({ label, required, error, hint, variant = 'default', onLayout, children }: Props) {
  return (
    <View style={styles.section} onLayout={onLayout}>
      <Text style={[styles.label, variant === 'form' && styles.labelForm]}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
      {hint && !error ? <Text style={[styles.hint, variant === 'form' && styles.hintForm]}>{hint}</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textMuted },
  labelForm: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  hintForm: { color: colors.inkMuted },
  required: { color: colors.danger },
  hint: { fontSize: fontSize.sm, color: colors.textMuted },
  error: { fontSize: fontSize.sm, color: colors.danger },
});
