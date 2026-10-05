import { Tabs, router } from 'expo-router';

import { MeraTabBar } from '@/components/navigation/MeraTabBar';
import { TabsBackButton } from '@/components/navigation/TabsBackButton';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      // Varsayılan "ilk sekmeye dön" yerine geçmiş: İlan Ver'in geri oku ve Android donanım geri tuşu bir önceki
      // sekmeye döner (geçmişte yalnızca tek sekme varsa uygulama kapanır). Android'de denenmedi.
      backBehavior="history"
      tabBar={(props) => <MeraTabBar {...props} />}
      screenOptions={{
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Ana Sayfa', headerShown: false }} />
      <Tabs.Screen
        name="post"
        options={({ navigation }) => ({
          title: 'İlan Ver',
          headerTitleAlign: 'center',
          headerLeft: () => (
            <TabsBackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : router.navigate('/'))} />
          ),
        })}
      />
      {/* Mesajlar henüz çubukta görünmez; dosya ve rota durur (href: null ile gizli). */}
      <Tabs.Screen name="messages" options={{ title: 'Mesajlar', href: null }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
