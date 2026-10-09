import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZoomableImage } from '@/components/listing/ZoomableImage';
import { colors, fontSize, spacing } from '@/theme';

type Props = {
  visible: boolean;
  urls: string[];
  startIndex: number;
  onClose: () => void;
  // Görüntülenen fotoğraf değişince (kaydırma ya da ok) çağrılır; galeri aynı fotoğrafta kalsın diye.
  onIndexChange?: (index: number) => void;
};

export function PhotoViewerModal({ visible, urls, startIndex, onClose, onIndexChange }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  const lastStart = useRef(startIndex);
  const listRef = useRef<FlatList<string>>(null);
  // Görüntülenen fotoğraf yakınlaşmışken yatay kaydırma kapanır (fotoğraf sürüklenir).
  const [zoomed, setZoomed] = useState(false);

  // Görüntüleyici kapanınca yakınlaşma durumu sıfırlanır (sayfalar zaten yeniden oluşur).
  useEffect(() => {
    if (!visible) setZoomed(false);
  }, [visible]);

  if (visible && lastStart.current !== startIndex) {
    lastStart.current = startIndex;
    setIndex(startIndex);
  }

  const change = useCallback(
    (next: number) => {
      setIndex(next);
      setZoomed(false); // sayfa değişince yakınlaşma sıfırlanır (önceki sayfa etkinliğini yitirince kendini sıfırlar)
      onIndexChange?.(next);
    },
    [onIndexChange],
  );

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) change(next);
  }

  // Oklar: bir önceki/sonraki fotoğrafa geçer. İlk fotoğrafta sol, son fotoğrafta sağ ok gösterilmez.
  function goTo(next: number) {
    if (next < 0 || next >= urls.length) return;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    change(next);
  }
  const hasPrev = urls.length > 1 && index > 0;
  const hasNext = urls.length > 1 && index < urls.length - 1;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Modal ayrı bir kök oluşturur: gesture-handler için kendi GestureHandlerRootView'i gerekir. */}
      <GestureHandlerRootView style={styles.root}>
        <FlatList
          ref={listRef}
          data={urls}
          keyExtractor={(u) => u}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={!zoomed}
          extraData={index}
          initialScrollIndex={Math.min(startIndex, Math.max(urls.length - 1, 0))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={onScrollEnd}
          renderItem={({ item, index: i }) => (
            <ZoomableImage
              uri={item}
              width={width}
              height={height}
              active={visible && i === index}
              onZoomChange={(z) => {
                if (i === index) setZoomed(z);
              }}
            />
          )}
        />
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          style={[styles.close, { top: insets.top + spacing.sm }]}>
          <Ionicons name="close" size={28} color={colors.white} />
        </Pressable>
        {hasPrev ? (
          <Pressable
            onPress={() => goTo(index - 1)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Önceki fotoğraf"
            style={[styles.arrow, { left: insets.left + spacing.sm }]}>
            <Ionicons name="chevron-back" size={28} color={colors.white} />
          </Pressable>
        ) : null}
        {hasNext ? (
          <Pressable
            onPress={() => goTo(index + 1)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Sonraki fotoğraf"
            style={[styles.arrow, { right: insets.right + spacing.sm }]}>
            <Ionicons name="chevron-forward" size={28} color={colors.white} />
          </Pressable>
        ) : null}
        {urls.length > 1 ? (
          <Text style={[styles.counter, { bottom: insets.bottom + spacing.lg }]}>
            {index + 1}/{urls.length}
          </Text>
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  close: {
    position: 'absolute',
    right: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    position: 'absolute',
    alignSelf: 'center',
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
});
