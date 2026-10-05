import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/listing/ChipGroup';
import { FormSection } from '@/components/listing/FormSection';
import { PhotoStrip } from '@/components/listing/PhotoStrip';
import { PickerModal } from '@/components/listing/PickerModal';
import { SelectField } from '@/components/listing/SelectField';
import { SwitchRow } from '@/components/listing/SwitchRow';
import { TextField } from '@/components/listing/TextField';
import { TURKEY_CITIES, findCity } from '@/constants/turkeyCities';
import { useReferenceData } from '@/hooks/useReferenceData';
import {
  FIELD_ORDER,
  MAX_DESCRIPTION,
  MAX_PHOTOS,
  digitsOnly,
  emptyValues,
  formatPhone,
  formatThousands,
  validate,
  type FieldKey,
  type FormValues,
  type NewPhoto,
} from '@/lib/listingForm';
import { colors, fontSize, spacing } from '@/theme';
import type { ListingGender } from '@/types/database';

const GENDERS: { value: ListingGender; label: string }[] = [
  { value: 'erkek', label: 'Erkek' },
  { value: 'disi', label: 'Dişi' },
  { value: 'karisik', label: 'Karışık' },
];

type OpenModal = 'breed' | 'city' | null;

type Props = {
  initialValues?: FormValues;
  // Yeni ilanda profildeki il/ilçe, kullanıcı dokunmadıysa bir kez forma yazılır.
  prefill?: { city: string | null; district: string | null } | null;
  submitLabel: string;
  progress: string | null;
  // Hataları çağıran gösterir; form yalnızca bitene kadar gönderimi kilitler.
  onSubmit: (values: FormValues) => Promise<void>;
};

// İlan ver ve ilan düzenle ekranlarının ortak formu.
export function ListingForm({ initialValues = emptyValues, prefill, submitLabel, progress, onSubmit }: Props) {
  const ref = useReferenceData();

  const [values, setValues] = useState<FormValues>(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modal, setModal] = useState<OpenModal>(null);

  const scrollRef = useRef<ScrollView>(null);
  const anchors = useRef<Partial<Record<FieldKey, number>>>({});
  const submittingRef = useRef(false);
  const prefilled = useRef(false);

  useEffect(() => {
    if (!prefill || prefilled.current) return;
    prefilled.current = true;
    setValues((v) => ({
      ...v,
      city: v.city || findCity(prefill.city) || '',
      district: v.district || prefill.district || '',
    }));
  }, [prefill]);

  const errors = useMemo(() => (submitted ? validate(values) : {}), [submitted, values]);

  const set = (patch: Partial<FormValues>) => setValues((v) => ({ ...v, ...patch }));
  const anchor = (key: FieldKey) => (e: LayoutChangeEvent) => {
    anchors.current[key] = e.nativeEvent.layout.y;
  };

  const classes = ref.classesFor(values.categoryId);
  const breeds = ref.breedsFor(values.categoryId);
  const breedName = breeds.find((b) => b.id === values.breedId)?.name ?? null;

  async function addPhotos() {
    const remaining = MAX_PHOTOS - values.photos.length;
    if (remaining <= 0) {
      Alert.alert('Fotoğraf sınırı', `En fazla ${MAX_PHOTOS} fotoğraf ekleyebilirsiniz.`);
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Fotoğraf izni gerekli',
          'Fotoğraflara erişim izni verilmedi. Ayarlar’dan fotoğraf iznini açabilirsiniz.',
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 1,
      });
      if (result.canceled) return;

      const existing = new Set(values.photos.map((p) => p.uri));
      const picked: NewPhoto[] = result.assets
        .filter((a) => !existing.has(a.uri))
        .map((a) => ({ kind: 'new', uri: a.uri, width: a.width, height: a.height }));
      if (picked.length > remaining) {
        Alert.alert('Fotoğraf sınırı', `En fazla ${MAX_PHOTOS} fotoğraf ekleyebilirsiniz.`);
      }
      set({ photos: [...values.photos, ...picked.slice(0, remaining)] });
    } catch {
      Alert.alert('Fotoğraf seçilemedi', 'Fotoğraflar açılamadı. Lütfen tekrar deneyin.');
    }
  }

  function movePhoto(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= values.photos.length) return;
    const photos = [...values.photos];
    [photos[index], photos[target]] = [photos[target], photos[index]];
    set({ photos });
  }

  async function submit() {
    if (submittingRef.current) return;
    setSubmitted(true);
    const found = validate(values);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      const y = anchors.current[first] ?? 0;
      scrollRef.current?.scrollTo({ y: Math.max(y - spacing.md, 0), animated: true });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (ref.loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (ref.error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{ref.error}</Text>
        <Button title="Tekrar Dene" variant="outline" onPress={ref.reload} style={styles.retry} />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets>
        <FormSection
          variant="form"
          label="Fotoğraflar"
          required
          hint="En az 1, en fazla 8 fotoğraf. İlk fotoğraf kapak olarak gösterilir."
          error={errors.photos}
          onLayout={anchor('photos')}>
          <PhotoStrip
            photos={values.photos}
            onAdd={addPhotos}
            onRemove={(i) => set({ photos: values.photos.filter((_, idx) => idx !== i) })}
            onMove={movePhoto}
            disabled={submitting}
            error={!!errors.photos}
          />
        </FormSection>

        <FormSection variant="form" label="Kategori" required error={errors.category} onLayout={anchor('category')}>
          <ChipGroup
            options={ref.categories.map((c) => ({ value: c.id, label: c.name }))}
            selected={values.categoryId}
            onSelect={(id) => set({ categoryId: id, animalClassId: null, breedId: null })}
          />
        </FormSection>

        <FormSection variant="form" label="Hayvan sınıfı" required error={errors.animalClass} onLayout={anchor('animalClass')}>
          {values.categoryId == null ? (
            <Text style={styles.muted}>Önce kategori seçin.</Text>
          ) : (
            <ChipGroup
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
              selected={values.animalClassId}
              onSelect={(id) => set({ animalClassId: id })}
            />
          )}
        </FormSection>

        <SelectField
          variant="form"
          label="Irk"
          value={breedName}
          placeholder={values.categoryId == null ? 'Önce kategori seçin' : 'Irk seçin (isteğe bağlı)'}
          disabled={values.categoryId == null}
          onPress={() => setModal('breed')}
        />

        <TextField
          variant="form"
          label="Başlık"
          required
          value={values.title}
          onChangeText={(title) => set({ title })}
          placeholder="Örn. 2 yaşında süt veren Holstein inek"
          maxLength={100}
          error={errors.title}
          onAnchorLayout={anchor('title')}
        />

        <TextField
          variant="form"
          label="Açıklama"
          value={values.description}
          onChangeText={(description) => set({ description })}
          placeholder="Hayvan hakkında detaylı bilgi verin"
          multiline
          maxLength={MAX_DESCRIPTION}
          counter={{ current: values.description.length, max: MAX_DESCRIPTION }}
          error={errors.description}
          onAnchorLayout={anchor('description')}
        />

        {/* Fiyat kutusu ve anahtar yan yana; satır ScrollView içeriğinin doğrudan çocuğu (anchor y bozulmasın). */}
        <View style={styles.priceRow} onLayout={anchor('price')}>
          <View style={styles.priceField}>
            <TextField
              variant="form"
              label="Fiyat"
              required
              value={formatThousands(values.price)}
              onChangeText={(t) => set({ price: digitsOnly(t).slice(0, 9).replace(/^0+/, '') })}
              keyboardType="number-pad"
              placeholder="0"
              suffix="₺"
              error={errors.price}
            />
          </View>
          <View style={styles.priceSwitch}>
            <SwitchRow
              compact
              label="Pazarlık payı var"
              value={values.priceNegotiable}
              onChange={(priceNegotiable) => set({ priceNegotiable })}
            />
          </View>
        </View>

        <TextField
          variant="form"
          label="Adet"
          required
          value={values.quantity}
          onChangeText={(t) => set({ quantity: digitsOnly(t).slice(0, 6) })}
          keyboardType="number-pad"
          error={errors.quantity}
          onAnchorLayout={anchor('quantity')}
        />

        <FormSection variant="form" label="Cinsiyet">
          <ChipGroup
            variant="segment"
            options={GENDERS}
            selected={values.gender}
            allowClear
            onSelect={(gender) => set({ gender })}
          />
        </FormSection>

        <TextField
          variant="form"
          label="Yaş (ay)"
          value={values.ageMonths}
          onChangeText={(t) => set({ ageMonths: digitsOnly(t).slice(0, 3) })}
          keyboardType="number-pad"
          placeholder="Örn. 24"
          suffix="ay"
          error={errors.ageMonths}
          onAnchorLayout={anchor('ageMonths')}
        />

        <TextField
          variant="form"
          label="Kilo"
          value={values.weightKg}
          onChangeText={(t) => set({ weightKg: t.replace(/[^\d.,]/g, '').slice(0, 8) })}
          keyboardType="decimal-pad"
          placeholder="Örn. 450"
          suffix="kg"
          error={errors.weightKg}
          onAnchorLayout={anchor('weightKg')}
        />

        <SelectField
          variant="form"
          label="İl"
          required
          value={values.city || null}
          placeholder="İl seçin"
          error={errors.city}
          onPress={() => setModal('city')}
          onAnchorLayout={anchor('city')}
        />

        <TextField
          variant="form"
          label="İlçe"
          required
          value={values.district}
          onChangeText={(district) => set({ district })}
          autoCapitalize="words"
          maxLength={60}
          error={errors.district}
          onAnchorLayout={anchor('district')}
        />

        <View style={styles.group} onLayout={anchor('phone')}>
          <SwitchRow
            label="Telefon numaramı ilanda göster"
            value={values.showPhone}
            onChange={(showPhone) => set({ showPhone, phone: showPhone ? values.phone : '' })}
          />
          {values.showPhone ? (
            <TextField
              variant="form"
              label="Telefon"
              required
              value={formatPhone(values.phone)}
              onChangeText={(t) => set({ phone: digitsOnly(t).slice(0, 11) })}
              keyboardType="phone-pad"
              placeholder="05xx xxx xx xx"
              autoComplete="tel"
              error={errors.phone}
            />
          ) : null}
        </View>

        <Button
          title={submitting ? (progress ?? 'Kaydediliyor') : submitLabel}
          onPress={submit}
          loading={submitting}
          style={styles.submit}
        />
      </ScrollView>

      <PickerModal
        visible={modal === 'breed'}
        title="Irk seçin"
        options={breeds.map((b) => ({ id: b.id, label: b.name }))}
        selectedId={values.breedId}
        clearLabel="Seçimi kaldır"
        onSelect={(id) => {
          set({ breedId: id as number | null });
          setModal(null);
        }}
        onClose={() => setModal(null)}
      />
      <PickerModal
        visible={modal === 'city'}
        title="İl seçin"
        options={TURKEY_CITIES.map((c) => ({ id: c, label: c }))}
        selectedId={values.city || null}
        searchable
        onSelect={(id) => {
          set({ city: (id as string | null) ?? '' });
          setModal(null);
        }}
        onClose={() => setModal(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  group: { gap: spacing.sm },
  priceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  priceField: { flex: 1 },
  // Anahtar, etiket + kutu yüksekliğine göre kutunun hizasında durur (yaklaşık etiket 28 + kutu ortası).
  priceSwitch: { flexShrink: 1, maxWidth: '48%', marginTop: spacing.xl + 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.background },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: spacing.md },
  muted: { fontSize: fontSize.md, color: colors.textMuted },
  submit: { marginTop: spacing.md },
});
