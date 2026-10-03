import { useCallback, useEffect, useRef, useState } from 'react';

// value değişimini delay ms sonra yansıtır. flush() beklemeden günceller (ör. klavyede "Ara" tuşu);
// flush(next) güncel render'ı beklemeden belirli bir değeri hemen uygular (ör. temizle düğmesi).
export function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  const flush = useCallback((next?: T) => setDebounced(next === undefined ? latest.current : next), []);

  return { debounced, flush };
}
