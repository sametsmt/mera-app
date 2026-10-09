import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { LocationPicker } from '@/components/location/LocationPicker';
import { AvatarPicker } from '@/components/profile/AvatarPicker';
import { MenuCard, MenuRow } from '@/components/profile/MenuRow';
import { confirmAction } from '@/lib/confirm';
import { openSupportMail } from '@/lib/support';
import { signOutAll } from '@/lib/socialAuth';
import { useProfile } from '@/hooks/useProfile';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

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
          <AvatarPicker
            userId={profile.id}
            uri={profile.avatar_url}
            name={profile.full_name}
            onSaveUrl={(url) => update({ avatar_url: url })}
          />
          <Text style={styles.name} numberOfLines={1}>
            {profile.full_name || 'İsimsiz kullanıcı'}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{accountLabels[profile.account_type]}</Text>
          </View>
        </View>

        <View style={styles.form}>
          <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} autoComplete="name" />
          {/* İl → ilçe seçici; il değişince ilçe sıfırlanır. Kaydet mantığı (dirty, save) değişmedi. */}
          <LocationPicker
            variant="row"
            city={city}
            district={district}
            onChange={(next) => {
              setCity(next.city);
              setDistrict(next.district);
            }}
          />
        </View>

        {message ? (
          <Text style={[styles.message, { color: message.ok ? colors.primary : colors.danger }]}>
            {message.text}
          </Text>
        ) : null}

        <Button title="Kaydet" onPress={save} loading={saving} disabled={!dirty} />

        <MenuCard>
          {/* typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur. */}
          <MenuRow icon="heart-outline" label="Favorilerim" onPress={() => router.push('/favorites' as Href)} />
          <MenuRow icon="ban-outline" label="Engellediklerim" onPress={() => router.push('/blocked-users' as Href)} />
          <MenuRow icon="settings-outline" label="Ayarlar" onPress={() => router.push('/settings' as Href)} />
        </MenuCard>

        <Text style={styles.sectionTitle}>Yasal ve destek</Text>
        <MenuCard>
          <MenuRow
            icon="shield-checkmark-outline"
            label="Gizlilik Politikası"
            onPress={() => router.push('/legal/privacy' as Href)}
          />
          <MenuRow
            icon="document-text-outline"
            label="Kullanım Koşulları"
            onPress={() => router.push('/legal/terms' as Href)}
          />
          <MenuRow icon="mail-outline" label="Bize ulaşın" onPress={openSupportMail} />
        </MenuCard>

        <Button title="Çıkış Yap" variant="outlinePrimary" onPress={logout} style={styles.logout} />

        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Tehlikeli alan</Text>
          <MenuRow
            icon="trash-outline"
            label="Hesabı sil"
            tone="danger"
            onPress={() => router.push('/delete-account' as Href)}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  autoComplete: 'name' | 'off';
  // Süs simgesi (yalnızca görünüm); alan düz metin kutusu olarak kalır, seçici değildir.
  icon?: keyof typeof Ionicons.glyphMap;
};

function Field({ label, value, onChangeText, autoComplete, icon }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputBox}>
        {icon ? <Ionicons name={icon} size={18} color={colors.inkMuted} /> : null}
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
  header: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  name: { fontSize: typeScale.heading, fontWeight: '700', color: colors.ink, maxWidth: '100%' },
  badge: {
    backgroundColor: 'rgba(226, 167, 46, 0.18)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgeText: { fontSize: fontSize.sm, fontWeight: '600', color: '#8A6410' },
  form: { gap: spacing.sm + 4 },
  // Etiket solda, kutu sağda.
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { width: 76, fontSize: fontSize.sm + 1, fontWeight: '600', color: colors.ink },
  inputBox: {
    flex: 1,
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
  message: { fontSize: fontSize.sm, textAlign: 'center' },
  error: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: spacing.md },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginTop: spacing.sm },
  logout: { marginTop: spacing.xs },
  dangerZone: { marginTop: spacing.md, gap: spacing.sm },
  dangerTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.danger },
});
