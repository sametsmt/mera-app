import { messagingLimitMessage, type RpcErrorLike } from '@/lib/messagingErrors';
import { supabase } from '@/lib/supabase';
import type { ConversationReportReason, ConversationRow, Message } from '@/types/database';

export const MAX_BODY = 1000;
export const MESSAGE_PAGE = 30;
export const CONVERSATION_PAGE = 20;

// conversations ve messages için select('*') kullanılamaz (okundu kolonları yetkisiz): açık kolon listesi.
const MESSAGE_COLUMNS = 'id, conversation_id, sender_id, body, created_at';

export type MessagingErrorKind = 'blocked' | 'validation' | 'own' | 'limit' | 'network';

export class MessagingError extends Error {
  kind: MessagingErrorKind;
  constructor(kind: MessagingErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

// Sunucudaki gövde temizliğiyle aynı: baştaki/sondaki boşluk, sekme, satır sonu atılır.
export function trimBody(body: string): string {
  return body.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
}

export function validBody(body: string): boolean {
  const n = trimBody(body).length;
  return n >= 1 && n <= MAX_BODY;
}

// RPC hataları: 42501 = engel/yetki/ilan uygun değil (genel metin, ayrım sızdırılmaz), 22023 = geçersiz parametre,
// MR001/MR002 = hız ve kopya sınırı (0012; code ve hint sarmalanmadan önce Supabase hatasından okunur).
function mapError(error: RpcErrorLike, context: 'start' | 'send'): MessagingError {
  const limit = messagingLimitMessage(error);
  if (limit) return new MessagingError('limit', limit);
  if (error.code === '42501') {
    return new MessagingError(
      'blocked',
      context === 'start' ? 'Bu ilana şu an mesaj gönderilemiyor.' : 'Bu konuşmaya şu an mesaj gönderilemiyor.',
    );
  }
  if (error.code === '22023') {
    if (error.message?.includes('Kendi ilanına')) {
      return new MessagingError('own', 'Kendi ilanına mesaj yazamazsın.');
    }
    return new MessagingError('validation', 'Mesaj 1 ile 1000 karakter arasında olmalı.');
  }
  return new MessagingError('network', 'Mesaj gönderilemedi. Bağlantını kontrol edip tekrar dene.');
}

// report_conversation hataları: MR003 (0012) yardımcıdan; 42501 = konuşmanın tarafı değilsin ya da konuşma yok.
function mapReportError(error: RpcErrorLike): MessagingError {
  const limit = messagingLimitMessage(error);
  if (limit) return new MessagingError('limit', limit);
  if (error.code === '42501') return new MessagingError('blocked', 'Bu konuşma şikayet edilemiyor.');
  return new MessagingError('network', 'Şikayet gönderilemedi. Lütfen tekrar dene.');
}

export async function fetchConversations(limit: number, before?: string | null): Promise<ConversationRow[]> {
  const { data, error } = await supabase.rpc('list_conversations', { p_limit: limit, p_before: before ?? null });
  if (error) throw new Error('list_conversations');
  return data ?? [];
}

// Konuşma yok, katılımcı değilsiniz ya da engelleyen taraftasınız: null ("Konuşma bulunamadı").
export async function fetchConversation(id: string): Promise<ConversationRow | null> {
  const { data, error } = await supabase.rpc('get_conversation', { p_conversation_id: id });
  if (error) throw new Error('get_conversation');
  return data?.[0] ?? null;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_unread_message_count');
  if (error) throw new Error('get_unread_message_count');
  return data ?? 0;
}

export async function markConversationRead(id: string): Promise<void> {
  await supabase.rpc('mark_conversation_read', { p_conversation_id: id });
}

export async function findConversationForListing(listingId: string, buyerId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', listingId)
    .eq('buyer_id', buyerId)
    .maybeSingle();
  if (error) throw new Error('find conversation');
  return data?.id ?? null;
}

export async function startConversation(listingId: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', {
    p_listing_id: listingId,
    p_body: trimBody(body),
  });
  if (error || !data) throw mapError(error ?? {}, 'start');
  return data;
}

export async function sendMessage(conversationId: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('send_message', {
    p_conversation_id: conversationId,
    p_body: trimBody(body),
  });
  if (error || !data) throw mapError(error ?? {}, 'send');
  return data;
}

// Yalnızca RPC; tabloya doğrudan yazılmaz. Not boşsa null gönderilir.
export async function reportConversation(
  conversationId: string,
  reason: ConversationReportReason,
  note: string,
): Promise<void> {
  const { error } = await supabase.rpc('report_conversation', {
    p_conversation_id: conversationId,
    p_reason: reason,
    p_note: note.trim() || null,
  });
  if (error) throw mapReportError(error);
}

// En yeni önce; before verilirse yalnızca ondan eski mesajlar.
export async function fetchMessages(conversationId: string, before?: string | null): Promise<Message[]> {
  let query = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(MESSAGE_PAGE);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw new Error('fetch messages');
  return data ?? [];
}
