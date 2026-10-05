// Yasal metinlerin ve iletişimin tek yapılandırma dosyası.
// MAĞAZAYA GÖNDERMEDEN ÖNCE: aşağıdaki 'TODO_DOLDUR' değerlerinin hepsi gerçek bilgiyle doldurulmalıdır.
// Yer tutucu doluyken ekranlarda [TODO_DOLDUR] olarak görünür; hiçbir alana tahminle değer yazılmaz.
export const PLACEHOLDER = 'TODO_DOLDUR';

export const SUPPORT_EMAIL: string = 'TODO_DOLDUR'; // destek ve KVKK başvuru e-postası
export const VERI_SORUMLUSU: string = 'TODO_DOLDUR'; // kişi ya da şirket adı
export const VERI_SORUMLUSU_ADRES: string = 'TODO_DOLDUR'; // KVKK başvuru adresi
export const VERI_SAKLAMA_ULKESI: string = 'TODO_DOLDUR'; // Supabase projesinin sunucu ülkesi (Supabase panelinden doğrulanmalı)
export const POLICY_VERSION: string = 'TODO_DOLDUR'; // ör. 1.0
export const POLICY_DATE: string = 'TODO_DOLDUR'; // yürürlük tarihi

export function isPlaceholder(value: string): boolean {
  return value.trim() === '' || value === PLACEHOLDER;
}

// Ekranlarda gösterilecek değer: doluysa kendisi, değilse köşeli parantezli işaret.
export function legalValue(value: string): string {
  return isPlaceholder(value) ? `[${PLACEHOLDER}]` : value;
}

if (__DEV__) {
  const missing = Object.entries({
    SUPPORT_EMAIL,
    VERI_SORUMLUSU,
    VERI_SORUMLUSU_ADRES,
    VERI_SAKLAMA_ULKESI,
    POLICY_VERSION,
    POLICY_DATE,
  })
    .filter(([, value]) => isPlaceholder(value))
    .map(([key]) => key);
  if (missing.length > 0) {
    console.warn(`src/constants/legal.ts: doldurulmamış yer tutucular: ${missing.join(', ')}`);
  }
}
