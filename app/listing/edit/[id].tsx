import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListingForm } from '@/components/listing/ListingForm';
import type { FormValues } from '@/lib/listingForm';
import {
  ListingError,
  fetchListing,
  updateListing,
  valuesFromListing,
  type ListingDetail,
} from '@/lib/listings';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, spacing } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'blocked' }
  | { kind: 'ready'; listing: ListingDetail };

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [progress, setProgress] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const listing = await fetchListing(String(id), userId);
      // Yalnızca sahibi ve yalnızca active (süresi dolmuş dahil) ilan düzenlenebilir.
      // sold geri alınınca, pending/rejected moderasyondan sonra düzenlenir.
      setState(
        listing && listing.seller_id === userId && listing.status === 'active'
          ? { kind: 'ready', listing }
          : { kind: 'blocked' },
      );
    } catch {
      setState({ kind: 'error' });
    }
  }, [id, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const initialValues = useMemo(
    () => (state.kind === 'ready' ? valuesFromListing(state.listing) : undefined),
    [state],
  );

  async function submit(values: FormValues) {
    if (state.kind !== 'ready' || !userId) return;
    try {
      await updateListing(state.listing.id, userId, values, state.listing.listing_images, setProgress);
      Alert.alert('İlan güncellendi', 'Değişiklikleriniz kaydedildi.');
      router.back();
    } catch (e) {
      Alert.alert(
        'İlan güncellenemedi',
        e instanceof ListingError ? e.message : 'Bir sorun oluştu. Lütfen tekrar deneyin.',
      );
    } finally {
      setProgress(null);
    }
  }

  if (state.kind === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>İlan yüklenemedi. Lütfen tekrar deneyin.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={load} style={styles.action} />
      </View>
    );
  }

  if (state.kind === 'blocked') {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={56} color={colors.textMuted} />
        <Text style={styles.title}>Bu ilan düzenlenemez</Text>
        <Text style={styles.muted}>Yalnızca yayındaki ilanlar düzenlenebilir.</Text>
        <Button title="Geri Dön" onPress={() => router.back()} style={styles.action} />
      </View>
    );
  }

  return (
    <ListingForm
      initialValues={initialValues}
      submitLabel="Değişiklikleri Kaydet"
      progress={progress}
      onSubmit={submit}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  muted: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
