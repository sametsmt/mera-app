import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ListingCardTile } from '@/components/listing/ListingCardTile';
import type { ListingListItem } from '@/lib/listings';
import { spacing } from '@/theme';

const TILE_RATIO = 0.58;
const TILE_GAP = spacing.sm + 4;

type Props = { items: ListingListItem[]; onOpen: (id: string) => void };

// Yatay kaydırmalı büyük kart şeridi. Kart genişliği ekranın %58'i: ikinci kartın kenarı görünür, kaydırma belli olur.
// Üst bileşenin yatay dolgusu (spacing.md) kadar negatif kenar boşluğu verilir; şerit ekran kenarına kadar uzanır.
export function NearbyStrip({ items, onOpen }: Props) {
  const { width } = useWindowDimensions();
  const tileWidth = Math.round(width * TILE_RATIO);
  return (
    <View style={styles.bleed}>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <ListingCardTile item={item} onPress={onOpen} width={tileWidth} />}
        showsHorizontalScrollIndicator={false}
        snapToInterval={tileWidth + TILE_GAP}
        decelerationRate="fast"
        snapToAlignment="start"
        ItemSeparatorComponent={() => <View style={{ width: TILE_GAP }} />}
        contentContainerStyle={styles.content}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -spacing.md },
  content: { paddingHorizontal: spacing.md },
});
