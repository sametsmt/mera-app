import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { BrandLogo } from '@/components/brand/BrandLogo';
import { colors } from '@/theme';

// Süre dökümü (ms): büyüme, bekleme (büyüme bittikten sonra), solma. Veri hazır değilse son karede beklenir.
const GROW_MS = 900;
const HOLD_UNTIL_MS = 1200;
const FADE_MS = 300;
// Güvenlik: bu süreden sonra bekleme bitmiş sayılır (animasyon geri çağrısı gelmese de).
const SAFETY_MS = 2000;
const START_SCALE = 0.6;

type Props = {
  // Uygulama verisi (oturum, tanıtım bayrağı, konum) hazır mı. Hazır değilken örtü son karede bekler.
  ready: boolean;
  // Örtü ilk kez çizildiğinde (native splash'ın kapanabileceği an).
  onShown: () => void;
  // Solma bitti: örtü kaldırılabilir.
  onFinish: () => void;
};

// Açılış animasyonu: native splash düz yeşil (app.json'da görsel yok); bu örtü aynı yeşil zeminde MERA yazısını
// küçükten büyüterek getirir, sonra solar. Veri arkada yüklenmeye devam eder; örtü hem animasyon bitince hem
// veri hazır olunca kalkar. "Hareketi azalt" açıkken çağıran bu bileşeni hiç çizmez.
export function AnimatedSplash({ ready, onShown, onFinish }: Props) {
  const scale = useSharedValue(START_SCALE);
  const textOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);
  const [holdDone, setHoldDone] = useState(false);
  const started = useRef(false);
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish();
  }, [onFinish]);

  const onLayout = useCallback(
    (_e: LayoutChangeEvent) => {
      if (started.current) return;
      started.current = true;
      onShown();
      scale.set(withTiming(1, { duration: GROW_MS, easing: Easing.out(Easing.cubic) }));
      textOpacity.set(withTiming(1, { duration: GROW_MS / 2, easing: Easing.out(Easing.quad) }));
    },
    [onShown, scale, textOpacity],
  );

  // Bekleme süresi ve güvenlik zamanlayıcısı ilk çizimden sonra başlar.
  useEffect(() => {
    const hold = setTimeout(() => setHoldDone(true), HOLD_UNTIL_MS);
    const safety = setTimeout(() => setHoldDone(true), SAFETY_MS);
    return () => {
      clearTimeout(hold);
      clearTimeout(safety);
    };
  }, []);

  // Bekleme bitti ve veri hazırsa solma başlar. Animasyon geri çağrısı gelmezse yedek zamanlayıcı örtüyü kaldırır.
  useEffect(() => {
    if (!holdDone || !ready) return;
    overlayOpacity.set(
      withTiming(0, { duration: FADE_MS }, (done) => {
        if (done) scheduleOnRN(finish);
      }),
    );
    const backup = setTimeout(finish, FADE_MS + 150);
    return () => clearTimeout(backup);
  }, [holdDone, ready, overlayOpacity, finish]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.get() }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View
      style={[styles.overlay, overlayStyle]}
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <StatusBar style="light" />
      <Animated.View style={textStyle}>
        <View>
          <BrandLogo tone="onDark" size="lg" showSlogan={false} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
