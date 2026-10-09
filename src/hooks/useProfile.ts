import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Profile, ProfileUpdate } from '@/types/database';

// 0008: profiles'ta yalnızca bu kolonlar okunabilir; select('*') izin hatası verir.
const PROFILE_COLUMNS = 'id, full_name, avatar_url, account_type, city, district, created_at, updated_at';

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle();
    if (err) setError('Profil yüklenemedi. Lütfen tekrar deneyin.');
    else setProfile(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const update = useCallback(
    async (values: ProfileUpdate): Promise<boolean> => {
      if (!userId) return false;
      const { data, error: err } = await supabase
        .from('profiles')
        .update(values)
        .eq('id', userId)
        .select(PROFILE_COLUMNS)
        .maybeSingle();
      if (err || !data) return false;
      setProfile(data);
      return true;
    },
    [userId],
  );

  return { profile, loading, error, reload: load, update };
}
