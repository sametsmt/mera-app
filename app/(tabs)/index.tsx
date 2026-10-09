import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/brand/BrandLogo';
import { Button } from '@/components/Button';
import { NotificationBell } from '@/components/NotificationBell';
import { CategoryCards } from '@/components/listing/CategoryCards';
import {
  FeedFilterSheet,
  NO_FILTERS,
  activeFilterCount,
  type AppliedFilters,
} from '@/components/listing/FeedFilterSheet';
import { ListingCardCompact } from '@/components/listing/ListingCardCompact';
import { NearbyBand } from '@/components/listing/NearbyBand';
import { NearbyStrip } from '@/components/listing/NearbyStrip';
import { ListingSkeleton } from '@/components/listing/ListingSkeleton';
import { useBlocksVersion } from '@/hooks/useBlocksVersion';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useListingFeed } from '@/hooks/useListingFeed';
import { useNearbyListings } from '@/hooks/useNearbyListings';
import { useReferenceData } from '@/hooks/useReferenceData';
import type { ListingListItem } from '@/lib/listings';
import { TAB_BAR_PROTRUSION } from '@/components/navigation/MeraTabBar';
import { MAX_SEARCH_LENGTH } from '@/lib/escapeLike';
import { NEARBY_LIMIT } from '@/lib/nearby';
import { useAuth } from '@/providers/AuthProvider';
import { useLocation } from '@/providers/LocationProvider';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

const ALL = 0;
const SEARCH_DEBOUNCE_MS = 400;
const CARD_GAP = spacing.sm + 4;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { categories } = useReferenceData();
  const [category, setCategory] = useState<number>(ALL);
  const [searchText, setSearchText] = useState('');
  const [applied, setApplied] = useState<AppliedFilters>(NO_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  // Yazma durunca (400 ms) ya da klavyedeki "Ara" tuşuyla (flush) sorgulanır.
  const { debounced: query, flush: flushQuery } = useDebouncedValue(searchText.trim(), SEARCH_DEBOUNCE_MS);
  const feed = useListingFeed({
    categoryId: category === ALL ? null : category,
    query,
    city: applied.city,
    minPrice: applied.minPrice,
    maxPrice: applied.maxPrice,
  });

  // Engel listesi değişince (engelle / engeli kaldır) feed mevcut sıfırlama yolundan baştan yüklenir.
  const blocksVersion = useBlocksVersion();
  const seenBlocksVersion = useRef(blocksVersion);
  const { retry } = feed;
  useEffect(() => {
    if (seenBlocksVersion.current === blocksVersion) return;
    seenBlocksVersion.current = blocksVersion;
    retry();
  }, [blocksVersion, retry]);

  const filterCount = activeFilterCount(applied);
  // Kategori de kriter sayılır: boş sonuç ekranı "ilan yok" yerine "kriterlere uygun ilan yok" der.
  const hasCriteria = query.length > 0 || filterCount > 0 || category !== ALL;

  function clearAll() {
    setSearchText('');
    flushQuery('');
    setApplied(NO_FILTERS);
    setCategory(ALL);
  }

  // "Sana en yakın ilanlar": profil konumu varsa ve arama/filtre/kategori aktif değilse gösterilir.
  const { session } = useAuth();
  const location = useLocation();
  const nearby = useNearbyListings({
    city: location.city,
    district: location.district,
    userId: session?.user.id,
    enabled: location.hasLocation && !hasCriteria,
  });

  const { silentRefresh } = feed;
  const { refresh: refreshLocation } = location;
  const { refresh: refreshNearby } = nearby;
  useFocusEffect(
    useCallback(() => {
      silentRefresh();
      // Profilden konum değişmiş olabilir: konumu sessizce yeniden oku (değişirse yakın bölüm yeniden çekilir),
      // aynı konumda ise yakın ilanları tazele.
      refreshLocation(true);
      refreshNearby();
    }, [silentRefresh, refreshLocation, refreshNearby]),
  );

  const open = useCallback(
    (id: string) => router.push({ pathname: '/listing/[id]', params: { id } }),
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: ListingListItem }) => <ListingCardCompact item={item} onPress={open} />,
    [open],
  );

  const showSkeleton = feed.loading;
  const showError = !feed.loading && feed.error && feed.items.length === 0;
  const showEmpty = !feed.loading && !feed.error && feed.items.length === 0;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.topRow}>
          <BrandLogo tone="onLight" size="sm" align="start" showSlogan={false} />
          <View style={styles.topActions}>
            {/* typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur. */}
            <NotificationBell onPress={() => router.push('/notifications' as Href)} />
            <Pressable
              onPress={() => router.push('/favorites' as Href)}
              hitSlop={8}
              style={styles.heartButton}
              accessibilityRole="button"
              accessibilityLabel="Favorilerim">
              <Ionicons name="heart-outline" size={26} color={colors.ink} />
            </Pressable>
          </View>
        </View>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.inkMuted} />
            <TextInput
              style={styles.searchInput}
              value={searchText}
              onChangeText={setSearchText}
              placeholder="İlan başlığında ara"
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              onSubmitEditing={() => flushQuery()}
              maxLength={MAX_SEARCH_LENGTH}
              autoCorrect={false}
              accessibilityLabel="İlan ara"
            />
            {searchText.length > 0 ? (
              <Pressable
                onPress={() => {
                  setSearchText('');
                  flushQuery('');
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Aramayı temizle">
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => setFilterOpen(true)}
            style={styles.filterButton}
            accessibilityRole="button"
            accessibilityLabel={filterCount > 0 ? `Filtreler, ${filterCount} aktif` : 'Filtreler'}>
            <Ionicons name="options-outline" size={22} color={colors.ink} />
            {filterCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{filterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        <CategoryCards categories={categories} selected={category} noneValue={ALL} onSelect={setCategory} />
      </View>

      {showSkeleton ? (
        <View style={styles.list}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={{ marginBottom: CARD_GAP }}>
              <ListingSkeleton compact />
            </View>
          ))}
        </View>
      ) : showError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{feed.error}</Text>
          <Button title="Tekrar dene" variant="outline" onPress={feed.retry} style={styles.action} />
        </View>
      ) : showEmpty ? (
        hasCriteria ? (
          <View style={styles.center}>
            <Text style={styles.emptyTitle}>Aradığın kriterlere uygun ilan bulunamadı</Text>
            <Button title="Filtreleri temizle" variant="outline" onPress={clearAll} style={styles.action} />
          </View>
        ) : (
          <View style={styles.center}>
            <Text style={styles.emptyTitle}>Henüz ilan yok</Text>
            <Text style={styles.muted}>İlk ilanı siz verin.</Text>
            <Button title="İlan Ver" onPress={() => router.navigate('/post')} style={styles.action} />
          </View>
        )
      ) : (
        <FlatList
          data={feed.items}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, styles.listTopless]}
          // Kart yüksekliği içeriğe göre değişir ("Pazarlık payı var" çipi ayrı satırda): getItemLayout kullanılmaz.
          ListHeaderComponent={
            <>
              {nearby.items.length > 0 ? (
                <NearbyBand>
                  <View style={[styles.listHeading, styles.headingRow, styles.bandHeading]}>
                    <View style={styles.headingText}>
                      <Text style={styles.listTitle}>Sana en yakın ilanlar</Text>
                      <Text style={[styles.listSub, styles.bandSub]}>
                        {location.district} / {location.city}
                      </Text>
                    </View>
                    {/* Şeritte 5 ilandan azı varsa şerit zaten tüm listeyi gösterir. */}
                    {nearby.items.length >= NEARBY_LIMIT ? (
                      <Pressable
                        // typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur.
                        onPress={() => router.push('/nearby' as Href)}
                        hitSlop={10}
                        style={styles.seeAll}
                        accessibilityRole="button"
                        accessibilityLabel="Yakındaki tüm ilanları gör">
                        <Text style={styles.seeAllText}>Tümünü gör</Text>
                        <Ionicons name="chevron-forward" size={14} color={colors.primaryDark} />
                      </Pressable>
                    ) : null}
                  </View>
                  <NearbyStrip items={nearby.items} onOpen={open} userCity={location.city} />
                </NearbyBand>
              ) : null}
              <View style={[styles.listHeading, nearby.items.length === 0 && styles.headingNoBand]}>
                <Text style={styles.listTitle}>İlanlar</Text>
                <Text style={styles.listSub}>{applied.city ?? 'Tüm iller'}</Text>
              </View>
            </>
          }
          ItemSeparatorComponent={() => <View style={{ height: CARD_GAP }} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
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

      <FeedFilterSheet
        visible={filterOpen}
        applied={applied}
        onApply={(f) => {
          setApplied(f);
          setFilterOpen(false);
        }}
        onClear={() => {
          setApplied(NO_FILTERS);
          setFilterOpen(false);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  heartButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, fontSize: fontSize.md, color: colors.ink, paddingVertical: spacing.sm },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.white },
  // Band içi başlık satırı: yatay dolgu band içinde verilir (band kenardan kenara).
  bandHeading: { paddingHorizontal: spacing.md, paddingTop: 0 },
  bandSub: { color: colors.inkSoft },
  listHeading: { paddingTop: spacing.sm, paddingBottom: spacing.sm + 4, gap: 2 },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  headingText: { flex: 1, gap: 2 },
  // Başlığın ilk satırıyla aynı hizada (başlık satır yüksekliği ~24, bağlantı ~18).
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 3 },
  seeAllText: { fontSize: typeScale.caption, fontWeight: '600', color: colors.primaryDark },
  listTitle: { fontSize: typeScale.section, fontWeight: '800', color: colors.ink },
  listSub: { fontSize: typeScale.caption, color: colors.inkMuted },
  // Alt dolgu: alt çubuğun taşma payı (İlan Ver düğmesi) son ilanın üstüne binmesin.
  list: { padding: spacing.md, paddingBottom: spacing.xl + TAB_BAR_PROTRUSION },
  // Liste başlığının üst boşluğu yok: kategori kartları ile band arası band'ın kendi kenar boşluğuyla belirlenir.
  listTopless: { paddingTop: 0 },
  // Band yokken "İlanlar" başlığı kategori kartlarına yapışmasın.
  headingNoBand: { paddingTop: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.sm },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  muted: { fontSize: fontSize.md, color: colors.textMuted },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
});
