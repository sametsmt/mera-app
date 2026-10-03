import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MAX_PHOTOS, type PhotoItem } from '@/lib/listingForm';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  photos: PhotoItem[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  // Verilirse her fotoğrafta sola/sağa taşıma butonları çıkar (ilk fotoğraf kapaktır).
  onMove?: (index: number, direction: -1 | 1) => void;
  disabled?: boolean;
};

const SIZE = 96;

export function PhotoStrip({ photos, onAdd, onRemove, onMove, disabled }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fotoğraf ekle"
        onPress={onAdd}
        disabled={disabled}
        style={[styles.add, disabled && { opacity: 0.55 }]}>
        <Ionicons name="camera-outline" size={28} color={colors.primary} />
        <Text style={styles.addText}>
          {photos.length}/{MAX_PHOTOS}
        </Text>
      </Pressable>
      {photos.map((p, i) => (
        <View key={p.uri} style={styles.thumbWrap}>
          <Image source={{ uri: p.uri }} style={styles.thumb} accessibilityLabel={`Fotoğraf ${i + 1}`} />
          {i === 0 ? (
            <View style={styles.cover}>
              <Text style={styles.coverText}>Kapak</Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Fotoğraf ${i + 1} sil`}
            onPress={() => onRemove(i)}
            disabled={disabled}
            hitSlop={8}
            style={styles.remove}>
            <Ionicons name="close" size={16} color={colors.white} />
          </Pressable>
          {onMove ? (
            <View style={styles.moves}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fotoğraf ${i + 1} sola taşı`}
                onPress={() => onMove(i, -1)}
                disabled={disabled || i === 0}
                hitSlop={6}
                style={[styles.move, (disabled || i === 0) && styles.moveOff]}>
                <Ionicons name="chevron-back" size={16} color={colors.white} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fotoğraf ${i + 1} sağa taşı`}
                onPress={() => onMove(i, 1)}
                disabled={disabled || i === photos.length - 1}
                hitSlop={6}
                style={[styles.move, (disabled || i === photos.length - 1) && styles.moveOff]}>
                <Ionicons name="chevron-forward" size={16} color={colors.white} />
              </Pressable>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingTop: spacing.sm, paddingRight: spacing.sm },
  add: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  addText: { fontSize: fontSize.sm, color: colors.primary, fontWeight: '600' },
  thumbWrap: { width: SIZE, height: SIZE },
  thumb: { width: SIZE, height: SIZE, borderRadius: radius.md, backgroundColor: colors.surface },
  cover: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: colors.accent,
    borderBottomLeftRadius: radius.md,
    borderTopRightRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  coverText: { fontSize: 12, fontWeight: '700', color: colors.white },
  moves: { position: 'absolute', right: 4, bottom: 4, flexDirection: 'row', gap: 4 },
  move: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveOff: { opacity: 0.3 },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
