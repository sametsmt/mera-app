import { StyleSheet, Text, TextInput, View, type LayoutChangeEvent, type TextInputProps } from 'react-native';

import { FormSection } from '@/components/listing/FormSection';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  suffix?: string;
  counter?: { current: number; max: number };
  // 'form': ilan formu görünümü (ince çizgili kutu, sayaç kutunun içinde sağ altta). Varsayılan değişmez.
  variant?: 'default' | 'form';
  onAnchorLayout?: (e: LayoutChangeEvent) => void;
};

export function TextField({
  label,
  required,
  error,
  hint,
  suffix,
  counter,
  variant = 'default',
  onAnchorLayout,
  multiline,
  ...input
}: Props) {
  const form = variant === 'form';
  return (
    <FormSection label={label} required={required} error={error} hint={hint} variant={variant} onLayout={onAnchorLayout}>
      <View style={[styles.box, form && styles.boxForm, error ? styles.boxError : null]}>
        <TextInput
          {...input}
          multiline={multiline}
          style={[styles.input, form && styles.inputForm, multiline && styles.multiline, multiline && form && styles.multilineForm]}
          placeholderTextColor={form ? colors.inkMuted : colors.textMuted}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        {form && counter ? (
          <Text style={styles.counterInside}>
            {counter.current}/{counter.max}
          </Text>
        ) : null}
      </View>
      {!form && counter ? (
        <Text style={styles.counter}>
          {counter.current}/{counter.max}
        </Text>
      ) : null}
    </FormSection>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
  },
  boxForm: { borderColor: colors.line, backgroundColor: colors.card },
  boxError: { borderColor: colors.danger },
  input: { flex: 1, minHeight: 52, fontSize: fontSize.md, color: colors.text },
  inputForm: { color: colors.ink },
  multiline: { minHeight: 120, paddingTop: spacing.md, paddingBottom: spacing.md },
  multilineForm: { paddingBottom: spacing.lg + spacing.sm },
  counterInside: { position: 'absolute', right: spacing.md, bottom: spacing.sm, fontSize: fontSize.sm, color: colors.inkMuted },
  suffix: { marginLeft: spacing.sm, fontSize: fontSize.md, color: colors.textMuted, fontWeight: '600' },
  counter: { alignSelf: 'flex-end', fontSize: fontSize.sm, color: colors.textMuted },
});
