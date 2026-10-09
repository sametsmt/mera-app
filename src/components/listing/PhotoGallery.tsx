import { useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { PhotoViewerModal } from '@/components/listing/PhotoViewerModal';
import { colors, radius, spacing } from '@/theme';

type Props = { urls: string[]; categorySlug?: string | null };

export function PhotoGallery({ urls, categorySlug }: Props) {
  const { width: screenWidth } = useWindowDimensions();
  // Kenarlardan boşluklu, yuvarlak köşeli (inset) galeri.
  const width = screenWidth - spacing.md * 2;
  const height = Math.round(width * 0.75);
  const frame = {
    width,
    height,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    overflow: 'hidden',
  } as const;
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const listRef = useRef<FlatList<string>>(null);

  if (urls.length === 0) {
    return (
      <View style={frame}>
        <CoverPlaceholder slug={categorySlug} size={72} style={{ width, height }} />
      </View>
    );
  }

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  return (
    <View style={frame}>
      <FlatList
        ref={listRef}
        data={urls}
        keyExtractor={(u) => u}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={({ item, index: i }) => (
          <Pressable
            onPress={() => {
              setIndex(i);
              setViewerOpen(true);
            }}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Fotoğraf ${i + 1}, tam ekran aç`}>
            <Image source={{ uri: item }} style={{ width, height }} resizeMode="cover" />
          </Pressable>
        )}
      />
      {urls.length > 1 ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>
            {index + 1}/{urls.length}
          </Text>
        </View>
      ) : null}
      <PhotoViewerModal
        visible={viewerOpen}
        urls={urls}
        startIndex={index}
        onClose={() => setViewerOpen(false)}
        // Görüntüleyicide gezilen fotoğraf galeride de gösterilir: kapatınca galeri o fotoğrafta kalır.
        onIndexChange={(i) => {
          setIndex(i);
          listRef.current?.scrollToOffset({ offset: i * width, animated: false });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  badgeText: { color: colors.white, fontSize: 13, fontWeight: '600' },
});
