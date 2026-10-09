import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { AnimatedSplash } from '@/components/AnimatedSplash';
import { LocationGateError } from '@/components/location/LocationGateError';
import { signOutAll } from '@/lib/socialAuth';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { FavoritesProvider } from '@/providers/FavoritesProvider';
import { LocationProvider, useLocation } from '@/providers/LocationProvider';
import { MessagingProvider } from '@/providers/MessagingProvider';
import { OnboardingProvider, useOnboarding } from '@/providers/OnboardingProvider';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { session, loading } = useAuth();
  const { ready: onboardingReady } = useOnboarding();
  // Oturumsuz kullanıcıda tanıtım bayrağı okunana kadar (en fazla ~1,5 sn) splash açık kalır; oturum varsa beklenmez.
  // Oturumlu kullanıcıda profil konumu okunana kadar da (en çok ~8 sn) splash açık kalır.
  const location = useLocation();
  const waiting = loading || (!session && !onboardingReady) || (!!session && location.status === 'loading');

  // Açılış animasyonu örtüsü: veri arkada yüklenirken oynar. "Hareketi azalt" açıksa hiç çizilmez; native splash
  // eskisi gibi veri hazır olunca kapanır. Örtü varken native splash örtünün ilk çiziminde kapanır.
  const reduceMotion = useReducedMotion();
  const [splashDone, setSplashDone] = useState(false);
  const showSplash = !reduceMotion && !splashDone;
  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    if (reduceMotion && !waiting) hideNativeSplash();
  }, [reduceMotion, waiting, hideNativeSplash]);

  // Güvenlik: örtü hiç çizilemezse (ilk onLayout gelmezse) native splash sonsuza kadar açık kalmasın.
  useEffect(() => {
    if (!showSplash) return;
    const t = setTimeout(hideNativeSplash, 3000);
    return () => clearTimeout(t);
  }, [showSplash, hideNativeSplash]);

  // Örtü her dalda fragment'in 2. çocuğu: yer değiştirmediği için yeniden bağlanıp animasyon baştan başlamaz.
  const splash = showSplash ? <AnimatedSplash ready={!waiting} onShown={hideNativeSplash} onFinish={finishSplash} /> : null;

  // Oturum kontrolü (ve gerekirse bayrak okuması) bitene kadar hiçbir ekran render edilmez (örtü ya da native splash görünür).
  if (waiting) return <>{null}{splash}</>;

  // Konum okunamadıysa uygulama ekranlarına geçilmez (konum zorunlu); yeniden dene ya da çıkış yap.
  if (session && location.status === 'error') {
    return (
      <>
        <LocationGateError onRetry={() => location.refresh()} onSignOut={() => signOutAll()} />
        {splash}
      </>
    );
  }

  // Oturumlu ama geçerli konumu olmayan (yeni ve eski serbest metin konumlu) kullanıcı konum ekranına düşer.
  const needsLocation = !!session && !location.hasLocation;

  return (
    <>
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
          name="chat/[id]"
          options={{ headerShown: true, title: 'Sohbet', headerShadowVisible: false }}
        />
        <Stack.Screen
          name="settings"
          options={{ headerShown: true, title: 'Ayarlar', headerShadowVisible: false }}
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
    {splash}
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <FavoritesProvider>
        <OnboardingProvider>
          <LocationProvider>
            <MessagingProvider>
              <RootNavigator />
            </MessagingProvider>
          </LocationProvider>
        </OnboardingProvider>
      </FavoritesProvider>
    </AuthProvider>
  );
}
