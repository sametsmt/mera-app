import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchNearbyListings } from '@/lib/nearby';
import type { ListingListItem } from '@/lib/listings';

// Ana Sayfa "Sana en yakın ilanlar" bölümü. enabled false iken (konum yok, arama/filtre aktif) hiçbir şey yüklenmez
// ve liste boşaltılır. Konum değişince yeniden çekilir; refresh() sessizce tazeler. Hata olursa bölüm gizli kalır.
export function useNearbyListings(opts: {
  city: string | null;
  district: string | null;
  userId: string | undefined;
  enabled: boolean;
}) {
  const { city, district, userId, enabled } = opts;
  const [items, setItems] = useState<ListingListItem[]>([]);
  const epoch = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++epoch.current;
    if (!enabled || !city || !district || !userId) {
      setItems([]);
      return;
    }
    try {
      const next = await fetchNearbyListings({ city, district, excludeSellerId: userId });
      if (mine === epoch.current) setItems(next);
    } catch {
      // Sessiz: bölüm yalnızca gizli kalır, ana liste etkilenmez.
    }
  }, [city, district, userId, enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { items, refresh };
}
