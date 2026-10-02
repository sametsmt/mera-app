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
  onAnchorLayout?: (e: LayoutChangeEvent) => void;
};

export function TextField({ label, required, error, hint, suffix, counter, onAnchorLayout, multiline, ...input }: Props) {
  return (
    <FormSection label={label} required={required} error={error} hint={hint} onLayout={onAnchorLayout}>
      <View style={[styles.box, error ? styles.boxError : null]}>
        <TextInput
          {...input}
          multiline={multiline}
          style={[styles.input, multiline && styles.multiline]}
          placeholderTextColor={colors.textMuted}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {counter ? (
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
  boxError: { borderColor: colors.danger },
  input: { flex: 1, minHeight: 52, fontSize: fontSize.md, color: colors.text },
  multiline: { minHeight: 120, paddingTop: spacing.md, paddingBottom: spacing.md },
  suffix: { marginLeft: spacing.sm, fontSize: fontSize.md, color: colors.textMuted, fontWeight: '600' },
  counter: { alignSelf: 'flex-end', fontSize: fontSize.sm, color: colors.textMuted },
});
