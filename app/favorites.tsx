import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CARD_GAP } from '@/components/listing/ListingCard';
import { ListingCardCompact } from '@/components/listing/ListingCardCompact';
import { ListingSkeleton } from '@/components/listing/ListingSkeleton';
import { FAVORITES_LIMIT, fetchFavorites } from '@/lib/favorites';
import type { ListingListItem } from '@/lib/listings';
import { useAuth } from '@/providers/AuthProvider';
import { useFavorites } from '@/providers/FavoritesProvider';
import { colors, fontSize, spacing } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; items: ListingListItem[] };

export default function FavoritesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { isFavorite } = useFavorites();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const loaded = useRef(false);

  // Kalbi kapatılan kart ekranda kalır (kalp boşalır); temizlik ekrandan çıkarken ve yenilemede yapılır.
  const isFavoriteRef = useRef(isFavorite);
  useEffect(() => {
    isFavoriteRef.current = isFavorite;
  }, [isFavorite]);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const items = await fetchFavorites(userId); // sonuç yalnızca güncel favorileri içerir
      setState({ kind: 'ready', items });
      loaded.current = true;
    } catch {
      if (!loaded.current) setState({ kind: 'error' });
    }
  }, [userId]);

  // Odaklanınca sessizce tazelenir; ekrandan çıkarken kalbi kapalı kartlar listeden atılır.
  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        setState((s) =>
          s.kind === 'ready' ? { kind: 'ready', items: s.items.filter((i) => isFavoriteRef.current(i.id)) } : s,
        );
      };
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
        <Text style={styles.errorText}>Favorileriniz yüklenemedi. Lütfen tekrar deneyin.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={retry} style={styles.action} />
      </View>
    );
  }

  if (state.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Henüz favori ilanınız yok</Text>
        <Text style={styles.muted}>Beğendiğiniz ilanlardaki kalbe dokunarak buraya ekleyin.</Text>
        <Button title="İlanlara Göz At" onPress={() => router.navigate('/')} style={styles.action} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.flex}
      data={state.items}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => <ListingCardCompact item={item} onPress={open} />}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: CARD_GAP }} />}
      refreshing={refreshing}
      onRefresh={refresh}
      ListFooterComponent={
        state.items.length >= FAVORITES_LIMIT ? (
          <Text style={styles.limitNote}>En yeni {FAVORITES_LIMIT} favori gösteriliyor.</Text>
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
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  muted: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
  limitNote: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center', paddingTop: spacing.md },
});
