import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PickerModal } from '@/components/listing/PickerModal';
import { SelectField } from '@/components/listing/SelectField';
import { TURKEY_CITIES, findCity } from '@/constants/turkeyCities';
import { districtsOf } from '@/constants/turkeyDistricts';
import { colors, fontSize, radius, spacing } from '@/theme';

export type LocationValue = { city: string; district: string };

type Props = {
  city: string;
  district: string;
  // İl değişince ilçe sıfırlanmış olarak gelir; aynı il yeniden seçilirse ilçe korunur.
  onChange: (next: LocationValue) => void;
  // form: İlan Ver ve konum ekranı (etiket üstte). row: Profil (etiket solda).
  variant?: 'form' | 'row';
  cityError?: string;
  districtError?: string;
  onCityLayout?: (e: LayoutChangeEvent) => void;
  onDistrictLayout?: (e: LayoutChangeEvent) => void;
};

// İl → ilçe seçici. İlçe listesi il seçilince dolar. Kayıtlı ilçe (eski serbest metin dahil) olduğu gibi gösterilir
// ve kullanıcı değiştirmedikçe saklanır. Fragment döner: alanlar çağıranın kapsayıcısının doğrudan çocuğu kalır
// (ListingForm'daki anchors onLayout.y bozulmaz).
export function LocationPicker({
  city,
  district,
  onChange,
  variant = 'form',
  cityError,
  districtError,
  onCityLayout,
  onDistrictLayout,
}: Props) {
  const [open, setOpen] = useState<'city' | 'district' | null>(null);
  const districts = districtsOf(city);
  const hasCity = findCity(city) !== null;

  function pickCity(id: string | number | null) {
    const next = (id as string | null) ?? '';
    if (next !== city) onChange({ city: next, district: '' });
    setOpen(null);
  }

  function pickDistrict(id: string | number | null) {
    onChange({ city, district: (id as string | null) ?? '' });
    setOpen(null);
  }

  return (
    <>
      {variant === 'form' ? (
        <>
          <SelectField
            variant="form"
            label="İl"
            required
            value={city || null}
            placeholder="İl seçin"
            error={cityError}
            onPress={() => setOpen('city')}
            onAnchorLayout={onCityLayout}
          />
          <SelectField
            variant="form"
            label="İlçe"
            required
            value={district || null}
            placeholder={hasCity ? 'İlçe seçin' : 'Önce il seçin'}
            disabled={!hasCity}
            error={districtError}
            onPress={() => setOpen('district')}
            onAnchorLayout={onDistrictLayout}
          />
        </>
      ) : (
        <>
          <RowField label="İl" value={city} placeholder="İl seçin" onPress={() => setOpen('city')} onLayout={onCityLayout} />
          <RowField
            label="İlçe"
            value={district}
            placeholder={hasCity ? 'İlçe seçin' : 'Önce il seçin'}
            disabled={!hasCity}
            onPress={() => setOpen('district')}
            onLayout={onDistrictLayout}
          />
        </>
      )}

      {/* Modal'lar yerleşime katılmasın (üst kapsayıcının gap'i fazladan boşluk bırakmasın): sıfır boyutlu mutlak kap. */}
      <View style={styles.modalHost} pointerEvents="box-none">
      <PickerModal
        visible={open === 'city'}
        title="İl seçin"
        options={TURKEY_CITIES.map((c) => ({ id: c, label: c }))}
        selectedId={findCity(city)}
        searchable
        onSelect={pickCity}
        onClose={() => setOpen(null)}
      />
      <PickerModal
        visible={open === 'district'}
        title="İlçe seçin"
        options={districts.map((d) => ({ id: d, label: d }))}
        selectedId={district || null}
        searchable
        onSelect={pickDistrict}
        onClose={() => setOpen(null)}
      />
      </View>
    </>
  );
}

function RowField({
  label,
  value,
  placeholder,
  disabled,
  onPress,
  onLayout,
}: {
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  onPress: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  return (
    <View style={styles.row} onLayout={onLayout}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        onPress={onPress}
        disabled={disabled}
        style={[styles.box, disabled && { opacity: 0.55 }]}>
        <Ionicons name="location-outline" size={18} color={colors.inkMuted} />
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.inkMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  modalHost: { position: 'absolute', width: 0, height: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { width: 76, fontSize: fontSize.sm + 1, fontWeight: '600', color: colors.ink },
  box: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  value: { flex: 1, fontSize: fontSize.md, color: colors.ink },
  placeholder: { color: colors.inkMuted },
});
