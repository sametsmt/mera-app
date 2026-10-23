import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { FormSection } from '@/components/listing/FormSection';
import { TextField } from '@/components/listing/TextField';
import { MAX_REPORT_NOTE, type ReportConfig } from '@/lib/moderation';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props<R extends string> = {
  config: ReportConfig<R>;
  visible: boolean;
  submitting: boolean;
  onSubmit: (reason: R, note: string) => void;
  onClose: () => void;
};

// Şikayet formu (ilan ya da konuşma; başlık, sebepler ve not kuralı config'ten): sebep seçimi + isteğe bağlı not
// ("Diğer" için not zorunlu). Gönderme işini çağıran yapar.
export function ReportSheet<R extends string>({ config, visible, submitting, onSubmit, onClose }: Props<R>) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<R | null>(null);
  const [note, setNote] = useState('');
  const [showError, setShowError] = useState(false);

  // Her açılışta form boş başlar.
  useEffect(() => {
    if (!visible) return;
    setReason(null);
    setNote('');
    setShowError(false);
  }, [visible]);

  const error = config.validate(reason, note);

  function submit() {
    if (error || !reason) {
      setShowError(true);
      return;
    }
    onSubmit(reason, note);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{config.title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <FormSection label="Sebep" required error={showError && !reason ? error ?? undefined : undefined}>
              <View style={styles.reasons}>
                {config.reasons.map((r) => {
                  const active = r.value === reason;
                  return (
                    <Pressable
                      key={r.value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      onPress={() => setReason(r.value)}
                      style={[styles.reason, active && styles.reasonActive]}>
                      <Ionicons
                        name={active ? 'radio-button-on' : 'radio-button-off'}
                        size={22}
                        color={active ? colors.primary : colors.textMuted}
                      />
                      <Text style={styles.reasonText}>{r.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </FormSection>

            <TextField
              label={reason === 'diger' ? 'Açıklama' : 'Not (isteğe bağlı)'}
              required={reason === 'diger'}
              value={note}
              onChangeText={setNote}
              placeholder="Sorunu kısaca anlatın"
              multiline
              maxLength={MAX_REPORT_NOTE}
              counter={{ current: note.length, max: MAX_REPORT_NOTE }}
              error={showError && reason ? error ?? undefined : undefined}
            />
          </ScrollView>

          <View style={styles.actions}>
            <Button title="Vazgeç" variant="outline" onPress={onClose} disabled={submitting} style={styles.flex} />
            <Button title="Gönder" onPress={submit} loading={submitting} style={styles.flex} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  body: { padding: spacing.md, gap: spacing.md },
  reasons: { gap: spacing.sm },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  reasonActive: { borderColor: colors.primary, backgroundColor: colors.surface },
  reasonText: { fontSize: fontSize.md, color: colors.text, flex: 1 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
});
