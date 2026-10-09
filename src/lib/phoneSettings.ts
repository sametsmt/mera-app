import { digitsOnly, isValidPhone, normalizePhone } from '@/lib/listingForm';
import { supabase } from '@/lib/supabase';

export class PhoneSettingsError extends Error {}

export type PhoneSettings = {
  // Yalnızca rakam (normalize 05XXXXXXXXX) ya da boş.
  phone: string;
  showPhone: boolean;
};

export const EMPTY_PHONE_SETTINGS: PhoneSettings = { phone: '', showPhone: false };

// Kullanıcının kendi numarası ve "ilanlarımda göster" bayrağı (profile_private, yalnızca sahibi okur).
// Satır yoksa (hiç kaydedilmemiş) varsayılan: numara yok, gösterim kapalı.
export async function fetchPhoneSettings(userId: string): Promise<PhoneSettings> {
  const { data, error } = await supabase
    .from('profile_private')
    .select('phone, show_phone')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new PhoneSettingsError('Ayarlar yüklenemedi.');
  return data ? { phone: data.phone ?? '', showPhone: data.show_phone } : EMPTY_PHONE_SETTINGS;
}

// Numarayı doğrular, normalize eder ve kaydeder. Numara temizlenirken show_phone AYNI güncellemede false yazılır
// (veritabanı kuralı: numarasız show_phone = true olamaz). Numara geçersizse ya da gösterim numarasız açılırsa
// PhoneSettingsError (kullanıcıya gösterilecek metinle) fırlatır.
export async function savePhoneSettings(userId: string, input: PhoneSettings): Promise<PhoneSettings> {
  const digits = digitsOnly(input.phone);
  const hasPhone = digits.length > 0;
  if (hasPhone && !isValidPhone(digits)) {
    throw new PhoneSettingsError('Geçerli bir cep numarası gir (05xx xxx xx xx).');
  }
  if (!hasPhone && input.showPhone) {
    throw new PhoneSettingsError('Göstermek için önce numaranı gir.');
  }
  const next: PhoneSettings = {
    phone: hasPhone ? normalizePhone(digits) : '',
    showPhone: hasPhone ? input.showPhone : false,
  };
  const { error } = await supabase.from('profile_private').upsert({
    user_id: userId,
    phone: next.phone || null,
    show_phone: next.showPhone,
  });
  if (error) throw new PhoneSettingsError('Numaran kaydedilemedi. Tekrar dene.');
  return next;
}

// İlan detayı için satıcının numarası: yalnızca satıcı göstermeyi açtıysa, ilan görünürse ve iki yönlü engel yoksa
// (get_listing_phone, 0008). Hata ya da boş sonuç: null (çağıran eski contact_phone'a düşer).
export async function fetchListingPhone(listingId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_listing_phone', { p_listing_id: listingId });
  if (error) return null;
  return data ?? null;
}
