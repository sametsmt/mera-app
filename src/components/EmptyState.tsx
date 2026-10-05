import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typeScale } from '@/theme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  // İsteğe bağlı eylem (ör. düğme).
  children?: ReactNode;
};

// Boş durum: yuvarlak içinde simge, başlık, açıklama.
export function EmptyState({ icon, title, text, children }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.circle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name={icon} size={40} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  circle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.softGreen,
    marginBottom: spacing.sm,
  },
  title: { fontSize: typeScale.title, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  text: { fontSize: typeScale.body, color: colors.inkMuted, textAlign: 'center', lineHeight: 22 },
});
