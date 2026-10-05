import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SlideOne, SlideThree, SlideTwo } from '@/components/onboarding/OnboardingSlides';
import { colors, fontSize, radius, spacing } from '@/theme';

const SLIDES = [SlideOne, SlideTwo, SlideThree];
const LAST = SLIDES.length - 1;
const NEXT_SIZE = 56;

// Slayt zeminine göre kontrol renkleri ve durum çubuğu (referans: 1 açık gökyüzü, 2 açık zemin, 3 koyu fotoğraf).
const TONES = [
  { skip: colors.text, dotActive: colors.white, dotIdle: 'rgba(255,255,255,0.5)', nextBg: colors.white, nextFg: colors.primary, statusBar: 'dark' },
  { skip: colors.text, dotActive: colors.primary, dotIdle: colors.border, nextBg: colors.primary, nextFg: colors.white, statusBar: 'dark' },
  { skip: colors.white, dotActive: colors.white, dotIdle: 'rgba(255,255,255,0.5)', nextBg: colors.white, nextFg: colors.primary, statusBar: 'light' },
] as const;

type Props = { onDone: () => void };

// Yatay ScrollView + pagingEnabled: yeni paket gerektirmez. "Atla" ve son oktan sonra onDone çağrılır.
export function OnboardingPager({ onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);

  const updateIndex = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.min(LAST, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width)));
      if (next !== indexRef.current) {
        indexRef.current = next;
        setIndex(next);
      }
    },
    [width],
  );

  // Pencere genişliği değişirse (döndürme, yeniden boyutlandırma) mevcut slayta yeniden hizala.
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: indexRef.current * width, animated: false });
  }, [width]);

  function next() {
    if (indexRef.current >= LAST) {
      onDone();
      return;
    }
    scrollRef.current?.scrollTo({ x: (indexRef.current + 1) * width, animated: true });
  }

  const tone = TONES[index];

  return (
    <View style={styles.root}>
      <StatusBar style={tone.statusBar} />
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={updateIndex}
        onMomentumScrollEnd={updateIndex}
        accessibilityLabel="Tanıtım"
        accessibilityValue={{ text: `${index + 1} / ${SLIDES.length}` }}>
        {SLIDES.map((Slide, i) => (
          <Slide key={i} width={width} height={height} topInset={insets.top} bottomInset={insets.bottom} />
        ))}
      </ScrollView>

      {/* Sabit kontroller: kaydırmayla hareket etmez. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Pressable
          onPress={onDone}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Tanıtımı atla"
          style={[styles.skip, { top: insets.top + 16 }]}>
          <Text style={[styles.skipText, { color: tone.skip }]}>Atla</Text>
        </Pressable>

        <View
          style={[styles.dots, { bottom: insets.bottom + spacing.lg + (NEXT_SIZE - 8) / 2 }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i === index ? tone.dotActive : tone.dotIdle },
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>

        <Pressable
          onPress={next}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={index === LAST ? 'Devam et' : 'İleri'}
          style={[styles.next, { bottom: insets.bottom + spacing.lg, backgroundColor: tone.nextBg }]}>
          <Ionicons name="arrow-forward" size={26} color={tone.nextFg} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.warmWhite },
  skip: {
    position: 'absolute',
    right: spacing.md,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { fontSize: fontSize.md, fontWeight: '600' },
  dots: { position: 'absolute', left: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 22 },
  next: {
    position: 'absolute',
    right: spacing.lg,
    width: NEXT_SIZE,
    height: NEXT_SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
