import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { CARD_GAP } from '@/components/listing/ListingCard';
import { ListingCardCompact } from '@/components/listing/ListingCardCompact';
import { ListingSkeleton } from '@/components/listing/ListingSkeleton';
import { useBlocksVersion } from '@/hooks/useBlocksVersion';
import { useNearbyFeed } from '@/hooks/useNearbyFeed';
import { useAuth } from '@/providers/AuthProvider';
import { useLocation } from '@/providers/LocationProvider';
import { colors, fontSize, spacing } from '@/theme';

// Ana Sayfa "Sana en yakın ilanlar" şeridinin "Tümünü gör" ekranı: aynı ilçe, sonra aynı ilin diğer ilçeleri.
export default function NearbyScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const location = useLocation();
  const feed = useNearbyFeed({ city: location.city, district: location.district, userId: session?.user.id });

  // Engel listesi değişince baştan yüklenir (Ana Sayfa ile aynı yol).
  const blocksVersion = useBlocksVersion();
  const seenBlocksVersion = useRef(blocksVersion);
  const { retry } = feed;
  useEffect(() => {
    if (seenBlocksVersion.current === blocksVersion) return;
    seenBlocksVersion.current = blocksVersion;
    retry();
  }, [blocksVersion, retry]);

  const open = useCallback(
    (id: string) => router.push({ pathname: '/listing/[id]', params: { id } }),
    [router],
  );

  if (feed.loading) {
    return (
      <View style={styles.list}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ marginBottom: CARD_GAP }}>
            <ListingSkeleton compact />
          </View>
        ))}
      </View>
    );
  }

  if (feed.error && feed.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{feed.error}</Text>
        <Button title="Tekrar dene" variant="outline" onPress={feed.retry} style={styles.action} />
      </View>
    );
  }

  if (feed.items.length === 0) {
    return (
      <EmptyState
        icon="location-outline"
        title="Yakınında henüz ilan yok"
        text="Çevrende yeni ilan yayınlandığında burada görünecek."
      />
    );
  }

  return (
    <FlatList
      style={styles.flex}
      data={feed.items}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => <ListingCardCompact item={item} onPress={open} />}
      contentContainerStyle={styles.list}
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
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingBottom: spacing.xl, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
});
