import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { CONVERSATION_PAGE, fetchConversations } from '@/lib/messaging';
import { useMessaging } from '@/providers/MessagingProvider';
import type { ConversationRow } from '@/types/database';

// Mesajlar listesi: ilk sayfa + p_before ile sayfalama. Odaklanınca sessiz tazeleme; yeni mesaj olayında ve bağlantı
// yenilenince (realtime) ilk sayfa yeniden çekilir. Daha önce yüklenmiş eski sayfalar korunur (id ile birleştirilir).
export function useConversations() {
  const { subscribe, refreshUnread } = useMessaging();
  const [items, setItems] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const loaded = useRef(false);
  const busyMore = useRef(false);
  const epoch = useRef(0);

  // Ilk sayfa taze: bellekteki eski sayfalar (ilk sayfadan eski olanlar) korunur, ilk sayfadakiler tazesiyle değişir.
  const loadFirst = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const mine = ++epoch.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const page = await fetchConversations(CONVERSATION_PAGE);
      if (mine !== epoch.current) return;
      setError(false);
      setMoreError(false);
      setItems((prev) => {
        if (mode === 'initial' || !loaded.current) return page;
        const oldest = page.length > 0 ? page[page.length - 1].last_message_at : null;
        const freshIds = new Set(page.map((p) => p.conversation_id));
        const older = prev.filter(
          (p) => !freshIds.has(p.conversation_id) && oldest !== null && p.last_message_at < oldest,
        );
        return [...page, ...older];
      });
      if (mode === 'initial' || !loaded.current) setHasMore(page.length === CONVERSATION_PAGE);
      loaded.current = true;
    } catch {
      if (mine !== epoch.current) return;
      if (!loaded.current) setError(true);
    } finally {
      if (mine === epoch.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFirst(loaded.current ? 'silent' : 'initial');
      refreshUnread();
    }, [loadFirst, refreshUnread]),
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => loadFirst('silent'), 300);
    });
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [subscribe, loadFirst]);

  const loadMore = useCallback(async () => {
    if (busyMore.current || !hasMore || items.length === 0) return;
    busyMore.current = true;
    setLoadingMore(true);
    setMoreError(false);
    const mine = epoch.current;
    try {
      const page = await fetchConversations(CONVERSATION_PAGE, items[items.length - 1].last_message_at);
      if (mine !== epoch.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.conversation_id));
        return [...prev, ...page.filter((p) => !seen.has(p.conversation_id))];
      });
      setHasMore(page.length === CONVERSATION_PAGE);
    } catch {
      if (mine === epoch.current) setMoreError(true);
    } finally {
      busyMore.current = false;
      setLoadingMore(false);
    }
  }, [hasMore, items]);

  const refresh = useCallback(() => loadFirst('refresh'), [loadFirst]);
  const retry = useCallback(() => {
    loaded.current = false;
    return loadFirst('initial');
  }, [loadFirst]);

  return { items, loading, refreshing, loadingMore, error, moreError, hasMore, loadMore, refresh, retry };
}
