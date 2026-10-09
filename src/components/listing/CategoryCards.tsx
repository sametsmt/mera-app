import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { FadeScrim } from '@/components/onboarding/FadeScrim';
import { fillImage } from '@/constants/imageStyles';
import { colors, radius, spacing } from '@/theme';

type Category = { id: number; name: string; slug: string };

type Props = {
  categories: Category[];
  selected: number;
  // "Seçim yok" değeri: seçili karta tekrar dokununca bu değerle onSelect çağrılır.
  noneValue: number;
  onSelect: (value: number) => void;
};

// Kategori slug'ı (categories.slug, 0002_listings.sql) -> kart görseli. Slug eşleşmezse kart düz zeminde kalır.
const IMAGES: Record<string, ImageSourcePropType> = {
  buyukbas: require('../../../assets/images/category-buyukbas.jpg'),
  kucukbas: require('../../../assets/images/category-kucukbas.jpg'),
  kanatli: require('../../../assets/images/category-kanatli.jpg'),
};

const CARD_HEIGHT = 84;

// Ana Sayfa kategori kartları: arama kutusunun altında yan yana, eşit genişlikte. Seçili karta tekrar
// dokununca seçim kalkar (ayrı "Tümü" seçeneği yok).
export function CategoryCards({ categories, selected, noneValue, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {categories.map((c) => {
        const active = c.id === selected;
        const image = IMAGES[c.slug];
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={active ? `${c.name} kategorisi, seçili. Seçimi kaldırmak için dokun` : `${c.name} kategorisi`}
            onPress={() => onSelect(active ? noneValue : c.id)}
            style={styles.card}>
            {image ? (
              <Image source={image} style={fillImage} resizeMode="cover" accessible={false} />
            ) : null}
            <FadeScrim edge="bottom" height="75%" peak={0.65} />
            <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
              {c.name}
            </Text>
            <View style={styles.arrow}>
              <Ionicons name="chevron-forward" size={14} color={colors.white} />
            </View>
            {active ? (
              <>
                <View style={styles.frame} pointerEvents="none" />
                <View style={styles.check}>
                  <Ionicons name="checkmark" size={14} color={colors.white} />
                </View>
              </>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  card: {
    flex: 1,
    height: CARD_HEIGHT,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.forestDeep,
  },
  label: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm + 22 + 4,
    bottom: spacing.sm,
    fontSize: 13,
    fontWeight: '800',
    color: colors.white,
  },
  arrow: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  check: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
