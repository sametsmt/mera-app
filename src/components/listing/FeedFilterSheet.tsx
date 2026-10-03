import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { PickerModal } from '@/components/listing/PickerModal';
import { SelectField } from '@/components/listing/SelectField';
import { TextField } from '@/components/listing/TextField';
import { TURKEY_CITIES } from '@/constants/turkeyCities';
import { digitsOnly, formatThousands } from '@/lib/listingForm';
import { colors, fontSize, radius, spacing } from '@/theme';

// Uygulanmış filtreler. null = o alanda filtre yok.
export type AppliedFilters = { city: string | null; minPrice: number | null; maxPrice: number | null };
export const NO_FILTERS: AppliedFilters = { city: null, minPrice: null, maxPrice: null };

// İl = 1, fiyat aralığı (alt, üst ya da ikisi) = 1.
export function activeFilterCount(f: AppliedFilters): number {
  return (f.city ? 1 : 0) + (f.minPrice || f.maxPrice ? 1 : 0);
}

// Boş ya da 0 = sınır yok.
function toLimit(digits: string): number | null {
  const n = Number(digits);
  return n > 0 ? n : null;
}

const toDigits = (n: number | null) => (n ? String(n) : '');

type Props = {
  visible: boolean;
  applied: AppliedFilters;
  onApply: (filters: AppliedFilters) => void;
  onClear: () => void;
  onClose: () => void;
};

export function FeedFilterSheet({ visible, applied, onApply, onClear, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [city, setCity] = useState<string | null>(null);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [cityOpen, setCityOpen] = useState(false);

  // Her açılışta taslak, uygulanmış filtrelerden başlar (kapatılıp uygulanmayan değişiklikler atılır).
  useEffect(() => {
    if (!visible) return;
    setCity(applied.city);
    setMin(toDigits(applied.minPrice));
    setMax(toDigits(applied.maxPrice));
    setCityOpen(false);
  }, [visible, applied]);

  const minValue = toLimit(min);
  const maxValue = toLimit(max);
  const rangeError =
    minValue !== null && maxValue !== null && minValue > maxValue
      ? 'En düşük fiyat en yüksek fiyattan büyük olamaz.'
      : undefined;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <Text style={styles.title}>Filtreler</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <SelectField
              label="İl"
              value={city}
              placeholder="Tüm iller"
              onPress={() => setCityOpen(true)}
            />
            <View style={styles.priceRow}>
              <View style={styles.flex}>
                <TextField
                  label="En düşük fiyat"
                  value={formatThousands(min)}
                  onChangeText={(t) => setMin(digitsOnly(t).slice(0, 9).replace(/^0+/, ''))}
                  keyboardType="number-pad"
                  placeholder="Sınır yok"
                  suffix="₺"
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label="En yüksek fiyat"
                  value={formatThousands(max)}
                  onChangeText={(t) => setMax(digitsOnly(t).slice(0, 9).replace(/^0+/, ''))}
                  keyboardType="number-pad"
                  placeholder="Sınır yok"
                  suffix="₺"
                />
              </View>
            </View>
            {rangeError ? (
              <Text style={styles.error} accessibilityRole="alert">
                {rangeError}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button title="Temizle" variant="outline" onPress={onClear} style={styles.flex} />
            <Button
              title="Uygula"
              disabled={!!rangeError}
              onPress={() => onApply({ city, minPrice: minValue, maxPrice: maxValue })}
              style={styles.flex}
            />
          </View>
        </View>

        {/* iOS'ta ikinci Modal ancak ilk Modal'ın içinden sunulabilir. */}
        <PickerModal
          visible={cityOpen}
          title="İl seçin"
          options={TURKEY_CITIES.map((c) => ({ id: c, label: c }))}
          selectedId={city}
          searchable
          clearLabel="Tüm iller"
          onSelect={(id) => {
            setCity((id as string | null) ?? null);
            setCityOpen(false);
          }}
          onClose={() => setCityOpen(false)}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  body: { padding: spacing.md, gap: spacing.md },
  priceRow: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  error: { fontSize: fontSize.sm, color: colors.danger },
});
