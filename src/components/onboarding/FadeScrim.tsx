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

// Gradyan paketi olmadan yumuşak geçiş. Şeritler yan yana DEĞİL, üst üste: k. katman kenardan (k+1)/steps
// derinliğe kadar uzanır. Yan yana şeritlerin kesirli piksel sınırlarında ince çizgi çıkıyordu; üst üste
// katmanlarda sınır yok, yalnızca çok küçük opaklık basamağı var. Katman opaklıkları, bileşik değer hedef
// eğriyi verecek şekilde hesaplanır: 1 - ∏(1 - a_k) = hedef.
export function FadeScrim({ edge, height, peak, hold = 0, rgb = '10,25,12', steps = 64 }: Props) {
  const target = (j: number) => {
    if (j >= steps) return 0;
    const t = (j + 0.5) / steps;
    const u = Math.min(Math.max((t - hold) / (1 - hold), 0), 1);
    const s = 1 - u;
    return peak * s * s * (3 - 2 * s);
  };
  const layers = [];
  for (let k = 0; k < steps; k++) {
    const alpha = 1 - (1 - target(k)) / (1 - target(k + 1));
    if (alpha < 0.002) continue;
    layers.push(
      <View
        key={k}
        style={[
          styles.layer,
          edge === 'top' ? styles.top : styles.bottom,
          { height: `${((k + 1) / steps) * 100}%`, backgroundColor: `rgba(${rgb},${alpha.toFixed(4)})` },
        ]}
      />,
    );
  }
  return (
    <View pointerEvents="none" style={[styles.box, edge === 'top' ? styles.top : styles.bottom, { height }]}>
      {layers}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0 },
  layer: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
});
