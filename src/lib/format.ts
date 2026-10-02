import { formatThousands } from '@/lib/listingForm';
import type { AccountType, ListingGender } from '@/types/database';

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export function formatPrice(price: number): string {
  if (Number.isInteger(price)) return `${formatThousands(String(price))} ₺`;
  const [int, dec] = price.toFixed(2).split('.');
  return `${formatThousands(int)},${dec} ₺`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function relativeTime(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'az önce';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} dakika önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  if (days < 35) return `${Math.floor(days / 7)} hafta önce`;
  return formatDate(iso);
}

export function ageText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years > 0 && rest > 0) return `${years} yıl ${rest} ay`;
  if (years > 0) return `${years} yıl`;
  return `${rest} ay`;
}

export const GENDER_LABELS: Record<ListingGender, string> = {
  erkek: 'Erkek',
  disi: 'Dişi',
  karisik: 'Karışık',
};

export const ACCOUNT_LABELS: Record<AccountType, string> = {
  bireysel: 'Bireysel',
  kurumsal: 'Kurumsal',
};
