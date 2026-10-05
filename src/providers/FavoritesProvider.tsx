import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';

import { addFavorite, fetchFavoriteIds, removeFavorite } from '@/lib/favorites';
import { useAuth } from '@/providers/AuthProvider';

// loading: ilk yükleme bitmedi (kalp durumu bilinmiyor, düğmeler pasif). error: yüklenemedi.
type Status = 'loading' | 'ready' | 'error';

type FavoritesContextValue = {
  status: Status;
  isFavorite: (listingId: string) => boolean;
  toggle: (listingId: string) => Promise<void>;
  reload: () => void;
};

const FavoritesContext = createContext<FavoritesContextValue>({
  status: 'loading',
  isFavorite: () => false,
  toggle: async () => {},
  reload: () => {},
});

// Aynı anda tek hata penceresi: art arda başarısız dokunuşlar Alert yığmaz.
let errorAlertOpen = false;
function showErrorOnce() {
  if (errorAlertOpen) return;
  errorAlertOpen = true;
  const close = () => {
    errorAlertOpen = false;
  };
  Alert.alert('Favori güncellenemedi', 'Bağlantınızı kontrol edip tekrar deneyin.', [{ text: 'Tamam', onPress: close }], {
    cancelable: true,
    onDismiss: close,
  });
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [status, setStatus] = useState<Status>('loading');
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const idsRef = useRef(ids);
  const inflight = useRef(new Set<string>());
  const epoch = useRef(0);

  const load = useCallback(async () => {
    const mine = ++epoch.current;
    inflight.current.clear();
    setStatus('loading');
    if (!userId) {
      idsRef.current = new Set();
      setIds(idsRef.current);
      return;
    }
    try {
      const list = await fetchFavoriteIds();
      if (mine !== epoch.current) return;
      idsRef.current = new Set(list);
      setIds(idsRef.current);
      setStatus('ready');
    } catch {
      if (mine !== epoch.current) return;
      setStatus('error');
    }
  }, [userId]);

  // Oturum değişince (giriş/çıkış) önceki kullanıcının favorileri atılır ve yeniden yüklenir.
  useEffect(() => {
    idsRef.current = new Set();
    setIds(idsRef.current);
    load();
  }, [load]);

  const toggle = useCallback(
    async (listingId: string) => {
      // Durum bilinmiyorken ya da aynı ilanın isteği sürerken dokunuş yok sayılır.
      if (!userId || status !== 'ready' || inflight.current.has(listingId)) return;
      const mine = epoch.current;
      const wasFavorite = idsRef.current.has(listingId);

      const apply = (favorite: boolean) => {
        const next = new Set(idsRef.current);
        if (favorite) next.add(listingId);
        else next.delete(listingId);
        idsRef.current = next;
        setIds(next);
      };

      inflight.current.add(listingId);
      apply(!wasFavorite); // iyimser güncelleme
      try {
        if (wasFavorite) await removeFavorite(userId, listingId);
        else await addFavorite(userId, listingId);
      } catch {
        if (mine === epoch.current) {
          apply(wasFavorite); // geri al
          showErrorOnce();
        }
      } finally {
        if (mine === epoch.current) inflight.current.delete(listingId);
      }
    },
    [userId, status],
  );

  const isFavorite = useCallback((listingId: string) => ids.has(listingId), [ids]);

  const value = useMemo(
    () => ({ status, isFavorite, toggle, reload: load }),
    [status, isFavorite, toggle, load],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  return useContext(FavoritesContext);
}
