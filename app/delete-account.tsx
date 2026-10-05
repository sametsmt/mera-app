import { Ionicons } from '@expo/vector-icons';
import { usePreventRemove } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import {
  AccountError,
  DELETE_STEP_LABELS,
  deleteMyAccount,
  isDeleteConfirmed,
  type DeleteStep,
} from '@/lib/account';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

export default function DeleteAccountScreen() {
  const router = useRouter();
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
        <View style={styles.warning}>
          <Ionicons name="warning-outline" size={40} color={colors.danger} />
          <Text style={styles.title}>Hesabı sil</Text>
          <Text style={styles.body}>
            Hesabın, ilanların, fotoğrafların, favorilerin ve engellerin kalıcı olarak silinir. Şikayet kayıtları
            güvenlik amacıyla saklanır.
          </Text>
          <Text style={styles.body}>Bu işlem geri alınamaz.</Text>
        </View>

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
          variant="dangerFilled"
          onPress={submit}
          loading={busy}
          disabled={!confirmed}
        />

        <Pressable
          onPress={() => router.back()}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Vazgeç"
          style={[styles.cancel, busy && { opacity: 0.55 }]}>
          <Text style={styles.cancelText}>Vazgeç</Text>
        </Pressable>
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
  warning: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  title: { fontSize: typeScale.heading, lineHeight: 30, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  body: { fontSize: fontSize.md, lineHeight: 22, color: colors.ink, textAlign: 'center' },
  field: { gap: spacing.xs, marginTop: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  progress: { fontSize: fontSize.sm, color: colors.inkMuted, textAlign: 'center' },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: fontSize.md, fontWeight: '600', color: colors.primary },
});
