import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { digitsOnly, formatPhone } from '@/lib/listingForm';
import {
  EMPTY_PHONE_SETTINGS,
  PhoneSettingsError,
  fetchPhoneSettings,
  savePhoneSettings,
  type PhoneSettings,
} from '@/lib/phoneSettings';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready' };

// Ayarlar: telefon numaram + "ilanlarımda göster" anahtarı; "Görünüm (koyu mod)" yakında (tıklanamaz).
// Numara doğrulanmaz (SMS yok). Açıksa tüm ilanlarda görünür; ilan başına kapatma şimdilik yok.
export default function SettingsScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [saved, setSaved] = useState<PhoneSettings>(EMPTY_PHONE_SETTINGS);
  const [phone, setPhone] = useState('');
  const [showPhone, setShowPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setState({ kind: 'loading' });
    try {
      const s = await fetchPhoneSettings(userId);
      setSaved(s);
      setPhone(s.phone);
      setShowPhone(s.showPhone);
      setState({ kind: 'ready' });
    } catch {
      setState({ kind: 'error' });
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = digitsOnly(phone) !== saved.phone || showPhone !== saved.showPhone;

  async function save() {
    if (!userId || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await savePhoneSettings(userId, { phone, showPhone });
      setSaved(next);
      setPhone(next.phone);
      setShowPhone(next.showPhone);
      setMessage({ text: 'Kaydedildi.', ok: true });
    } catch (e) {
      setMessage({
        text: e instanceof PhoneSettingsError ? e.message : 'Numaran kaydedilemedi. Tekrar dene.',
        ok: false,
      });
    } finally {
      setSaving(false);
    }
  }

  if (state.kind === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Ayarlar yüklenemedi. Tekrar dene.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={load} style={styles.retry} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Telefon numaram</Text>
          <View style={styles.inputBox}>
            <Ionicons name="call-outline" size={18} color={colors.inkMuted} />
            <TextInput
              style={styles.input}
              value={formatPhone(phone)}
              onChangeText={(t) => {
                setMessage(null);
                const d = digitsOnly(t).slice(0, 11);
                setPhone(d);
                // Numara temizlenince gösterim de kapanır (numarasız gösterilemez).
                if (d.length === 0) setShowPhone(false);
              }}
              placeholder="05xx xxx xx xx"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={14}
              accessibilityLabel="Telefon numaram"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchLabel}>İlanlarımda göster</Text>
              <Text style={styles.switchSub}>Açıksa tüm ilanlarında görünür.</Text>
            </View>
            <Switch
              value={showPhone}
              onValueChange={(v) => {
                setMessage(null);
                setShowPhone(v);
              }}
              disabled={digitsOnly(phone).length === 0}
              trackColor={{ true: colors.primary }}
              accessibilityLabel="Telefon numaramı ilanlarımda göster"
            />
          </View>

          {message ? (
            <Text style={[styles.message, { color: message.ok ? colors.primary : colors.danger }]}>
              {message.text}
            </Text>
          ) : null}
          <Button title="Kaydet" onPress={save} loading={saving} disabled={!dirty} />
        </View>

        <View style={styles.card}>
          <View
            style={styles.disabledRow}
            accessible
            accessibilityRole="text"
            accessibilityLabel="Görünüm, koyu mod, yakında"
            accessibilityState={{ disabled: true }}>
            <Ionicons name="moon-outline" size={22} color={colors.inkMuted} />
            <Text style={styles.disabledLabel}>Görünüm (koyu mod)</Text>
            <View style={styles.soon}>
              <Text style={styles.soonText}>Yakında</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  error: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: spacing.md },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  card: {
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sectionTitle: { fontSize: typeScale.body, fontWeight: '700', color: colors.ink },
  inputBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  input: { flex: 1, fontSize: fontSize.md, color: colors.ink, paddingVertical: spacing.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1, gap: 2 },
  switchLabel: { fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
  switchSub: { fontSize: typeScale.caption, color: colors.inkMuted },
  message: { fontSize: fontSize.sm, textAlign: 'center' },
  disabledRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: 0.7 },
  disabledLabel: { flex: 1, fontSize: fontSize.md, fontWeight: '500', color: colors.ink },
  soon: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  soonText: { fontSize: typeScale.caption, fontWeight: '600', color: colors.inkMuted },
});
