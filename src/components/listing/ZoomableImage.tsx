import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
// Bu eşiğin altı "yakınlaşmamış" sayılır (pinch bırakılınca 1'e oturur).
const ZOOMED_EPSILON = 1.02;

type Props = {
  uri: string;
  width: number;
  height: number;
  // Yalnızca görüntülenen sayfa etkindir; sayfa değişince önceki sayfanın yakınlaşması sıfırlanır.
  active: boolean;
  // Yakınlaşma durumu değişince çağrılır (üst bileşen yakınlaşmışken yatay kaydırmayı kapatır).
  onZoomChange: (zoomed: boolean) => void;
};

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

// Ölçeğe göre sürükleme sınırı: içerik (ölçek − 1) × boyut / 2 kadar kayabilir.
function limit(size: number, scale: number) {
  'worklet';
  return (size * (scale - 1)) / 2;
}

// Yakınlaştırılabilir fotoğraf: iki parmakla (merkez etrafında, 1–4), çift dokunmayla (dokunulan nokta etrafında,
// 1 ↔ 2,5), yakınlaşmışken tek parmakla sürükleme. Yakınlaşmamışken sürükleme kapalıdır; yatay kaydırma
// üst bileşendeki FlatList'indir.
export function ZoomableImage({ uri, width, height, active, onZoomChange }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const report = useCallback(
    (next: boolean) => {
      setZoomed(next);
      onZoomChange(next);
    },
    [onZoomChange],
  );

  // Etkin olmayan (görüntülenmeyen) sayfa sıfırlanır; ok ya da kaydırmayla sayfa değişince yakınlaşma kalmaz.
  useEffect(() => {
    if (active) return;
    scale.set(1);
    savedScale.set(1);
    tx.set(0);
    ty.set(0);
    savedTx.set(0);
    savedTy.set(0);
    setZoomed(false);
  }, [active, scale, savedScale, tx, ty, savedTx, savedTy]);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      savedScale.set(scale.get());
    })
    .onUpdate((e) => {
      const next = clamp(savedScale.get() * e.scale, MIN_SCALE, MAX_SCALE);
      scale.set(next);
      // Merkez etrafında yakınlaşırken sınırın dışına taşan kayma düzeltilir.
      tx.set(clamp(tx.get(), -limit(width, next), limit(width, next)));
      ty.set(clamp(ty.get(), -limit(height, next), limit(height, next)));
    })
    .onEnd(() => {
      if (scale.get() < ZOOMED_EPSILON) {
        scale.set(withTiming(1));
        tx.set(withTiming(0));
        ty.set(withTiming(0));
        savedScale.set(1);
        savedTx.set(0);
        savedTy.set(0);
        scheduleOnRN(report, false);
      } else {
        savedScale.set(scale.get());
        savedTx.set(tx.get());
        savedTy.set(ty.get());
        scheduleOnRN(report, true);
      }
    });

  // Tek parmakla sürükleme yalnızca yakınlaşmışken etkin (zoomed durumu JS tarafında güncellenir).
  const pan = Gesture.Pan()
    .enabled(zoomed)
    .minPointers(1)
    .maxPointers(1)
    .onStart(() => {
      savedTx.set(tx.get());
      savedTy.set(ty.get());
    })
    .onUpdate((e) => {
      const s = scale.get();
      tx.set(clamp(savedTx.get() + e.translationX, -limit(width, s), limit(width, s)));
      ty.set(clamp(savedTy.get() + e.translationY, -limit(height, s), limit(height, s)));
    });

  // Çift dokunma: yakınlaşmışsa sıfırla, değilse dokunulan nokta etrafında 2,5 katına yakınlaştır.
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(250)
    .onEnd((e, success) => {
      if (!success) return;
      if (scale.get() > ZOOMED_EPSILON) {
        scale.set(withTiming(1));
        tx.set(withTiming(0));
        ty.set(withTiming(0));
        savedScale.set(1);
        savedTx.set(0);
        savedTy.set(0);
        scheduleOnRN(report, false);
      } else {
        const s = DOUBLE_TAP_SCALE;
        const x = clamp(-(e.x - width / 2) * (s - 1), -limit(width, s), limit(width, s));
        const y = clamp(-(e.y - height / 2) * (s - 1), -limit(height, s), limit(height, s));
        scale.set(withTiming(s));
        tx.set(withTiming(x));
        ty.set(withTiming(y));
        savedScale.set(s);
        savedTx.set(x);
        savedTy.set(y);
        scheduleOnRN(report, true);
      }
    });

  const gesture = Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width, height }, animatedStyle]}>
        <Image source={{ uri }} style={styles.image} resizeMode="contain" />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
