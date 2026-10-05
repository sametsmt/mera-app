import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { confirmAction } from '@/lib/confirm';
import { openSupportMail } from '@/lib/support';
import { signOutAll } from '@/lib/socialAuth';
import { useProfile } from '@/hooks/useProfile';
import { colors, fontSize, radius, spacing } from '@/theme';

const accountLabels = { bireysel: 'Bireysel', kurumsal: 'Kurumsal' } as const;

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, loading, error, reload, update } = useProfile();
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? '');
    setCity(profile.city ?? '');
    setDistrict(profile.district ?? '');
  }, [profile]);

  const dirty =
    !!profile &&
    (fullName.trim() !== (profile.full_name ?? '') ||
      city.trim() !== (profile.city ?? '') ||
      district.trim() !== (profile.district ?? ''));

  async function save() {
    setSaving(true);
    setMessage(null);
    const ok = await update({
      full_name: fullName.trim() || null,
      city: city.trim() || null,
      district: district.trim() || null,
    });
    setSaving(false);
    setMessage(
      ok
        ? { text: 'Profil güncellendi.', ok: true }
        : { text: 'Kaydedilemedi. Lütfen tekrar deneyin.', ok: false },
    );
  }

  async function logout() {
    const yes = await confirmAction({
      title: 'Çıkış Yap',
      message: 'Hesabınızdan çıkmak istediğinize emin misiniz?',
      confirmText: 'Çıkış Yap',
      destructive: true,
    });
    if (yes) await signOutAll();
  }

  if (loading && !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? 'Profil bulunamadı.'}</Text>
        <Button title="Tekrar Dene" variant="outline" onPress={reload} style={styles.retry} />
        <Button title="Çıkış Yap" variant="danger" onPress={logout} style={styles.retry} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets>
        <View style={styles.header}>
          <Avatar uri={profile.avatar_url} name={profile.full_name} />
          <Text style={styles.name} numberOfLines={1}>
            {profile.full_name || 'İsimsiz kullanıcı'}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{accountLabels[profile.account_type]}</Text>
          </View>
          {profile.city || profile.district ? (
            <Text style={styles.location}>
              {[profile.district, profile.city].filter(Boolean).join(', ')}
            </Text>
          ) : null}
        </View>

        <Button
          title="Favorilerim"
          icon="heart-outline"
          variant="outline"
          // typedRoutes tipleri dev server ile üretilir; yeni rota ilk başlatmaya kadar tipte yoktur.
          onPress={() => router.push('/favorites' as Href)}
        />
        <Button
          title="Engellediklerim"
          icon="ban-outline"
          variant="outline"
          // typedRoutes tipleri dev server ile üretilir; yeni rota ilk başlatmaya kadar tipte yoktur.
          onPress={() => router.push('/blocked-users' as Href)}
        />
        <Button
          title="İlanlarım"
          icon="list-outline"
          variant="outline"
          onPress={() => router.push('/my-listings')}
        />

        <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} autoComplete="name" />
        <Field label="İl" value={city} onChangeText={setCity} autoComplete="off" />
        <Field label="İlçe" value={district} onChangeText={setDistrict} autoComplete="off" />

        {message ? (
          <Text style={[styles.message, { color: message.ok ? colors.primary : colors.danger }]}>
            {message.text}
          </Text>
        ) : null}

        <Button title="Kaydet" onPress={save} loading={saving} disabled={!dirty} />
        <View style={styles.links}>
          <Text style={styles.linksTitle}>Yasal ve destek</Text>
          {/* typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur. */}
          <LinkRow label="Gizlilik Politikası" onPress={() => router.push('/legal/privacy' as Href)} />
          <LinkRow label="Kullanım Koşulları" onPress={() => router.push('/legal/terms' as Href)} />
          <LinkRow label="Bize ulaşın" onPress={openSupportMail} />
        </View>

        <Button title="Çıkış Yap" variant="danger" onPress={logout} style={styles.logout} />

        <View style={styles.danger}>
          <Text style={styles.dangerTitle}>Tehlikeli alan</Text>
          <Text style={styles.dangerText}>Hesabınızı ve tüm verilerinizi kalıcı olarak silebilirsiniz.</Text>
          <Button
            title="Hesabı sil"
            icon="trash-outline"
            variant="danger"
            // typedRoutes tipleri dev server ile üretilir; yeni rota ilk başlatmaya kadar tipte yoktur.
            onPress={() => router.push('/delete-account' as Href)}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.linkRow}>
      <Text style={styles.linkText}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  autoComplete: 'name' | 'off';
};

function Field({ label, value, onChangeText, autoComplete }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        autoComplete={autoComplete}
        autoCapitalize="words"
        maxLength={80}
        placeholderTextColor={colors.textMuted}
        returnKeyType="done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.background },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  name: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, maxWidth: '100%' },
  badge: {
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgeText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.primary },
  location: { fontSize: fontSize.sm, color: colors.textMuted },
  field: { gap: spacing.xs },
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
  message: { fontSize: fontSize.sm, textAlign: 'center' },
  error: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: spacing.md },
  logout: { marginTop: spacing.md },
  links: { marginTop: spacing.md, gap: spacing.xs },
  linksTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textMuted },
  linkRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  linkText: { fontSize: fontSize.md, color: colors.text },
  danger: {
    marginTop: spacing.xl,
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
  },
  dangerTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.danger },
  dangerText: { fontSize: fontSize.sm, color: colors.textMuted },
});
