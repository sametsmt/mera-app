import { Image, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

type Props = { uri?: string | null; name?: string | null; size?: number };

export function Avatar({ uri, name, size = 96 }: Props) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return <Image source={{ uri }} style={[styles.image, box]} accessibilityLabel="Profil fotoğrafı" />;
  }
  const initial = (name?.trim()[0] ?? '?').toLocaleUpperCase('tr-TR');
  return (
    <View style={[styles.fallback, box]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.surface },
  fallback: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.white, fontWeight: '700' },
});
