import type { ListingGender, ListingInsert } from '@/types/database';

export const MAX_PHOTOS = 8;
export const MAX_DESCRIPTION = 2000;
export const MAX_PRICE = 999_999_999;

// Galeriden seçilen, henüz yüklenmemiş fotoğraf.
export type NewPhoto = { kind: 'new'; uri: string; width: number; height: number };
// İlana kayıtlı fotoğraf (düzenleme). uri ekranda göstermek içindir (thumb ya da tam boyut).
export type ExistingPhoto = {
  kind: 'existing';
  id: string;
  path: string;
  thumbPath: string | null;
  uri: string;
};
export type PhotoItem = NewPhoto | ExistingPhoto;

export type FormValues = {
  photos: PhotoItem[];
  categoryId: number | null;
  animalClassId: number | null;
  breedId: number | null;
  title: string;
  description: string;
  price: string; // yalnızca rakam
  priceNegotiable: boolean;
  quantity: string;
  gender: ListingGender | null;
  ageMonths: string;
  weightKg: string;
  city: string;
  district: string;
  showPhone: boolean;
  phone: string; // yalnızca rakam
};

// Ekrandaki sıra: ilk hataya kaydırma bu sıraya göre yapılır.
export const FIELD_ORDER = [
  'photos',
  'category',
  'animalClass',
  'title',
  'description',
  'price',
  'quantity',
  'ageMonths',
  'weightKg',
  'city',
  'district',
  'phone',
] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];
export type FormErrors = Partial<Record<FieldKey, string>>;

export const emptyValues: FormValues = {
  photos: [],
  categoryId: null,
  animalClassId: null,
  breedId: null,
  title: '',
  description: '',
  price: '',
  priceNegotiable: false,
  quantity: '1',
  gender: null,
  ageMonths: '',
  weightKg: '',
  city: '',
  district: '',
  showPhone: false,
  phone: '',
};

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// 5xxxxxxxxx → 05xxxxxxxxx
export function normalizePhone(digits: string): string {
  return digits.length === 10 && digits.startsWith('5') ? `0${digits}` : digits;
}

export function isValidPhone(digits: string): boolean {
  return /^05\d{9}$/.test(normalizePhone(digits));
}

// 05xx xxx xx xx görünümü
export function formatPhone(digits: string): string {
  const d = digits.slice(0, 11);
  const parts = [d.slice(0, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
  return parts.filter(Boolean).join(' ');
}

function parseDecimal(value: string): number | null {
  const v = value.trim();
  if (!/^\d+([.,]\d+)?$/.test(v)) return null;
  return Number(v.replace(',', '.'));
}

export function validate(v: FormValues): FormErrors {
  const e: FormErrors = {};

  if (v.photos.length === 0) e.photos = 'En az 1 fotoğraf ekleyin.';

  if (v.categoryId == null) e.category = 'Kategori seçin.';
  if (v.animalClassId == null) e.animalClass = 'Hayvan sınıfını seçin.';

  const title = v.title.trim();
  if (title.length < 3) e.title = 'Başlık en az 3 karakter olmalı.';
  else if (title.length > 100) e.title = 'Başlık en fazla 100 karakter olabilir.';

  if (v.description.length > MAX_DESCRIPTION) {
    e.description = `Açıklama en fazla ${MAX_DESCRIPTION} karakter olabilir.`;
  }

  const price = Number(v.price);
  if (!v.price) e.price = 'Fiyat girin.';
  else if (!(price > 0)) e.price = 'Fiyat 0’dan büyük olmalı.';
  else if (price > MAX_PRICE) e.price = 'Fiyat çok yüksek.';

  const qty = Number(v.quantity);
  if (!v.quantity) e.quantity = 'Adet girin.';
  else if (!Number.isInteger(qty) || qty < 1) e.quantity = 'Adet en az 1 olmalı.';
  else if (qty > 100_000) e.quantity = 'Adet çok yüksek.';

  if (v.ageMonths) {
    const age = Number(v.ageMonths);
    if (!Number.isInteger(age) || age < 0 || age > 600) e.ageMonths = 'Yaşı ay olarak girin (0-600).';
  }

  if (v.weightKg) {
    const w = parseDecimal(v.weightKg);
    if (w == null || w <= 0 || w > 99_999) e.weightKg = 'Geçerli bir kilo girin.';
  }

  if (!v.city) e.city = 'İl seçin.';
  if (!v.district.trim()) e.district = 'İlçe girin.';

  if (v.showPhone && !isValidPhone(v.phone)) {
    e.phone = 'Geçerli bir cep numarası girin (05xx xxx xx xx).';
  }

  return e;
}

// validate() geçtikten sonra çağrılır.
// Insert ve update'te ortak içerik alanları (seller_id hariç).
export function buildUpdatePayload(v: FormValues): Omit<ListingInsert, 'seller_id'> {
  const weight = v.weightKg ? parseDecimal(v.weightKg) : null;
  return {
    category_id: v.categoryId as number,
    animal_class_id: v.animalClassId as number,
    breed_id: v.breedId,
    title: v.title.trim(),
    description: v.description.trim() || null,
    price: Number(v.price),
    price_negotiable: v.priceNegotiable,
    quantity: Number(v.quantity),
    gender: v.gender,
    age_months: v.ageMonths ? Number(v.ageMonths) : null,
    weight_kg: weight == null ? null : Math.round(weight * 10) / 10,
    city: v.city,
    district: v.district.trim(),
    contact_phone: v.showPhone ? normalizePhone(v.phone) : null,
  };
}

export function buildPayload(sellerId: string, v: FormValues): ListingInsert {
  return { seller_id: sellerId, ...buildUpdatePayload(v) };
}
