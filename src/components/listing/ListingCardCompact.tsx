import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { metaLine } from '@/components/listing/listingMeta';
import { formatPrice, relativeTime } from '@/lib/format';
import { listingImageUrl, type ListingListItem } from '@/lib/listings';
import { colors, radius, spacing, typeScale } from '@/theme';

const PADDING = spacing.sm + 4;
const THUMB = 96;

type Props = { item: ListingListItem; onPress: (id: string) => void };

// Ana Sayfa ve Favorilerim için kompakt kart. İlanlarım (ownerView) ListingCard'ı kullanmaya devam eder.
// Yükseklik içeriğe göre değişir ("Pazarlık payı var" çipi kendi satırındadır); sabit yükseklik varsayılmaz.
function ListingCardCompactBase({ item, onPress }: Props) {
  const cover = item.listing_images.length
    ? [...item.listing_images].sort((a, b) => a.position - b.position)[0]
    : null;
  const meta = metaLine(item);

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
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        {meta ? (
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        <Text style={styles.price} numberOfLines={1}>
          {formatPrice(item.price)}
        </Text>
        {item.price_negotiable ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>Pazarlık payı var</Text>
          </View>
        ) : null}
        <View style={styles.footerRow}>
          <View style={styles.location}>
            <Ionicons name="location-outline" size={14} color={colors.inkMuted} />
            <Text style={styles.meta} numberOfLines={1}>
              {item.city} / {item.district}
            </Text>
          </View>
          <Text style={[styles.meta, styles.time]} numberOfLines={1}>
            {relativeTime(item.created_at)}
          </Text>
        </View>
      </View>

      {/* Kartın sağ üstünde; kendi ilanında FavoriteButton zaten görünmez. */}
      <FavoriteButton listingId={item.id} sellerId={item.seller_id} size={22} style={styles.heart} />
    </Pressable>
  );
}

export const ListingCardCompact = memo(ListingCardCompactBase);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: PADDING,
    padding: PADDING,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    shadowColor: colors.black,
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.md, backgroundColor: colors.surface },
  // Sağ üstteki kalbe yer bırakmak için sağ boşluk.
  body: { flex: 1, minWidth: 0, gap: 2, paddingRight: spacing.lg + 4 },
  title: { fontSize: typeScale.body, lineHeight: 21, fontWeight: '600', color: colors.ink },
  meta: { fontSize: typeScale.caption, lineHeight: 18, color: colors.inkMuted },
  price: { fontSize: typeScale.title, lineHeight: 24, fontWeight: '800', color: colors.primary },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(226, 167, 46, 0.18)',
  },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: '#8A6410' },
  // Konum ve zaman aynı satırda; çip ve fiyat ayrı satırlarda olduğundan üst üste binmez.
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: 2 },
  location: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 2 },
  time: { flexShrink: 0 },
  heart: { position: 'absolute', top: PADDING - 2, right: PADDING - 2, width: 32, height: 32 },
});
