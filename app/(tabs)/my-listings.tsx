import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CARD_GAP } from '@/components/listing/ListingCard';
import { ListingCardCompact } from '@/components/listing/ListingCardCompact';
import { ListingSkeleton } from '@/components/listing/ListingSkeleton';
import { TAB_BAR_PROTRUSION } from '@/components/navigation/MeraTabBar';
import { fetchMyListings, type ListingListItem } from '@/lib/listings';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, spacing } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; items: ListingListItem[] };

export default function MyListingsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const items = await fetchMyListings(userId);
      setState({ kind: 'ready', items });
      loaded.current = true;
    } catch {
      // Liste zaten gösteriliyorsa sessiz tazeleme hatası görünmez.
      if (!loaded.current) setState({ kind: 'error' });
    }
  }, [userId]);

  // İlk açılışta iskelet; detay/düzenleme/silmeden dönüşte sessizce tazelenir.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const retry = useCallback(() => {
    loaded.current = false;
    setState({ kind: 'loading' });
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const open = useCallback(
    (id: string) => router.push({ pathname: '/listing/[id]', params: { id } }),
    [router],
  );

  if (state.kind === 'loading') {
    return (
      <View style={styles.list}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ marginBottom: CARD_GAP }}>
            <ListingSkeleton compact />
          </View>
        ))}
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>İlanlarınız yüklenemedi. Lütfen tekrar deneyin.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={retry} style={styles.action} />
      </View>
    );
  }

  if (state.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Henüz ilanınız yok</Text>
        <Text style={styles.muted}>İlk ilanınızı vererek başlayın.</Text>
        <Button title="İlan Ver" onPress={() => router.navigate('/post')} style={styles.action} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.flex}
      data={state.items}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => <ListingCardCompact item={item} onPress={open} ownerView />}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: CARD_GAP }} />}
      refreshing={refreshing}
      onRefresh={refresh}
      ListFooterComponent={refreshing ? <ActivityIndicator color={colors.primary} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  // Alt dolgu: alt çubuğun taşma payı (İlan Ver düğmesi) son kartın üstüne binmesin.
  list: { padding: spacing.md, paddingBottom: spacing.xl + TAB_BAR_PROTRUSION, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  muted: { fontSize: fontSize.md, color: colors.textMuted },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
