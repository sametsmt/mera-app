import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { FavoritesProvider } from '@/providers/FavoritesProvider';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { session, loading } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  // Oturum kontrolü bitene kadar splash açık kalır; hiçbir ekran render edilmez.
  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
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
        <RootNavigator />
      </FavoritesProvider>
    </AuthProvider>
  );
}
