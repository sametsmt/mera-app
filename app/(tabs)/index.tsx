import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/listing/ChipGroup';
import { CARD_GAP, CARD_HEIGHT, ListingCard } from '@/components/listing/ListingCard';
import { ListingSkeleton } from '@/components/listing/ListingSkeleton';
import { useListingFeed } from '@/hooks/useListingFeed';
import { useReferenceData } from '@/hooks/useReferenceData';
import type { ListingListItem } from '@/lib/listings';
import { colors, fontSize, spacing } from '@/theme';

const ALL = 0;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { categories } = useReferenceData();
  const [category, setCategory] = useState<number>(ALL);
  const feed = useListingFeed(category === ALL ? null : category);

  const { silentRefresh } = feed;
  useFocusEffect(
    useCallback(() => {
      silentRefresh();
    }, [silentRefresh]),
  );

  const open = useCallback(
    (id: string) => router.push({ pathname: '/listing/[id]', params: { id } }),
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: ListingListItem }) => <ListingCard item={item} onPress={open} />,
    [open],
  );

  const showSkeleton = feed.loading;
  const showError = !feed.loading && feed.error && feed.items.length === 0;
  const showEmpty = !feed.loading && !feed.error && feed.items.length === 0;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.brand}>MERA</Text>
        <View style={styles.chips}>
          <ChipGroup
            options={[
              { value: ALL, label: 'Tümü' },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
            selected={category}
            onSelect={(v) => setCategory(v ?? ALL)}
          />
        </View>
      </View>

      {showSkeleton ? (
        <View style={styles.list}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={{ marginBottom: CARD_GAP }}>
              <ListingSkeleton />
            </View>
          ))}
        </View>
      ) : showError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{feed.error}</Text>
          <Button title="Tekrar dene" variant="outline" onPress={feed.retry} style={styles.action} />
        </View>
      ) : showEmpty ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Henüz ilan yok</Text>
          <Text style={styles.muted}>İlk ilanı siz verin.</Text>
          <Button title="İlan Ver" onPress={() => router.navigate('/post')} style={styles.action} />
        </View>
      ) : (
        <FlatList
          data={feed.items}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          getItemLayout={(_, index) => ({
            length: CARD_HEIGHT + CARD_GAP,
            offset: (CARD_HEIGHT + CARD_GAP) * index,
            index,
          })}
          ItemSeparatorComponent={() => <View style={{ height: CARD_GAP }} />}
          onEndReached={feed.loadMore}
          onEndReachedThreshold={0.5}
          refreshing={feed.refreshing}
          onRefresh={feed.refresh}
          initialNumToRender={8}
          windowSize={7}
          ListFooterComponent={
            feed.loadingMore ? (
              <ActivityIndicator style={styles.footer} color={colors.primary} />
            ) : feed.moreError ? (
              <Pressable onPress={feed.loadMore} style={styles.footer} accessibilityRole="button">
                <Text style={styles.errorText}>Daha fazla yüklenemedi. Tekrar dene</Text>
              </Pressable>
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  brand: { fontSize: fontSize.xl, fontWeight: '800', letterSpacing: 4, color: colors.primary },
  chips: {},
  list: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.sm },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  muted: { fontSize: fontSize.md, color: colors.textMuted },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
});
