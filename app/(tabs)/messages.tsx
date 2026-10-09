import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ConversationRow } from '@/components/messages/ConversationRow';
import { TAB_BAR_PROTRUSION } from '@/components/navigation/MeraTabBar';
import { useConversations } from '@/hooks/useConversations';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, spacing } from '@/theme';

// Mesajlar: konuşma listesi (son mesaja göre), çek-yenile, sayfalama, odaklanınca ve yeni mesajda tazeleme.
export default function MessagesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const list = useConversations();

  const open = useCallback(
    // typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur.
    (id: string) => router.push(`/chat/${id}` as Href),
    [router],
  );

  if (list.loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (list.error && list.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Mesajlar yüklenemedi. Tekrar dene.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={list.retry} style={styles.retry} />
      </View>
    );
  }

  if (list.items.length === 0) {
    return (
      <EmptyState
        icon="chatbubble-outline"
        title="Henüz mesajın yok"
        text="İlan sahipleriyle burada yazışacaksın."
      />
    );
  }

  return (
    <FlatList
      style={styles.flex}
      data={list.items}
      keyExtractor={(i) => i.conversation_id}
      renderItem={({ item }) => <ConversationRow item={item} userId={userId} onPress={open} />}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm + 4 }} />}
      refreshing={list.refreshing}
      onRefresh={list.refresh}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        list.loadingMore ? (
          <ActivityIndicator style={styles.footer} color={colors.primary} />
        ) : list.moreError ? (
          <Pressable onPress={list.loadMore} style={styles.footer} accessibilityRole="button">
            <Text style={styles.error}>Daha fazla yüklenemedi. Tekrar dene</Text>
          </Pressable>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  error: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: spacing.md },
  // Alt dolgu: alt çubuğun taşma payı (İlan Ver düğmesi) son satırın üstüne binmesin.
  list: { padding: spacing.md, paddingBottom: spacing.xl + TAB_BAR_PROTRUSION },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
});
