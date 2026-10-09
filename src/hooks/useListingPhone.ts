import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { fetchListingPhone } from '@/lib/phoneSettings';

// İlan detayında satıcının profil telefonu (get_listing_phone). ready: istek bitti (başarılı ya da boş); o ana kadar
// iletişim bloğu çizilmez, "Satıcı telefon paylaşmadı" metni yanlış yanıp sönmesin. enabled false (yükleniyor ya da
// kendi ilanı) iken istek atılmaz.
export function useListingPhone(listingId: string, enabled: boolean) {
  const [phone, setPhone] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPhone(null);
    setReady(false);
  }, [listingId]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let active = true;
      fetchListingPhone(listingId).then((p) => {
        if (!active) return;
        setPhone(p);
        setReady(true);
      });
      return () => {
        active = false;
      };
    }, [listingId, enabled]),
  );

  return { phone, ready };
}
