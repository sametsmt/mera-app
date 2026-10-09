import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { compactAge, compactWeight } from '@/components/listing/listingMeta';
import { formatPrice } from '@/lib/format';
import { listingImageUrl, type ListingListItem } from '@/lib/listings';
import { colors, radius, spacing, typeScale } from '@/theme';

const PADDING = spacing.sm + 2;
const HEART_BOX = 34;
// Fiyat 20 + başlık (en çok 2 satır) 42 + konum/ırk 18 + yaş · kilo (en çok 2 satır) 36 + aralar 6 + dikey dolgu:
// başlığı ya da meta satırı kısa olan kart da aynı yükseklikte kalsın (yatay şeritte kartların altı hizalı olsun).
const BODY_MIN_HEIGHT = 20 + 42 + 18 + 2 * 18 + 6 + PADDING * 2;
// Fotoğraf çerçevesi pencereden bu kadar yüksektir ve pencerenin üstüne hizalanır: cover dikey kırpmada üst kısım
// daha çok görünür (hayvanın başı). RN Image'ın contentPosition'ı yok, expo-image projede yok.
const PHOTO_FRAME_FACTOR = 1.3;

// "457 kg", "3 yaş", "6 ay" tek parça kalsın: sayı ile birim arasına bölünmeyen boşluk. Satır yalnızca " · " ayırıcılarında
// ve birimler arasında kırılır. Yalnızca tile'a uygulanır; metaLine (kompakt kart, detay) değişmez.
function keepUnitsTogether(text: string): string {
  // \b Türkçe harfleri (ş) kelime saymaz; bu yüzden Unicode harf kontrolü.
  return text.replace(/(\d) (kg|yaş|ay)(?!\p{L})/gu, '$1\u00A0$2');
}

type Props = {
  item: ListingListItem;
  onPress: (id: string) => void;
  width: number;
  // Kullanıcının ili: ilan aynı ildeyse yalnızca ilçe, farklı ildeyse "İl / İlçe" gösterilir.
  userCity?: string | null;
};

// Ana Sayfa "Sana en yakın ilanlar" şeridi için kart: 3:2 fotoğraf, sağ üstte kalp; altında fiyat, başlık (en çok
// 2 satır), konum · ırk (tek satır, ırk sığmazsa kesilir), yaş · kilo. Fotoğraf tam boyuttan (path) yüklenir; yüklenirken CoverPlaceholder arkada durur.
function ListingCardTileBase({ item, onPress, width, userCity }: Props) {
  const cover = item.listing_images.length
    ? [...item.listing_images].sort((a, b) => a.position - b.position)[0]
    : null;
  const ageWeight = [compactAge(item.age_months), compactWeight(item.weight_kg)].filter((p): p is string => !!p);
  const meta = ageWeight.length > 0 ? keepUnitsTogether(ageWeight.join(' · ')) : null;
  const breed = item.breeds?.name ?? item.animal_classes?.name ?? null;
  const place = userCity && item.city === userCity ? item.district : `${item.city} / ${item.district}`;
  const locationLine = breed ? `${place} · ${breed}` : place;
  const photoHeight = Math.round((width * 2) / 3);
  const frameHeight = Math.round(photoHeight * PHOTO_FRAME_FACTOR);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.card, { width }, pressed && { opacity: 0.85 }]}>
      {/* Dışta gölge (iOS'ta overflow: hidden gölgeyi keser), içte yarıçapa göre kırpma. */}
      <View style={styles.clip}>
      <View style={{ width, height: photoHeight, overflow: 'hidden' }}>
        <CoverPlaceholder slug={item.categories?.slug} style={{ width, height: photoHeight }} />
        {cover ? (
          // Açık width/height: stil kapsayıcıdan bağımsız, görsel kendi boyutuna güvenmez.
          <Image
            source={{ uri: listingImageUrl(cover.path) }}
            style={{ position: 'absolute', top: 0, left: 0, width, height: frameHeight }}
            resizeMode="cover"
            accessible={false}
          />
        ) : null}
        <View style={styles.heartWrap}>
          <FavoriteButton listingId={item.id} sellerId={item.seller_id} size={18} style={styles.heart} />
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.price} numberOfLines={1}>
          {formatPrice(item.price)}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.location}>
          <Ionicons name="location-outline" size={14} color={colors.inkMuted} />
          <Text style={[styles.meta, styles.locationText]} numberOfLines={1}>
            {locationLine}
          </Text>
        </View>
        {meta ? (
          <Text style={styles.meta} numberOfLines={2}>
            {meta}
          </Text>
        ) : null}
      </View>
      </View>
    </Pressable>
  );
}

export const ListingCardTile = memo(ListingCardTileBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    shadowColor: colors.black,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  clip: { overflow: 'hidden', borderRadius: radius.lg },
  // Kalp fotoğrafın üstünde okunsun diye yarı saydam beyaz yuvarlak zemin; FavoriteButton'un hitSlop'u (10) dokunma alanını ~54 pt yapar.
  heartWrap: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: HEART_BOX,
    height: HEART_BOX,
    borderRadius: HEART_BOX / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  heart: { width: HEART_BOX, height: HEART_BOX },
  body: { minHeight: BODY_MIN_HEIGHT, padding: PADDING, gap: 2 },
  price: { fontSize: typeScale.body, lineHeight: 20, fontWeight: '800', color: colors.primary },
  title: { fontSize: typeScale.body, lineHeight: 21, fontWeight: '700', color: colors.ink },
  meta: { fontSize: typeScale.caption, lineHeight: 18, color: colors.inkMuted },
  location: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  locationText: { flex: 1, minWidth: 0 },
});
