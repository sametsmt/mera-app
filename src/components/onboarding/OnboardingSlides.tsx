import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { BrandLogo } from '@/components/brand/BrandLogo';
import { FadeScrim } from '@/components/onboarding/FadeScrim';
import { fillImage } from '@/constants/imageStyles';
import { ONBOARDING_IMAGES, TEMP_ART_EMOJI } from '@/constants/onboardingImages';
import { colors, fontSize, radius, spacing } from '@/theme';

export type SlideProps = { width: number; height: number; topInset: number; bottomInset: number };

// Sağ alttaki ok düğmesi ve noktalar için ayrılan alt boşluk.
const CONTROLS_SPACE = 120;

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

type TitlePart = { text: string; highlight?: boolean };

function Title({ parts, color, highlight, style }: { parts: TitlePart[]; color: string; highlight: string; style?: TextStyle }) {
  return (
    <Text style={[styles.title, { color }, style]}>
      {parts.map((p, i) => (
        <Text key={i} style={p.highlight ? { color: highlight } : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

export function SlideOne({ width, height, topInset, bottomInset }: SlideProps) {
  const image = ONBOARDING_IMAGES.slide1;
  return (
    <View style={{ width, height, backgroundColor: colors.forestDeep }}>
      <Image source={image} style={fillImage} resizeMode="cover" accessible={false} />
      {/* Üstte açık sis: yeşil MERA yazısı gökyüzünde okunur kalsın. Altta koyu geçiş: beyaz metin için. */}
      <FadeScrim edge="top" height={topInset + 190} peak={0.6} hold={0.6} rgb="255,255,255" />
      <FadeScrim edge="bottom" height="62%" peak={0.55} hold={0.6} />

      <View style={[styles.logoBox, { top: topInset + 56 }]}>
        <BrandLogo tone="onLight" size="lg" align="start" />
      </View>

      <View style={[styles.bottomBlock, { bottom: bottomInset + CONTROLS_SPACE }]}>
        <View style={styles.counter} accessible accessibilityLabel="Tanıtım 1 / 3">
          <Text style={styles.counterText}>01 / 03</Text>
        </View>
        <Title
          parts={[{ text: 'Aradığın hayvanı ' }, { text: 'kolayca bul.', highlight: true }]}
          color={colors.white}
          highlight={colors.limeOnDark}
        />
        <Text style={[styles.subtitle, { color: colors.white }]}>
          Büyükbaş, küçükbaş ve kanatlı ilanlarını tek yerde keşfet.
        </Text>
      </View>
    </View>
  );
}

export function SlideTwo({ width, height, topInset, bottomInset }: SlideProps) {
  const image = ONBOARDING_IMAGES.slide2;
  return (
    <View style={{ width, height, backgroundColor: colors.warmWhite }}>
      <View style={[styles.textBlock, { paddingTop: topInset + 16 }]}>
        <View style={styles.tile} {...HIDDEN_FROM_A11Y}>
          <Ionicons name="add-circle-outline" size={30} color={colors.headlineOnLight} />
        </View>
        <Title
          parts={[
            { text: 'İlanını\n' },
            { text: 'dakikalar içinde', highlight: true },
            { text: '\nyayınla.' },
          ]}
          color={colors.text}
          highlight={colors.headlineOnLight}
        />
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Hayvanını fotoğraflarla, tüm detaylarla kolayca ilan ver.
        </Text>
      </View>

      <View style={[styles.art, { bottom: bottomInset + CONTROLS_SPACE }]} {...HIDDEN_FROM_A11Y}>
        <View style={[styles.sun, { width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4 }]} />
        {image ? (
          <Image source={image} style={styles.artImage} resizeMode="contain" accessible={false} />
        ) : (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Ne satıyorsun?</Text>
            <View style={styles.cards}>
              {TEMP_ART_EMOJI.categories.map((c, i) => (
                <View key={c.key} style={[styles.card, i === 0 && styles.cardSelected]}>
                  <Text style={styles.cardEmoji}>{c.emoji}</Text>
                  <Text style={styles.cardLabel}>{c.label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

// "Ara" ve "WhatsApp" yalnızca süs: Pressable/onPress/efekt yok, dokunmaya ve erişilebilirliğe kapalı.
function DecorPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.pill}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function SlideThree({ width, height, topInset, bottomInset }: SlideProps) {
  const image = ONBOARDING_IMAGES.slide3;
  return (
    <View style={{ width, height, backgroundColor: colors.forestDeep }}>
      <Image source={image} style={fillImage} resizeMode="cover" accessible={false} />
      {/* Metin üstte: üstten aşağı koyu geçiş. Ara/WhatsApp haplarının altına hafif alt geçiş. */}
      <FadeScrim edge="top" height={topInset + 330} peak={0.6} hold={0.7} />
      <FadeScrim edge="bottom" height="38%" peak={0.3} hold={0.4} />

      <View style={[styles.textBlock, { paddingTop: topInset + 16 }]}>
        <View style={[styles.tile, styles.tileOnDark]} {...HIDDEN_FROM_A11Y}>
          <Ionicons name="logo-whatsapp" size={30} color={colors.primary} />
        </View>
        <Title
          parts={[
            { text: 'Satıcıyla\n' },
            { text: 'doğrudan iletişime', highlight: true },
            { text: ' geç.' },
          ]}
          color={colors.white}
          highlight={colors.limeOnDark}
        />
        <Text style={[styles.subtitle, { color: colors.white }]}>
          Aracı olmadan satıcıya ulaş, detayları doğrudan konuş.
        </Text>
      </View>

      <View
        style={[styles.pills, { bottom: bottomInset + CONTROLS_SPACE + 40 }]}
        pointerEvents="none"
        {...HIDDEN_FROM_A11Y}>
        <DecorPill icon="call" label="Ara" />
        <DecorPill icon="logo-whatsapp" label="WhatsApp" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 34, lineHeight: 40, fontWeight: '800', maxWidth: 300 },
  subtitle: { fontSize: fontSize.md, lineHeight: 22, maxWidth: 300 },
  logoBox: { position: 'absolute', left: spacing.lg },
  bottomBlock: { position: 'absolute', left: spacing.lg, right: spacing.lg, gap: spacing.sm },
  counter: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md - 4,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  counterText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.white },
  textBlock: { paddingHorizontal: spacing.lg, gap: spacing.md },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  tileOnDark: { backgroundColor: colors.white },
  art: { position: 'absolute', left: 0, right: 0, height: '38%', justifyContent: 'center' },
  sun: { position: 'absolute', right: -90, backgroundColor: colors.mustard, opacity: 0.9 },
  artImage: { width: '100%', height: '100%' },
  panel: {
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    transform: [{ rotate: '-2deg' }],
    shadowColor: colors.black,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  panelTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  cards: { flexDirection: 'row', gap: spacing.sm },
  card: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  cardSelected: { borderColor: colors.primary },
  cardEmoji: { fontSize: 38 },
  cardLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  pills: { position: 'absolute', right: spacing.lg, gap: spacing.sm },
  pill: {
    minWidth: 156,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.white,
  },
  pillText: { fontSize: fontSize.md, fontWeight: '700', color: colors.primary },
});
