import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, fontSize, spacing, typeScale } from '@/theme';

type Props = { onRetry: () => void; onSignOut: () => void };

// Konum bilgisi okunamadığında uygulama ekranlarına geçilmez; kullanıcı yeniden dener ya da çıkış yapar.
export function LocationGateError({ onRetry, onSignOut }: Props) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Bağlantı kurulamadı</Text>
      <Text style={styles.text}>Konum bilgin yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.</Text>
      <Button title="Tekrar dene" onPress={onRetry} style={styles.action} />
      <Button title="Çıkış yap" variant="outline" onPress={onSignOut} style={styles.action} />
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
  title: { fontSize: typeScale.title, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.inkMuted, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.sm },
});
