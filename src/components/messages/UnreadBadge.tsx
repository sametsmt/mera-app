import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

type Props = { count: number; style?: ViewStyle };

// Okunmamış sayısı rozeti (9'dan büyükse "9+"). Sayı 0 ise çizilmez.
export function UnreadBadge({ count, style }: Props) {
  if (count <= 0) return null;
  return (
    <View style={[styles.badge, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.text}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 11, fontWeight: '700', color: colors.white },
});
