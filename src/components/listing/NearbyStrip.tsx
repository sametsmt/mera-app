import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ListingCardTile } from '@/components/listing/ListingCardTile';
import type { ListingListItem } from '@/lib/listings';
import { spacing } from '@/theme';

const TILE_GAP = spacing.sm + 4;
// Üçüncü kartın görünen kenarı: şeridin kaydırılabildiği belli olsun.
const PEEK = 28;

type Props = { items: ListingListItem[]; onOpen: (id: string) => void; userCity?: string | null };

// Yatay kaydırmalı büyük kart şeridi. İki tam kart ve üçüncünün kenarı görünür.
// Kenardan kenara yerleşim NearbyBand'dedir: şerit kapsayıcının tam genişliğini kullanır.
export function NearbyStrip({ items, onOpen, userCity }: Props) {
  const { width } = useWindowDimensions();
  // İki tam kart + aradaki boşluklar + sol kenar boşluğu + üçüncünün kenarı ekrana sığar.
  const tileWidth = Math.floor((width - spacing.md - 2 * TILE_GAP - PEEK) / 2);
  return (
    <FlatList
        horizontal
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <ListingCardTile item={item} onPress={onOpen} width={tileWidth} userCity={userCity} />}
        showsHorizontalScrollIndicator={false}
        snapToInterval={tileWidth + TILE_GAP}
        decelerationRate="fast"
        snapToAlignment="start"
        ItemSeparatorComponent={() => <View style={{ width: TILE_GAP }} />}
        contentContainerStyle={styles.content}
      />
  );
}

const styles = StyleSheet.create({
  // Alttaki dolgu kart gölgesinin liste sınırında kesilmemesi için.
  content: { paddingHorizontal: spacing.md, paddingBottom: 8 },
});
