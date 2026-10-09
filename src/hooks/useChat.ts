import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  MessagingError,
  MESSAGE_PAGE,
  fetchConversation,
  fetchMessages,
  markConversationRead,
  sendMessage,
  trimBody,
} from '@/lib/messaging';
import { useAuth } from '@/providers/AuthProvider';
import { useMessaging } from '@/providers/MessagingProvider';
import type { ConversationRow, Message } from '@/types/database';

// Geçici (realtime kanıtlanana kadar): yalnızca sohbet açıkken ve yalnızca geliştirme modunda ~15 sn'de bir yenileme.
// Realtime iki hesapla doğrulanınca bu yedek kaldırılacak.
const DEV_FALLBACK_POLL_MS = 15000;
const READ_THROTTLE_MS = 1000;

function newestFirst(a: Message, b: Message): number {
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

// id'ye göre birleştirir (sonradan gelen sürüm kazanır: sunucu zamanı yerel eklemenin yerini alır).
function merge(prev: Message[], incoming: Message[]): Message[] {
  const map = new Map<string, Message>();
  for (const m of prev) map.set(m.id, m);
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort(newestFirst);
}

function isComplete(m: Partial<Message>): m is Message {
  return !!(m.id && m.conversation_id && m.sender_id && m.body !== undefined && m.created_at);
}

export function useChat(conversationId: string) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { subscribe, refreshUnread } = useMessaging();
  const [meta, setMeta] = useState<ConversationRow | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [items, setItems] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [cannotSend, setCannotSend] = useState(false);
  const focused = useRef(false);
  const lastRead = useRef(0);
  const busyOlder = useRef(false);
  const initialDone = useRef(false);
  const itemsRef = useRef<Message[]>([]);
  itemsRef.current = items;

  const markRead = useCallback(() => {
    const now = Date.now();
    if (now - lastRead.current < READ_THROTTLE_MS) return;
    lastRead.current = now;
    markConversationRead(conversationId).then(() => refreshUnread());
  }, [conversationId, refreshUnread]);

  // Üst bilgi (karşı taraf, can_send) ve son sayfa. silent: ekranı yükleniyor durumuna sokmaz.
  const loadLatest = useCallback(
    async (silent: boolean) => {
      if (!silent) {
        setLoading(true);
        setError(false);
      }
      try {
        const [row, page] = await Promise.all([fetchConversation(conversationId), fetchMessages(conversationId)]);
        if (!row) {
          setNotFound(true);
          return;
        }
        setNotFound(false);
        setMeta(row);
        setCannotSend(!row.can_send);
        setItems((prev) => (initialDone.current ? merge(prev, page) : page));
        if (!initialDone.current) setHasMore(page.length === MESSAGE_PAGE);
        initialDone.current = true;
        if (focused.current) markRead();
      } catch {
        if (!initialDone.current) setError(true);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [conversationId, markRead],
  );

  useEffect(() => {
    initialDone.current = false;
    setItems([]);
    setMeta(null);
    setNotFound(false);
    loadLatest(false);
  }, [loadLatest]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (initialDone.current) markRead();
      return () => {
        focused.current = false;
      };
    }, [markRead]),
  );

  useEffect(() => {
    return subscribe((event) => {
      if (event.type === 'resync') {
        loadLatest(true);
        return;
      }
      if (event.conversationId !== conversationId) return;
      if (isComplete(event.message)) {
        const m = event.message;
        setItems((prev) => merge(prev, [m]));
        if (focused.current && m.sender_id !== userId) markRead();
      } else {
        loadLatest(true);
      }
    });
  }, [subscribe, conversationId, userId, loadLatest, markRead]);

  useEffect(() => {
    if (!__DEV__) return;
    const t = setInterval(() => loadLatest(true), DEV_FALLBACK_POLL_MS);
    return () => clearInterval(t);
  }, [loadLatest]);

  const loadOlder = useCallback(async () => {
    const list = itemsRef.current;
    if (busyOlder.current || !hasMore || list.length === 0) return;
    busyOlder.current = true;
    setLoadingOlder(true);
    setOlderError(false);
    try {
      const page = await fetchMessages(conversationId, list[list.length - 1].created_at);
      setItems((prev) => merge(prev, page));
      setHasMore(page.length === MESSAGE_PAGE);
    } catch {
      setOlderError(true);
    } finally {
      busyOlder.current = false;
      setLoadingOlder(false);
    }
  }, [conversationId, hasMore]);

  // Başarıda true. Başarısızlıkta sendError dolar (metin kutuda kalır); engel/yetki hatasında yazma kutusu kapanır.
  const send = useCallback(
    async (body: string): Promise<boolean> => {
      if (!userId || sending) return false;
      setSending(true);
      setSendError(null);
      try {
        const id = await sendMessage(conversationId, body);
        const local: Message = {
          id,
          conversation_id: conversationId,
          sender_id: userId,
          body: trimBody(body),
          created_at: new Date().toISOString(),
        };
        setItems((prev) => merge(prev, [local]));
        return true;
      } catch (e) {
        if (e instanceof MessagingError) {
          if (e.kind === 'blocked') setCannotSend(true);
          setSendError(e.message);
        } else {
          setSendError('Mesaj gönderilemedi. Bağlantını kontrol edip tekrar dene.');
        }
        return false;
      } finally {
        setSending(false);
      }
    },
    [conversationId, userId, sending],
  );

  return {
    userId,
    meta,
    notFound,
    items,
    loading,
    error,
    loadingOlder,
    olderError,
    hasMore,
    sending,
    sendError,
    cannotSend,
    send,
    loadOlder,
    retry: () => loadLatest(false),
  };
}
