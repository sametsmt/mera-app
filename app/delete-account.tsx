import { usePreventRemove } from '@react-navigation/native';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import {
  AccountError,
  DELETE_STEP_LABELS,
  deleteMyAccount,
  isDeleteConfirmed,
  type DeleteStep,
} from '@/lib/account';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, radius, spacing } from '@/theme';

export default function DeleteAccountScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<DeleteStep | null>(null);

  const confirmed = isDeleteConfirmed(confirmText);

  // İşlem sürerken ekrandan çıkış (geri düğmesi, kaydırma) engellenir; hata olunca busy kalkar, kilit de kalkar.
  usePreventRemove(busy, () => {});

  async function submit() {
    if (busy || !confirmed || !userId) return;
    setBusy(true);
    try {
      await deleteMyAccount(userId, setStep);
      // Başarıda oturum kapanır; yönlendirme (giriş ekranı) AuthProvider ile otomatik olur.
    } catch (e) {
      Alert.alert(
        'Hesap silinemedi',
        e instanceof AccountError ? e.message : 'Bir sorun oluştu. Lütfen tekrar deneyin.',
      );
      setBusy(false);
      setStep(null);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <Text style={styles.title}>Hesabınızı silmek üzeresiniz</Text>
        <Text style={styles.body}>
          Hesabınız, ilanlarınız, fotoğraflarınız, favorileriniz ve engelleriniz kalıcı olarak silinir. Bu işlem geri
          alınamaz.
        </Text>
        <Text style={styles.body}>Şikayet kayıtları güvenlik amacıyla saklanır.</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Onaylamak için SİL yazın</Text>
          <TextInput
            style={styles.input}
            value={confirmText}
            onChangeText={setConfirmText}
            editable={!busy}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="SİL"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            accessibilityLabel="Onaylamak için SİL yazın"
          />
        </View>

        {busy && step ? <Text style={styles.progress}>{DELETE_STEP_LABELS[step]}</Text> : null}

        <Button
          title="Hesabımı kalıcı olarak sil"
          icon="trash-outline"
          variant="danger"
          onPress={submit}
          loading={busy}
          disabled={!confirmed}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.danger },
  body: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
  field: { gap: spacing.xs, marginTop: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textMuted },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    backgroundColor: colors.white,
  },
  progress: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center' },
});
