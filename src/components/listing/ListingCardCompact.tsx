import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { metaLine } from '@/components/listing/listingMeta';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { formatPrice, relativeTime } from '@/lib/format';
import { displayStatus, remainingText } from '@/lib/listingStatus';
import { listingImageUrl, type ListingListItem } from '@/lib/listings';
import { colors, radius, spacing, typeScale } from '@/theme';

const PADDING = spacing.sm + 4;
const THUMB = 96;
const HEART_SIZE = 22;
const HEART_BOX = 44;
// Kutu içinde ortalı simgenin sağ kenarı = kart kenarından PADDING.
const HEART_INSET = PADDING - (HEART_BOX - HEART_SIZE) / 2;

// ownerView: İlanlarım satırı (kalp, zaman, çip ve ırk/yaş/kilo yok; durum çipi, kalan süre ve ok var).
type Props = { item: ListingListItem; onPress: (id: string) => void; ownerView?: boolean };

// İlanlarım satırı. Durum çipi ve kalan süre eski İlanlarım kartıyla aynı işlevlerden gelir
// (displayStatus, remainingText); karta dokununca detay açılır.
function OwnerRow({ item, onPress }: Omit<Props, 'ownerView'>) {
  const cover = item.listing_images.length
    ? [...item.listing_images].sort((a, b) => a.position - b.position)[0]
    : null;
  const remaining = remainingText(item);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      {cover ? (
        <Image source={{ uri: listingImageUrl(cover.thumb_path ?? cover.path) }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <CoverPlaceholder slug={item.categories?.slug} style={styles.thumb} />
      )}
      <View style={[styles.body, styles.ownerBody]}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.price} numberOfLines={1}>
          {formatPrice(item.price)}
        </Text>
        <View style={styles.location}>
          <Ionicons name="location-outline" size={14} color={colors.inkMuted} />
          <Text style={[styles.meta, styles.locationText]} numberOfLines={1}>
            {item.city} / {item.district}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <StatusBadge status={displayStatus(item)} solid />
          {remaining ? (
            <Text style={[styles.meta, styles.locationText]} numberOfLines={1}>
              {remaining}
            </Text>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} style={styles.chevron} />
    </Pressable>
  );
}

// Ana Sayfa ve Favorilerim için kompakt kart. İlanlarım (ownerView) ListingCard'ı kullanmaya devam eder.
// Yükseklik içeriğe göre değişir ("Pazarlık payı var" çipi kendi satırındadır); sabit yükseklik varsayılmaz.
function ListingCardCompactBase({ item, onPress, ownerView }: Props) {
  if (ownerView) return <OwnerRow item={item} onPress={onPress} />;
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
        <Text style={[styles.title, styles.titleSpace]} numberOfLines={1}>
          {item.title}
        </Text>
        {meta ? (
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        {/* Fiyat solda, zaman sağda: uzun fiyat kısalır, zaman asla kesilmez. */}
        <View style={styles.priceRow}>
          <Text style={styles.price} numberOfLines={1}>
            {formatPrice(item.price)}
          </Text>
          <Text style={[styles.meta, styles.time]} numberOfLines={1}>
            {relativeTime(item.created_at)}
          </Text>
        </View>
        {item.price_negotiable ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>Pazarlık payı var</Text>
          </View>
        ) : null}
        {/* Konum kendi satırında, gövdenin tam genişliğinde. */}
        <View style={styles.location}>
          <Ionicons name="location-outline" size={14} color={colors.inkMuted} />
          <Text style={[styles.meta, styles.locationText]} numberOfLines={1}>
            {item.city} / {item.district}
          </Text>
        </View>
      </View>

      {/* Kartın sağ üstünde; kendi ilanında FavoriteButton zaten görünmez. */}
      <FavoriteButton listingId={item.id} sellerId={item.seller_id} size={HEART_SIZE} style={styles.heart} />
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
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: typeScale.body, lineHeight: 21, fontWeight: '600', color: colors.ink },
  // Sağ üstteki kalbe yalnızca başlık satırında yer bırakılır; diğer satırlar tam genişliği kullanır.
  titleSpace: { marginRight: HEART_BOX - HEART_INSET - PADDING + spacing.xs },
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
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  location: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  locationText: { flex: 1, minWidth: 0 },
  time: { flexShrink: 0 },
  ownerBody: { justifyContent: 'center', paddingRight: spacing.lg },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  chevron: { position: 'absolute', right: PADDING, top: '50%', marginTop: -10 },
  // 44 px'lik dokunma alanı kartın içinde kalır (kart sınırı dışına taşan hitSlop'a güvenilmez). Simge ortalı: sağ kenarı
  // kart kenarından PADDING (zaman metniyle aynı iç boşluk) kadar içeride bitsin diye kutu sağdan HEART_INSET kadar kayar.
  heart: { position: 'absolute', top: 0, right: HEART_INSET, width: HEART_BOX, height: HEART_BOX },
});
