import { supabase } from '@/lib/supabase';
import type { ConversationReportReason, ReportReason } from '@/types/database';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'yaniltici', label: 'Yanıltıcı ilan' },
  { value: 'sahte_dolandiricilik', label: 'Sahte / dolandırıcılık' },
  { value: 'uygunsuz_icerik', label: 'Uygunsuz içerik' },
  { value: 'yasakli_urun', label: 'Yasaklı ürün' },
  { value: 'diger', label: 'Diğer' },
];

export const MAX_REPORT_NOTE = 500;
export const MIN_NOTE_FOR_OTHER = 5;

export const CONVERSATION_REPORT_REASONS: { value: ConversationReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'sahte_dolandiricilik', label: 'Dolandırıcılık' },
  { value: 'taciz', label: 'Taciz' },
  { value: 'uygunsuz_icerik', label: 'Uygunsuz içerik' },
  { value: 'diger', label: 'Diğer' },
];

// ReportSheet'in başlığı, sebep listesi ve not kuralı.
export type ReportConfig<R extends string> = {
  title: string;
  reasons: { value: R; label: string }[];
  validate: (reason: R | null, note: string) => string | null;
};

export const LISTING_REPORT: ReportConfig<ReportReason> = {
  title: 'İlanı şikayet et',
  reasons: REPORT_REASONS,
  validate: validateReport,
};

export const CONVERSATION_REPORT: ReportConfig<ConversationReportReason> = {
  title: 'Kullanıcıyı şikayet et',
  reasons: CONVERSATION_REPORT_REASONS,
  validate: validateReport,
};

export class ModerationError extends Error {}

// Boşsa geçerli; metin hatalıysa kullanıcıya gösterilecek mesaj. DB check'leriyle aynı kurallar.
export function validateReport(reason: string | null, note: string): string | null {
  if (!reason) return 'Şikayet sebebini seçin.';
  const trimmed = note.trim();
  if (trimmed.length > MAX_REPORT_NOTE) return `Not en fazla ${MAX_REPORT_NOTE} karakter olabilir.`;
  if (reason === 'diger' && trimmed.length < MIN_NOTE_FOR_OTHER) {
    return `"Diğer" için en az ${MIN_NOTE_FOR_OTHER} karakterlik bir açıklama yazın.`;
  }
  return null;
}

// Postgres unique ihlali (23505): aynı ilan zaten şikayet edilmiş / engel zaten var.
const UNIQUE_VIOLATION = '23505';

export async function reportListing(
  reporterId: string,
  listingId: string,
  reason: ReportReason,
  note: string,
): Promise<void> {
  // DİKKAT: burada .select() / returning KULLANMA. reports'ta kullanıcı için SELECT politikası ve grant'i yok;
  // .select() eklenirse insert RLS/izin hatası verir.
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    listing_id: listingId,
    reason,
    note: note.trim() || null,
  });
  if (error) {
    if (error.code === UNIQUE_VIOLATION) throw new ModerationError('Bu ilanı zaten şikayet ettiniz.');
    throw new ModerationError('Şikayet gönderilemedi. Lütfen tekrar deneyin.');
  }
}

// Engel listesi değişince artar. Ana sayfa bunu izleyip feed'i sıfırdan yükler (engellenen ilanlar
// kalkar ya da geri gelir); feed mantığına dokunulmaz.
let blocksVersion = 0;
const listeners = new Set<() => void>();
export const getBlocksVersion = () => blocksVersion;
export function subscribeBlocksVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function bumpBlocksVersion() {
  blocksVersion += 1;
  listeners.forEach((l) => l());
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase.from('blocks').insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && error.code !== UNIQUE_VIOLATION) {
    throw new ModerationError('Kullanıcı engellenemedi. Lütfen tekrar deneyin.');
  }
  bumpBlocksVersion();
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw new ModerationError('Engel kaldırılamadı. Lütfen tekrar deneyin.');
  bumpBlocksVersion();
}

export type BlockedUser = {
  blocked_id: string;
  created_at: string;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

const BLOCKED_LIMIT = 200;

// blocks'un profiles'a iki FK'si var (blocker_id, blocked_id): gömme açık kısıt adıyla yapılır.
export async function fetchBlockedUsers(userId: string): Promise<BlockedUser[]> {
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked_id, created_at, profiles!blocks_blocked_id_fkey(full_name, avatar_url)')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false })
    .limit(BLOCKED_LIMIT);
  if (error) throw new ModerationError('Engellenenler yüklenemedi.');
  return data ?? [];
}
