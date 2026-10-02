import { useState } from 'react';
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
import { spacing } from '@/theme';

type Props = { urls: string[]; categorySlug?: string | null };

export function PhotoGallery({ urls, categorySlug }: Props) {
  const { width } = useWindowDimensions();
  const height = Math.round(width * 0.75);
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  if (urls.length === 0) {
    return <CoverPlaceholder slug={categorySlug} size={72} style={{ width, height }} />;
  }

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  return (
    <View style={{ width, height }}>
      <FlatList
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
    borderRadius: 12,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  badgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
