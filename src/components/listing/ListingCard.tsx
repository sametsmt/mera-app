import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { formatPrice, relativeTime } from '@/lib/format';
import { listingImageUrl, type ListingListItem } from '@/lib/listings';
import { colors, radius, spacing } from '@/theme';

// Sabit yükseklik: FlatList getItemLayout ile pürüzsüz kaydırma.
export const CARD_HEIGHT = 128;
export const CARD_GAP = 10;
const PADDING = 12;
const THUMB = CARD_HEIGHT - PADDING * 2;

type Props = { item: ListingListItem; onPress: (id: string) => void };

function ListingCardBase({ item, onPress }: Props) {
  const cover = item.listing_images.length
    ? [...item.listing_images].sort((a, b) => a.position - b.position)[0]
    : null;
  const sub = [item.animal_classes?.name, item.breeds?.name].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      {/* thumb_path null ise (0003 öncesi eski kayıtlar) tam boyuta (path) düşer. */}
      {cover ? (
        <Image source={{ uri: listingImageUrl(cover.thumb_path ?? cover.path) }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <CoverPlaceholder slug={item.categories?.slug} style={styles.thumb} />
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.price} numberOfLines={1}>
          {formatPrice(item.price)}
        </Text>
        {item.price_negotiable ? <Text style={styles.tag}>Pazarlık payı var</Text> : null}
        <Text style={styles.meta} numberOfLines={1}>
          {item.city} / {item.district}
        </Text>
        <View style={styles.row}>
          <Text style={[styles.meta, styles.sub]} numberOfLines={1}>
            {sub}
          </Text>
          <Text style={[styles.meta, styles.time]} numberOfLines={1}>
            {relativeTime(item.created_at)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export const ListingCard = memo(ListingCardBase);

const styles = StyleSheet.create({
  card: {
    height: CARD_HEIGHT,
    flexDirection: 'row',
    gap: spacing.sm + 2,
    padding: PADDING,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.sm, backgroundColor: colors.surface },
  body: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, lineHeight: 19, fontWeight: '600', color: colors.text },
  price: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: colors.primary },
  tag: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: colors.accent },
  meta: { fontSize: 12, lineHeight: 15, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.sm },
  sub: { flex: 1, minWidth: 0 },
  time: { flexShrink: 0 },
});
