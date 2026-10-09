import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { fetchUnreadCount } from '@/lib/messaging';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Message } from '@/types/database';

// insert: messages tablosuna yeni satır geldi (RLS: yalnızca benim konuşmalarım). message, olay yükünde gelen alanlar
// (kolon yetkisi yüzünden eksik olabilir; eksikse ekranlar yeniden çeker). resync: bağlantı yenilendi ya da uygulama öne
// geldi; kaçırılmış olay olabilir, ekranlar kendini tazelemeli.
export type MessagingEvent =
  | { type: 'insert'; conversationId: string; message: Partial<Message> }
  | { type: 'resync' };

type Listener = (event: MessagingEvent) => void;

type MessagingContextValue = {
  unreadCount: number;
  refreshUnread: () => void;
  subscribe: (listener: Listener) => () => void;
};

const MessagingContext = createContext<MessagingContextValue>({
  unreadCount: 0,
  refreshUnread: () => {},
  subscribe: () => () => {},
});

const UNREAD_DEBOUNCE_MS = 400;

// Tek global realtime aboneliği (messages INSERT, filtresiz: güvenlik RLS select politikasına dayanır) ve toplam
// okunmamış sayısı. Oturum kapanınca ve hesap değişince kanal kesin kapanır, dinleyiciler temizlenir.
export function MessagingProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [unreadCount, setUnreadCount] = useState(0);
  const listeners = useRef(new Set<Listener>());
  const epoch = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadUnread = useCallback(async () => {
    if (!userId) return;
    const mine = epoch.current;
    try {
      const n = await fetchUnreadCount();
      if (mine === epoch.current) setUnreadCount(n);
    } catch {
      // Sessiz: rozet bir sonraki tetiklemede düzelir.
    }
  }, [userId]);

  const refreshUnread = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      loadUnread();
    }, UNREAD_DEBOUNCE_MS);
  }, [loadUnread]);

  const emit = useCallback((event: MessagingEvent) => {
    listeners.current.forEach((l) => l(event));
  }, []);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    epoch.current += 1;
    setUnreadCount(0);
    if (!userId) return;

    loadUnread();
    let subscribedBefore = false;
    const channel = supabase
      .channel(`messages-inserts:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const row = (payload.new ?? {}) as Partial<Message>;
        if (!row.conversation_id) {
          emit({ type: 'resync' });
          refreshUnread();
          return;
        }
        // Yalnızca konuşma kimliği loglanır, mesaj metni asla.
        if (__DEV__) console.log('[messaging] insert', row.conversation_id);
        emit({ type: 'insert', conversationId: row.conversation_id, message: row });
        refreshUnread();
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        if (subscribedBefore) {
          emit({ type: 'resync' });
          refreshUnread();
        }
        subscribedBefore = true;
      });

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        emit({ type: 'resync' });
        refreshUnread();
      }
    });

    return () => {
      epoch.current += 1;
      appState.remove();
      supabase.removeChannel(channel);
      listeners.current.clear();
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [userId, loadUnread, refreshUnread, emit]);

  const value = useMemo(
    () => ({ unreadCount, refreshUnread, subscribe }),
    [unreadCount, refreshUnread, subscribe],
  );
  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

export function useMessaging() {
  return useContext(MessagingContext);
}
