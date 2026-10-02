import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { AnimalClass, Breed, Category } from '@/types/database';

type RefData = { categories: Category[]; animalClasses: AnimalClass[]; breeds: Breed[] };

// Referans veri uygulama ömrü boyunca bir kez çekilir.
let cache: RefData | null = null;
let inflight: Promise<RefData> | null = null;

async function fetchReferenceData(): Promise<RefData> {
  const [cats, classes, breeds] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order'),
    supabase.from('animal_classes').select('*').order('sort_order'),
    supabase.from('breeds').select('*').order('sort_order'),
  ]);
  if (cats.error || classes.error || breeds.error || !cats.data || !classes.data || !breeds.data) {
    throw new Error('Referans veri yüklenemedi');
  }
  return { categories: cats.data, animalClasses: classes.data, breeds: breeds.data };
}

export function useReferenceData() {
  const [data, setData] = useState<RefData | null>(cache);
  const [loading, setLoading] = useState(cache === null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (cache) {
      setData(cache);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      inflight ??= fetchReferenceData();
      cache = await inflight;
      setData(cache);
    } catch {
      setError('Kategoriler yüklenemedi. Lütfen tekrar deneyin.');
    } finally {
      inflight = null;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const classesFor = useCallback(
    (categoryId: number | null) =>
      categoryId == null ? [] : (data?.animalClasses ?? []).filter((c) => c.category_id === categoryId),
    [data],
  );
  const breedsFor = useCallback(
    (categoryId: number | null) =>
      categoryId == null ? [] : (data?.breeds ?? []).filter((b) => b.category_id === categoryId),
    [data],
  );

  return {
    categories: data?.categories ?? [],
    classesFor,
    breedsFor,
    loading,
    error,
    reload: load,
  };
}
