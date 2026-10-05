import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { MAX_PHOTOS, type PhotoItem } from '@/lib/listingForm';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  photos: PhotoItem[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  // Verilirse her fotoğrafta sola/sağa taşıma okları çıkar (ilk fotoğraf kapaktır).
  onMove?: (index: number, direction: -1 | 1) => void;
  disabled?: boolean;
  // Doğrulama hatasında boş yuvaların çerçevesi kırmızı olur (metin FormSection'dadır).
  error?: boolean;
};

const COLUMNS = 4;
const GAP = spacing.sm;
// Form içeriği (ListingForm.content): en çok 560 px genişlik ve yatay dolgu spacing.lg.
const CONTENT_MAX = 560;
const CONTENT_PADDING = spacing.lg;
const SIZE_MIN = 56;
const SIZE_MAX = 120;

// 4 sütunlu, MAX_PHOTOS yuvalı ızgara: dolu kareler fotoğraf, boş yuvalar kesikli "+" (hepsi onAdd çağırır).
export function PhotoStrip({ photos, onAdd, onRemove, onMove, disabled, error }: Props) {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, CONTENT_MAX) - CONTENT_PADDING * 2;
  const size = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.floor((contentWidth - GAP * (COLUMNS - 1)) / COLUMNS)));
  const tile = { width: size, height: size };
  const emptySlots = Math.max(0, MAX_PHOTOS - photos.length);

  return (
    <View style={styles.grid}>
      {photos.map((p, i) => (
        <View key={p.uri} style={tile}>
          <Image source={{ uri: p.uri }} style={[styles.thumb, tile]} accessibilityLabel={`Fotoğraf ${i + 1}`} />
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
            <Ionicons name="close" size={14} color={colors.white} />
          </Pressable>
          {onMove ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fotoğraf ${i + 1} sola taşı`}
                onPress={() => onMove(i, -1)}
                disabled={disabled || i === 0}
                hitSlop={6}
                style={[styles.move, styles.moveLeft, (disabled || i === 0) && styles.moveOff]}>
                <Ionicons name="chevron-back" size={14} color={colors.white} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fotoğraf ${i + 1} sağa taşı`}
                onPress={() => onMove(i, 1)}
                disabled={disabled || i === photos.length - 1}
                hitSlop={6}
                style={[styles.move, styles.moveRight, (disabled || i === photos.length - 1) && styles.moveOff]}>
                <Ionicons name="chevron-forward" size={14} color={colors.white} />
              </Pressable>
            </>
          ) : null}
        </View>
      ))}
      {Array.from({ length: emptySlots }, (_, k) => (
        <Pressable
          key={`empty-${k}`}
          accessibilityRole="button"
          accessibilityLabel="Fotoğraf ekle"
          onPress={onAdd}
          disabled={disabled}
          style={[styles.empty, tile, error && styles.emptyError, disabled && { opacity: 0.55 }]}>
          <Ionicons name="add" size={26} color={error ? colors.danger : colors.primary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  thumb: { borderRadius: radius.md, backgroundColor: colors.surface },
  empty: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyError: { borderColor: colors.danger },
  cover: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: radius.md,
    borderTopRightRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  coverText: { fontSize: fontSize.sm - 2, fontWeight: '700', color: colors.white },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sıra okları kenar ortalarında; kapak rozeti sol altta olduğundan çakışmaz.
  move: {
    position: 'absolute',
    top: '50%',
    marginTop: -11,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveLeft: { left: 4 },
  moveRight: { right: 4 },
  moveOff: { opacity: 0.3 },
});
