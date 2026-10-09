import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ListingCardTile } from '@/components/listing/ListingCardTile';
import type { ListingListItem } from '@/lib/listings';
import { spacing } from '@/theme';

const TILE_GAP = spacing.sm + 4;
// Üçüncü kartın görünen kenarı: şeridin kaydırılabildiği belli olsun.
const PEEK = 28;

type Props = { items: ListingListItem[]; onOpen: (id: string) => void };

// Yatay kaydırmalı büyük kart şeridi. İki tam kart ve üçüncünün kenarı görünür.
// Üst bileşenin yatay dolgusu (spacing.md) kadar negatif kenar boşluğu verilir; şerit ekran kenarına kadar uzanır.
export function NearbyStrip({ items, onOpen }: Props) {
  const { width } = useWindowDimensions();
  // İki tam kart + aradaki boşluklar + sol kenar boşluğu + üçüncünün kenarı ekrana sığar.
  const tileWidth = Math.floor((width - spacing.md - 2 * TILE_GAP - PEEK) / 2);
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
