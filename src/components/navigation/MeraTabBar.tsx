import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { UnreadBadge } from '@/components/messages/UnreadBadge';
import { useMessaging } from '@/providers/MessagingProvider';
import { colors, spacing } from '@/theme';

const BAR_HEIGHT = 64;
// Ortadaki düğmenin çubuğun üst kenarından yukarı taşan kısmı. Dış kap bu payı da kapsar: taşan düğme kabın
// sınırları içinde kaldığı için dokunma alanı bozulmaz (sınır dışı dokunma Android'de çalışmaz).
export const TAB_BAR_PROTRUSION = 28;
const PROTRUSION = TAB_BAR_PROTRUSION;
const FAB_SIZE = 60;

// Çubukta görünecek rotalar ve sırası (ortada İlan Ver). Görünürlük burada açık listeyle belirlenir.
const VISIBLE = ['index', 'messages', 'post', 'my-listings', 'profile'] as const;

// Normal (orta düğme olmayan) sekmeler: etiket ve simge çifti (pasif / aktif).
const CELLS = {
  index: { label: 'Ana Sayfa', icon: 'home-outline', iconFocused: 'home' },
  messages: { label: 'Mesajlar', icon: 'chatbubble-outline', iconFocused: 'chatbubble' },
  'my-listings': { label: 'İlanlarım', icon: 'list-outline', iconFocused: 'list' },
  profile: { label: 'Profil', icon: 'person-outline', iconFocused: 'person' },
} as const;

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

// Beş öğeli alt çubuk: Ana Sayfa, Mesajlar, ortada büyük yeşil "+" (İlan Ver), İlanlarım, Profil. Hücreler eşit genişlikte.
// İlan Ver odaktayken ve klavye açıkken çubuk gizlenir.
export function MeraTabBar({ state, navigation, insets }: BottomTabBarProps) {
  const keyboardVisible = useKeyboardVisible();
  const { unreadCount } = useMessaging();
  const focusedName = state.routes[state.index]?.name;
  if (keyboardVisible || focusedName === 'post') return null;

  const bottomPad = Math.max(insets.bottom, spacing.sm);

  function press(route: (typeof state.routes)[number], focused: boolean) {
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
  }

  const items = VISIBLE.flatMap((name) => {
    const route = state.routes.find((r) => r.name === name);
    return route ? [route] : [];
  });

  return (
    // Dış kap şeffaf ve taşma payı kadar negatif üst kenar boşluklu: çubuk akışta yalnızca kendi yüksekliğini
    // kaplar, taşma bölgesi sahnenin alt kenarını örter. Listeler beyaz bir bantta kesilmez, düğmenin arkasında
    // kayar. box-none: şeffaf alan dokunmayı geçirir, yalnızca çocuklar (çubuk, düğme) dokunmayı alır.
    <View
      pointerEvents="box-none"
      style={[styles.outer, { height: BAR_HEIGHT + PROTRUSION + bottomPad, marginTop: -PROTRUSION }]}>
      <View style={[styles.bar, { height: BAR_HEIGHT + bottomPad }]} />
      {/* Satır taşma payını da kapsar: orta hücre kendi üst sınırı içinde kalır, dokunma alanı kabın dışına çıkmaz. */}
      <View style={[styles.row, { bottom: bottomPad, height: BAR_HEIGHT + PROTRUSION }]}>
        {items.map((route) => {
          const focused = route.key === state.routes[state.index]?.key;

          if (route.name === 'post') {
            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityLabel="İlan Ver"
                onPress={() => press(route, focused)}
                style={styles.centerCell}>
                <View style={styles.fab}>
                  <Ionicons name="add" size={34} color={colors.white} />
                </View>
                <Text style={[styles.label, styles.centerLabel]} numberOfLines={1}>
                  İlan Ver
                </Text>
              </Pressable>
            );
          }

          const cell = CELLS[route.name as keyof typeof CELLS];
          const label = cell.label;
          const icon = focused ? cell.iconFocused : cell.icon;
          const color = focused ? colors.primary : colors.inkMuted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={route.name === 'messages' && unreadCount > 0 ? `${label}, ${unreadCount} okunmamış` : label}
              accessibilityState={{ selected: focused }}
              onPress={() => press(route, focused)}
              style={styles.cell}>
              <View>
                <Ionicons name={icon} size={26} color={color} />
                {route.name === 'messages' ? <UnreadBadge count={unreadCount} style={styles.badge} /> : null}
              </View>
              <Text
                style={[styles.label, { color }, focused && styles.labelFocused]}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { backgroundColor: 'transparent' },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: colors.black,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  row: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end' },
  cell: { flex: 1, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2 },
  // Orta hücre taşma payını da kapsar: düğmenin etrafı tamamen dokunulabilir.
  centerCell: {
    flex: 1,
    height: BAR_HEIGHT + PROTRUSION,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.black,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  label: { fontSize: 12, fontWeight: '500', color: colors.inkMuted },
  labelFocused: { fontWeight: '700' },
  badge: { position: 'absolute', top: -4, right: -10 },
  centerLabel: { marginTop: 4 },
});
