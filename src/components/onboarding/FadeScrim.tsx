import { StyleSheet, View, type DimensionValue } from 'react-native';

type Props = {
  edge: 'top' | 'bottom';
  height: DimensionValue;
  // Kenardaki en yüksek opaklık (0-1).
  peak: number;
  // Kenardan itibaren opaklığın sabit kaldığı oran (0-1); sonrası yumuşakça sıfıra iner.
  hold?: number;
  // "r,g,b" biçiminde renk.
  rgb?: string;
  steps?: number;
};

// Gradyan paketi olmadan yumuşak geçiş: eşit yükseklikte ince şeritler, opaklık kenardan uzaklaştıkça azalır.
export function FadeScrim({ edge, height, peak, hold = 0, rgb = '10,25,12', steps = 48 }: Props) {
  const strips = Array.from({ length: steps }, (_, k) => {
    const t = (k + 0.5) / steps;
    const u = Math.min(Math.max((t - hold) / (1 - hold), 0), 1);
    const s = 1 - u;
    const alpha = peak * s * s * (3 - 2 * s);
    return <View key={k} style={{ flex: 1, backgroundColor: `rgba(${rgb},${alpha.toFixed(3)})` }} />;
  });
  return (
    <View
      pointerEvents="none"
      style={[
        styles.box,
        edge === 'top' ? styles.top : styles.bottom,
        { height, flexDirection: edge === 'top' ? 'column' : 'column-reverse' },
      ]}>
      {strips}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
});
