import type { ListingStatus } from '@/types/database';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// "Süresi doldu" DB'de ayrı bir status değil: status active ama expires_at geçmiş.
export type DisplayStatus = ListingStatus | 'expired';

type StatusFields = { status: ListingStatus; expires_at: string };

export const STATUS_LABELS: Record<DisplayStatus, string> = {
  active: 'Yayında',
  expired: 'Süresi doldu',
  sold: 'Satıldı',
  removed: 'Kaldırıldı',
  pending: 'Onay bekliyor',
  rejected: 'Reddedildi',
};

export function displayStatus(l: StatusFields, now: number = Date.now()): DisplayStatus {
  if (l.status === 'active' && new Date(l.expires_at).getTime() <= now) return 'expired';
  return l.status;
}

// Başkalarının görebildiği ilan (RLS select policy'siyle aynı kural).
export function isLive(l: StatusFields, now: number = Date.now()): boolean {
  return l.status === 'active' && new Date(l.expires_at).getTime() > now;
}

// renew_listing RPC kuralıyla aynı: active ve süresi dolmuş ya da kalan <= 7 gün. Karar sunucuda verilir.
export function canRenew(l: StatusFields, now: number = Date.now()): boolean {
  return l.status === 'active' && new Date(l.expires_at).getTime() - now <= 7 * DAY;
}

// Yalnızca yayındaki ilan için kalan süre; diğerleri null.
export function remainingText(l: StatusFields, now: number = Date.now()): string | null {
  if (displayStatus(l, now) !== 'active') return null;
  const left = new Date(l.expires_at).getTime() - now;
  if (left >= DAY) return `${Math.ceil(left / DAY)} gün kaldı`;
  return `${Math.max(1, Math.ceil(left / HOUR))} saat kaldı`;
}
