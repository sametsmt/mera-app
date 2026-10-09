import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { LocationGateError } from '@/components/location/LocationGateError';
import { signOutAll } from '@/lib/socialAuth';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { FavoritesProvider } from '@/providers/FavoritesProvider';
import { LocationProvider, useLocation } from '@/providers/LocationProvider';
import { OnboardingProvider, useOnboarding } from '@/providers/OnboardingProvider';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { session, loading } = useAuth();
  const { ready: onboardingReady } = useOnboarding();
  // Oturumsuz kullanıcıda tanıtım bayrağı okunana kadar (en fazla ~1,5 sn) splash açık kalır; oturum varsa beklenmez.
  // Oturumlu kullanıcıda profil konumu okunana kadar da (en çok ~8 sn) splash açık kalır.
  const location = useLocation();
  const waiting = loading || (!session && !onboardingReady) || (!!session && location.status === 'loading');

  useEffect(() => {
    if (!waiting) SplashScreen.hideAsync().catch(() => {});
  }, [waiting]);

  // Oturum kontrolü (ve gerekirse bayrak okuması) bitene kadar splash açık kalır; hiçbir ekran render edilmez.
  if (waiting) return null;

  // Konum okunamadıysa uygulama ekranlarına geçilmez (konum zorunlu); yeniden dene ya da çıkış yap.
  if (session && location.status === 'error') {
    return <LocationGateError onRetry={() => location.refresh()} onSignOut={() => signOutAll()} />;
  }

  // Oturumlu ama geçerli konumu olmayan (yeni ve eski serbest metin konumlu) kullanıcı konum ekranına düşer.
  const needsLocation = !!session && !location.hasLocation;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Tüm Stack ekranlarında geri düğmesi yalnızca ok (önceki ekran adı yazılmaz). Yalnızca iOS'ta etkili.
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Protected guard={!!session && !needsLocation}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="listing/[id]"
          options={{ headerShown: true, title: 'İlan Detayı', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="listing/edit/[id]"
          options={{ headerShown: true, title: 'İlanı Düzenle', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="favorites"
          options={{ headerShown: true, title: 'Favorilerim', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="nearby"
          options={{ headerShown: true, title: 'Sana Yakın İlanlar', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="notifications"
          options={{ headerShown: true, title: 'Bildirimler', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="delete-account"
          options={{ headerShown: true, title: 'Hesabı Sil', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="blocked-users"
          options={{ headerShown: true, title: 'Engellediklerim', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="my-listings"
          options={{ headerShown: true, title: 'İlanlarım', headerShadowVisible: false }}
        />
      </Stack.Protected>
      <Stack.Protected guard={needsLocation}>
        <Stack.Screen name="location-setup" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Yasal ekranlar koruma gruplarının dışında: oturum açıkken de kapalıyken de açılır. */}
      <Stack.Screen
        name="legal/terms"
        options={{ headerShown: true, title: 'Kullanım Koşulları', headerShadowVisible: false }}
      />
      <Stack.Screen
        name="legal/privacy"
        options={{ headerShown: true, title: 'Gizlilik Politikası', headerShadowVisible: false }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <FavoritesProvider>
        <OnboardingProvider>
          <LocationProvider>
            <RootNavigator />
          </LocationProvider>
        </OnboardingProvider>
      </FavoritesProvider>
    </AuthProvider>
  );
}
