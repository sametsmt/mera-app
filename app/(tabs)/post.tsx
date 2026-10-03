import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ListingForm } from '@/components/listing/ListingForm';
import { useProfile } from '@/hooks/useProfile';
import type { FormValues } from '@/lib/listingForm';
import { ListingError, createListing } from '@/lib/listings';
import { useAuth } from '@/providers/AuthProvider';

export default function PostScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { profile } = useProfile();
  const [progress, setProgress] = useState<string | null>(null);
  // Başarılı yayından sonra formu sıfırlamak için yeniden oluşturulur.
  const [formKey, setFormKey] = useState(0);

  async function submit(values: FormValues) {
    if (!userId) return;
    try {
      await createListing(userId, values, setProgress);
      setFormKey((k) => k + 1);
      Alert.alert('İlanınız yayında', 'İlanınız başarıyla yayınlandı.');
      router.navigate('/');
    } catch (e) {
      Alert.alert(
        'İlan yayınlanamadı',
        e instanceof ListingError ? e.message : 'Bir sorun oluştu. Lütfen tekrar deneyin.',
      );
    } finally {
      setProgress(null);
    }
  }

  return (
    <ListingForm
      key={formKey}
      prefill={profile ? { city: profile.city, district: profile.district } : null}
      submitLabel="İlanı Yayınla"
      progress={progress}
      onSubmit={submit}
    />
  );
}
