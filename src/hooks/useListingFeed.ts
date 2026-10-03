import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { fetchListings, type FeedFilters, type ListingListItem } from '@/lib/listings';

// a, b'den daha eski mi? (feed sırası: created_at desc, id desc)
function isOlder(a: ListingListItem, b: ListingListItem): boolean {
  return a.created_at < b.created_at || (a.created_at === b.created_at && a.id < b.id);
}

function dedupe(items: ListingListItem[]): ListingListItem[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

// Filtre alanları ilkel değerlere ayrılır: nesne kimliği değil içerik değişince sorgu sıfırlanır.
export function useListingFeed(filters: FeedFilters) {
  const { categoryId, query, city, minPrice, maxPrice } = filters;
  const f = useMemo<FeedFilters>(
    () => ({ categoryId, query, city, minPrice, maxPrice }),
    [categoryId, query, city, minPrice, maxPrice],
  );
  const [items, setItems] = useState<ListingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const page = useRef(0);
  // Sıfırlama (arama/filtre/kategori değişimi, çekip yenileme) olduğunda artar; eski istekler yok sayılır.
  const epoch = useRef(0);
  const loaded = useRef(false);
  const busyMore = useRef(false);

  const reset = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const mine = ++epoch.current;
      // Eski sorgunun devam eden loadMore'u yok sayılır; yeni sorgu kilitli kalmasın.
      busyMore.current = false;
      setLoadingMore(false);
      if (mode === 'initial') {
        setItems([]);
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      setMoreError(false);
      try {
        const res = await fetchListings({ ...f, page: 0 });
        if (mine !== epoch.current) return;
        page.current = 0;
        setItems(dedupe(res.items));
        setHasMore(res.hasMore);
        loaded.current = true;
      } catch {
        if (mine !== epoch.current) return;
        setError('İlanlar yüklenemedi. Lütfen tekrar deneyin.');
      } finally {
        if (mine === epoch.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [f],
  );

  useEffect(() => {
    loaded.current = false;
    reset('initial');
  }, [reset]);

  // Sekmeye dönüşte sessizce ilk sayfayı çekip mevcut listeyle birleştirir. Taze sayfanın kapsadığı
  // aralıkta olup yanıtta bulunmayan ilanlar (silinen, satılan, süresi dolan) listeden çıkarılır;
  // daha eski (sonraki sayfalardan yüklenmiş) ilanlara dokunulmaz.
  const silentRefresh = useCallback(async () => {
    if (!loaded.current) return;
    const mine = epoch.current;
    try {
      const res = await fetchListings({ ...f, page: 0 });
      if (mine !== epoch.current) return;
      setItems((prev) => {
        const fresh = new Set(res.items.map((i) => i.id));
        const last = res.items[res.items.length - 1];
        // Sayfa dolu değilse yanıt tüm feed'dir (hiçbir şey eski kalmaz); doluysa sınır son ilandır.
        const kept = prev.filter(
          (i) => !fresh.has(i.id) && res.hasMore && last !== undefined && isOlder(i, last),
        );
        return dedupe([...res.items, ...kept]);
      });
      setHasMore((prev) => (page.current === 0 ? res.hasMore : prev));
    } catch {
      // Sessiz yenileme hataları gösterilmez.
    }
  }, [f]);

  const loadMore = useCallback(async () => {
    if (busyMore.current || !hasMore || loading || refreshing || error) return;
    busyMore.current = true;
    const mine = epoch.current;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const res = await fetchListings({ ...f, page: page.current + 1 });
      if (mine !== epoch.current) return;
      page.current += 1;
      setItems((prev) => dedupe([...prev, ...res.items]));
      setHasMore(res.hasMore);
    } catch {
      if (mine === epoch.current) setMoreError(true);
    } finally {
      // Sorgu değiştiyse kilidi reset() zaten bıraktı; yeni sorgunun kilidine dokunma.
      if (mine === epoch.current) {
        busyMore.current = false;
        setLoadingMore(false);
      }
    }
  }, [f, hasMore, loading, refreshing, error]);

  return {
    items,
    loading,
    refreshing,
    loadingMore,
    error,
    moreError,
    refresh: () => reset('refresh'),
    retry: () => reset('initial'),
    loadMore,
    silentRefresh,
  };
}
