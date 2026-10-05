import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

// Bayrak anahtarı; tanıtımı yeniden göstermek gerekirse sürüm artırılır.
const SEEN_KEY = 'mera.onboarding.seen.v1';
// Okuma bu süreden uzun sürerse "görüldü" kabul edilir; splash asla takılı kalmaz.
const READ_TIMEOUT_MS = 1500;

type OnboardingContextValue = {
  // Bayrak okundu (ya da zaman aşımına uğradı).
  ready: boolean;
  seen: boolean;
  markSeen: () => void;
};

const OnboardingContext = createContext<OnboardingContextValue>({
  ready: false,
  seen: true,
  markSeen: () => {},
});

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState(true);

  useEffect(() => {
    let done = false;
    const finish = (value: boolean) => {
      if (done) return; // zaman aşımı ya da okuma, hangisi önce bittiyse o geçerli
      done = true;
      setSeen(value);
      setReady(true);
    };
    const timer = setTimeout(() => finish(true), READ_TIMEOUT_MS);
    AsyncStorage.getItem(SEEN_KEY)
      .then((value) => finish(value === '1'))
      .catch(() => finish(true)); // okuma hatası: kullanıcıyı tanıtımla engelleme
    return () => clearTimeout(timer);
  }, []);

  const markSeen = useCallback(() => {
    setSeen(true);
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => {}); // yazma hatası: yok say
  }, []);

  const value = useMemo(() => ({ ready, seen, markSeen }), [ready, seen, markSeen]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  return useContext(OnboardingContext);
}
