import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { findCity } from '@/constants/turkeyCities';
import { findDistrict, isValidLocation } from '@/constants/turkeyDistricts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

// loading: profil konumu henüz okunmadı. error: okunamadı (ağ yok vb.), uygulama ekranlarına geçilmez.
type Status = 'loading' | 'ready' | 'error';

// Okuma bu süreden uzun sürerse hata sayılır; splash takılı kalmaz.
const LOAD_TIMEOUT_MS = 8000;

type LocationContextValue = {
  status: Status;
  city: string | null;
  district: string | null;
  // Geçerli konum: il listede ve ilçe o ilin listesinde. Eski serbest metin değerler geçersizdir.
  hasLocation: boolean;
  // silent: yükleme durumuna dönmeden tazeler (Ana Sayfa odaklanınca).
  refresh: (silent?: boolean) => Promise<void>;
  save: (city: string, district: string) => Promise<boolean>;
};

const LocationContext = createContext<LocationContextValue>({
  status: 'loading',
  city: null,
  district: null,
  hasLocation: false,
  refresh: async () => {},
  save: async () => false,
});

export function LocationProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [status, setStatus] = useState<Status>('loading');
  const [city, setCity] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  // Durumun hangi kullanıcı için okunduğu. Oturum değişince yeni kullanıcı okunana kadar durum "loading" sayılır
  // (eski kullanıcının durumu bir kare bile yeni kullanıcıya uygulanmaz, konum ekranı yanıp sönmez).
  const [resolvedFor, setResolvedFor] = useState<string | null>(null);
  const epoch = useRef(0);

  const refresh = useCallback(
    async (silent = false) => {
      const mine = ++epoch.current;
      if (!userId) {
        setCity(null);
        setDistrict(null);
        setStatus('ready'); // oturum yok: bekleyen bir şey yok
        setResolvedFor(null);
        return;
      }
      if (!silent) setStatus('loading');
      try {
        const query = supabase.from('profiles').select('city, district').eq('id', userId).maybeSingle();
        const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS));
        const { data, error } = await Promise.race([query, timeout]);
        if (error) throw error;
        if (mine !== epoch.current) return;
        setCity(data?.city ?? null);
        setDistrict(data?.district ?? null);
        setStatus('ready');
        setResolvedFor(userId);
      } catch {
        if (mine !== epoch.current) return;
        // Sessiz tazeleme hatası mevcut durumu bozmaz; ilk okuma hatası "error" olur.
        if (!silent) {
          setStatus('error');
          setResolvedFor(userId);
        }
      }
    },
    [userId],
  );

  // Oturum değişince (giriş/çıkış/hesap silme) önceki kullanıcının konumu atılır ve yeniden okunur.
  useEffect(() => {
    setCity(null);
    setDistrict(null);
    refresh();
  }, [refresh]);

  const save = useCallback(
    async (nextCity: string, nextDistrict: string) => {
      if (!userId) return false;
      const { error } = await supabase
        .from('profiles')
        .update({ city: nextCity, district: nextDistrict })
        .eq('id', userId);
      if (error) return false;
      setCity(nextCity);
      setDistrict(nextDistrict);
      return true;
    },
    [userId],
  );

  const effectiveStatus: Status = userId && resolvedFor !== userId ? 'loading' : status;

  const value = useMemo<LocationContextValue>(
    () => ({
      status: effectiveStatus,
      city: findCity(city),
      district: findDistrict(city, district),
      hasLocation: isValidLocation(city, district),
      refresh,
      save,
    }),
    [effectiveStatus, city, district, refresh, save],
  );
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  return useContext(LocationContext);
}
