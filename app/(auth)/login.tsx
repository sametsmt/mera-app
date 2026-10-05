import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleSignInButton } from '@/components/AppleSignInButton';
import { Button } from '@/components/Button';
import {
  appleSignInSupported,
  signInWithApple,
  signInWithGoogle,
  socialAuthSupported,
  type SignInResult,
} from '@/lib/socialAuth';
import { colors, fontSize, radius, spacing } from '@/theme';

type Provider = 'google' | 'apple';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(provider: Provider, fn: () => Promise<SignInResult>) {
    if (busy) return;
    setBusy(provider);
    setError(null);
    try {
      await fn();
      // Başarıda AuthProvider oturumu algılar, yönlendirme otomatik olur.
      // İptalde hata gösterilmez.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Giriş yapılamadı. Lütfen tekrar deneyin.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
      ]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={styles.logo} accessibilityLabel="MERA logosu">
          <Text style={styles.logoText}>M</Text>
        </View>
        <Text style={styles.brand}>MERA</Text>
        <Text style={styles.slogan}>Türkiye'nin canlı hayvan pazarı</Text>
      </View>

      <View style={styles.actions}>
        {socialAuthSupported ? (
          <>
            <Button
              title="Google ile devam et"
              icon="logo-google"
              variant="outline"
              loading={busy === 'google'}
              disabled={busy !== null}
              onPress={() => run('google', signInWithGoogle)}
            />
            {appleSignInSupported ? (
              <AppleSignInButton
                disabled={busy !== null}
                onPress={() => run('apple', signInWithApple)}
              />
            ) : null}
          </>
        ) : (
          <Text style={styles.webNote}>Şimdilik mobil uygulamadan giriş yapabilirsiniz</Text>
        )}
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>

      <Text style={styles.legal}>
        Devam ederek{' '}
        <Text
          style={styles.link}
          accessibilityRole="link"
          // typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur.
          onPress={() => router.push('/legal/terms' as Href)}>
          Kullanım Koşulları
        </Text>{' '}
        ve{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={() => router.push('/legal/privacy' as Href)}>
          Gizlilik Politikası
        </Text>
        'nı kabul etmiş olursunuz.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', marginTop: spacing.xl },
  logo: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 48, fontWeight: '800', color: colors.white },
  brand: {
    marginTop: spacing.md,
    fontSize: fontSize.xl,
    fontWeight: '800',
    letterSpacing: 4,
    color: colors.primary,
  },
  slogan: { marginTop: spacing.sm, fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  actions: { gap: spacing.md, marginVertical: spacing.xl },
  webNote: { textAlign: 'center', fontSize: fontSize.md, color: colors.textMuted },
  error: { textAlign: 'center', fontSize: fontSize.sm, color: colors.danger },
  legal: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  link: { color: colors.primary, textDecorationLine: 'underline' },
});
