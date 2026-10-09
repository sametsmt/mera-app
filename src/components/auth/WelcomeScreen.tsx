import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleSignInButton } from '@/components/AppleSignInButton';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Button } from '@/components/Button';
import { ONBOARDING_IMAGES, TEMP_ART_EMOJI } from '@/constants/onboardingImages';
import {
  appleSignInSupported,
  signInWithApple,
  signInWithGoogle,
  socialAuthSupported,
  type SignInResult,
} from '@/lib/socialAuth';
import { colors, fontSize, spacing } from '@/theme';

type Provider = 'google' | 'apple';

// Hoş geldin / giriş ekranı. Giriş mantığı (run, busy, error, düğmeler) eski login.tsx'ten birebir taşındı;
// yalnızca görünüm yenilendi.
export function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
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

  const image = ONBOARDING_IMAGES.welcome;
  const circle = Math.min(width * 0.68, 280);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
      ]}
      keyboardShouldPersistTaps="handled">
      <StatusBar style="dark" />

      <View style={styles.hero}>
        <BrandLogo tone="onLight" size="md" showSlogan={false} />
        <View
          style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2 }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {image ? (
            <Image source={image} style={styles.circleImage} resizeMode="cover" accessible={false} />
          ) : (
            <>
              <Text style={[styles.emoji, styles.emojiCenter]}>{TEMP_ART_EMOJI.welcome.center}</Text>
              <Text style={[styles.emoji, styles.emojiLeft]}>{TEMP_ART_EMOJI.welcome.left}</Text>
              <Text style={[styles.emoji, styles.emojiRight]}>{TEMP_ART_EMOJI.welcome.right}</Text>
            </>
          )}
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>MERA'ya hoş geldin!</Text>
        <Text style={styles.subtitle}>Güvenli, kolay ve hızlı bir şekilde alım satıma başla.</Text>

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
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.warmWhite },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  hero: { alignItems: 'center', gap: spacing.lg },
  circle: {
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  circleImage: { width: '100%', height: '100%' },
  emoji: { position: 'absolute', textAlign: 'center' },
  emojiCenter: { fontSize: 110 },
  emojiLeft: { fontSize: 64, left: '10%', bottom: '14%' },
  emojiRight: { fontSize: 56, right: '10%', bottom: '14%' },
  body: { gap: spacing.sm },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: fontSize.md, lineHeight: 22, color: colors.textMuted },
  actions: { gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.sm },
  webNote: { textAlign: 'center', fontSize: fontSize.md, color: colors.textMuted },
  error: { textAlign: 'center', fontSize: fontSize.sm, color: colors.danger },
  legal: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  link: { color: colors.primary, textDecorationLine: 'underline' },
});
