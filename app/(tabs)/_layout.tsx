import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';

import { colors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const tab = (title: string, active: IconName, inactive: IconName) => ({
  title,
  tabBarIcon: ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ ...tab('Ana Sayfa', 'home', 'home-outline'), headerShown: false }} />
      <Tabs.Screen name="post" options={tab('İlan Ver', 'add-circle', 'add-circle-outline')} />
      <Tabs.Screen name="messages" options={tab('Mesajlar', 'chatbubbles', 'chatbubbles-outline')} />
      <Tabs.Screen name="profile" options={tab('Profil', 'person', 'person-outline')} />
    </Tabs>
  );
}
