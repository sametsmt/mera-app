import { useCallback, useEffect, useRef, useState } from 'react';

import { PAGE_SIZE, type ListingListItem } from '@/lib/listings';
import { fetchNearbyPage, type NearbyPhase } from '@/lib/nearby';

type Cursor = { phase: NearbyPhase; page: number };

function dedupe(items: ListingListItem[]): ListingListItem[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

// "Tümünü gör" ekranı: önce aynı il + ilçe, sonra aynı ilin diğer ilçeleri (iki aşamalı sayfalama). Dolu olmayan
// sayfa aşamanın sonudur; bir sonraki istek diğer aşamaya geçer. Boş sayfa hata sayılmaz: içerik bulunana ya da
// aşamalar bitene kadar bir sonrakine geçilir. useListingFeed kalıbı (epoch, loadMore kilidi).
export function useNearbyFeed(opts: { city: string | null; district: string | null; userId: string | undefined }) {
  const { city, district, userId } = opts;
  const [items, setItems] = useState<ListingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const cursor = useRef<Cursor | null>({ phase: 'district', page: 0 });
  const epoch = useRef(0);
  const busyMore = useRef(false);

  // İstenen imleçten başlayıp en az bir ilan bulana kadar (ya da aşamalar bitene kadar) ilerler.
  const fetchFrom = useCallback(
    async (start: Cursor): Promise<{ items: ListingListItem[]; next: Cursor | null }> => {
      let c: Cursor | null = start;
      const collected: ListingListItem[] = [];
      while (c && collected.length === 0) {
        const res = await fetchNearbyPage({
          city: city as string,
          district: district as string,
          excludeSellerId: userId as string,
          phase: c.phase,
          page: c.page,
        });
        collected.push(...res.items);
        if (res.items.length === PAGE_SIZE) c = { phase: c.phase, page: c.page + 1 };
        else c = c.phase === 'district' ? { phase: 'city', page: 0 } : null;
      }
      return { items: collected, next: c };
    },
    [city, district, userId],
  );

  const reset = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const mine = ++epoch.current;
      busyMore.current = false;
      setLoadingMore(false);
      setMoreError(false);
      setError(null);
      if (!city || !district || !userId) {
        setItems([]);
        setHasMore(false);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (mode === 'initial') {
        setItems([]);
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      try {
        const res = await fetchFrom({ phase: 'district', page: 0 });
        if (mine !== epoch.current) return;
        cursor.current = res.next;
        setItems(dedupe(res.items));
        setHasMore(res.next !== null);
      } catch {
        if (mine !== epoch.current) return;
        setError('Yakın ilanlar yüklenemedi. Lütfen tekrar deneyin.');
      } finally {
        if (mine === epoch.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [city, district, userId, fetchFrom],
  );

  useEffect(() => {
    reset('initial');
  }, [reset]);

  const loadMore = useCallback(async () => {
    const next = cursor.current;
    if (busyMore.current || !next || loading || refreshing || error) return;
    busyMore.current = true;
    const mine = epoch.current;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const res = await fetchFrom(next);
      if (mine !== epoch.current) return;
      cursor.current = res.next;
      // Aşama geçişinde aynı ilan iki kez çıkmasın.
      setItems((prev) => dedupe([...prev, ...res.items]));
      setHasMore(res.next !== null);
    } catch {
      if (mine === epoch.current) setMoreError(true);
    } finally {
      if (mine === epoch.current) {
        busyMore.current = false;
        setLoadingMore(false);
      }
    }
  }, [fetchFrom, loading, refreshing, error]);

  const refresh = useCallback(() => reset('refresh'), [reset]);
  const retry = useCallback(() => reset('initial'), [reset]);

  return { items, loading, refreshing, loadingMore, error, moreError, hasMore, loadMore, refresh, retry };
}
