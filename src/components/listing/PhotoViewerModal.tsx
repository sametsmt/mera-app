import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

  if (visible && lastStart.current !== startIndex) {
    lastStart.current = startIndex;
    setIndex(startIndex);
  }

  const change = useCallback(
    (next: number) => {
      setIndex(next);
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
      <View style={styles.root}>
        <FlatList
          ref={listRef}
          data={urls}
          keyExtractor={(u) => u}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(startIndex, Math.max(urls.length - 1, 0))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={onScrollEnd}
          renderItem={({ item }) => (
            <View style={{ width, height }}>
              <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
            </View>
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  image: { width: '100%', height: '100%' },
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
