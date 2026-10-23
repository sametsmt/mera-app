import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ReportSheet } from '@/components/listing/ReportSheet';
import { ChatComposer } from '@/components/messages/ChatComposer';
import { ListingThumb } from '@/components/messages/ListingThumb';
import { MessageBubble } from '@/components/messages/MessageBubble';
import { useChat } from '@/hooks/useChat';
import { confirmAction } from '@/lib/confirm';
import { MessagingError, reportConversation } from '@/lib/messaging';
import { CONVERSATION_REPORT, ModerationError, blockUser } from '@/lib/moderation';
import { colors, fontSize, spacing, typeScale } from '@/theme';
import type { ConversationReportReason } from '@/types/database';

// Sohbet ekranı (kök Stack, çubuksuz). Ters (inverted) liste: en yeni mesaj altta, yukarı kaydırınca eski sayfalar
// yüklenir. Mesajlar düz metindir. Yazma kutusu yalnızca can_send iken; değilse genel metin.
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const chat = useChat(String(id));
  const wrapRef = useRef<View>(null);
  const [offset, setOffset] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const title = chat.meta?.other_full_name?.trim() || 'Sohbet';

  if (chat.loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Sohbet' }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (chat.notFound) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ title: 'Sohbet' }} />
        <EmptyState
          icon="chatbubble-outline"
          title="Konuşma bulunamadı"
          text="Bu konuşmaya erişemiyorsun ya da konuşma kaldırılmış olabilir."
        />
      </View>
    );
  }

  if (chat.error || !chat.meta) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Sohbet' }} />
        <Text style={styles.error}>Mesajlar yüklenemedi. Tekrar dene.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={chat.retry} style={styles.retry} />
      </View>
    );
  }

  const meta = chat.meta;
  const userId = chat.userId;
  const otherName = meta.other_full_name?.trim() || 'Bu kullanıcı';

  async function confirmBlock() {
    if (blocking || !userId) return;
    const yes = await confirmAction({
      title: 'Kullanıcıyı engelle',
      message:
        `${otherName} adlı kullanıcının ilanlarını görmeyeceksin ve bu konuşmaya mesaj gönderemeyeceksin. ` +
        'Engeli Profil > Engellediklerim bölümünden kaldırabilirsin.',
      confirmText: 'Engelle',
      destructive: true,
    });
    if (!yes) return;
    setBlocking(true);
    try {
      await blockUser(userId, meta.other_user_id);
      router.back();
    } catch (e) {
      Alert.alert('Engellenemedi', e instanceof ModerationError ? e.message : 'Lütfen tekrar dene.');
    } finally {
      setBlocking(false);
    }
  }

  async function submitReport(reason: ConversationReportReason, note: string) {
    if (reporting) return;
    setReporting(true);
    try {
      await reportConversation(meta.conversation_id, reason, note);
      setReportOpen(false);
      Alert.alert('Teşekkürler. Şikayetin incelenecek.', 'İstersen bu kullanıcıyı engelleyebilirsin.', [
        { text: 'Şimdi değil', style: 'cancel' },
        { text: 'Engelle', style: 'destructive', onPress: () => void confirmBlock() },
      ]);
    } catch (e) {
      Alert.alert('Şikayet gönderilemedi', e instanceof MessagingError ? e.message : 'Lütfen tekrar dene.');
    } finally {
      setReporting(false);
    }
  }

  function openMenu() {
    const report = () => setReportOpen(true);
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Kullanıcıyı şikayet et', 'Engelle', 'Vazgeç'],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
        },
        (i) => {
          if (i === 0) report();
          else if (i === 1) void confirmBlock();
        },
      );
      return;
    }
    Alert.alert(title, undefined, [
      { text: 'Kullanıcıyı şikayet et', onPress: report },
      { text: 'Engelle', style: 'destructive', onPress: () => void confirmBlock() },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  return (
    <View
      ref={wrapRef}
      style={styles.flex}
      // Klavye kaydırma payı: ekran üstünden bu görünümün üstüne olan uzaklık (başlık yüksekliği).
      onLayout={() => wrapRef.current?.measureInWindow((_x, y) => setOffset(y))}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <Pressable
              onPress={openMenu}
              hitSlop={12}
              disabled={blocking}
              accessibilityRole="button"
              accessibilityLabel="Seçenekler">
              <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <ReportSheet
        config={CONVERSATION_REPORT}
        visible={reportOpen}
        submitting={reporting}
        onSubmit={submitReport}
        onClose={() => setReportOpen(false)}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={offset}>
        {meta.listing_id ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`İlan: ${meta.listing_title}`}
            onPress={() => router.push({ pathname: '/listing/[id]', params: { id: meta.listing_id as string } })}
            style={styles.listing}>
            <ListingThumb path={meta.listing_thumb_path} size={40} />
            <Text style={styles.listingText} numberOfLines={1}>
              {meta.listing_title}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.listing}>
            <ListingThumb path={meta.listing_thumb_path} size={40} />
            <Text style={styles.listingGone} numberOfLines={1}>
              {meta.listing_title} · İlan artık yayında değil
            </Text>
          </View>
        )}

        <FlatList
          style={styles.flex}
          data={chat.items}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble message={item} mine={item.sender_id === chat.userId} />}
          inverted
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
          onEndReached={chat.loadOlder}
          onEndReachedThreshold={0.4}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListFooterComponent={
            chat.loadingOlder ? (
              <ActivityIndicator style={styles.footer} color={colors.primary} />
            ) : chat.olderError ? (
              <Pressable onPress={chat.loadOlder} style={styles.footer} accessibilityRole="button">
                <Text style={styles.error}>Daha eski mesajlar yüklenemedi. Tekrar dene</Text>
              </Pressable>
            ) : null
          }
        />

        {chat.cannotSend ? (
          <View style={styles.blocked}>
            <Text style={styles.blockedText}>Bu konuşmaya şu an mesaj gönderilemiyor.</Text>
          </View>
        ) : (
          <ChatComposer sending={chat.sending} error={chat.sendError} onSend={chat.send} />
        )}
      </KeyboardAvoidingView>
    </View>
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
  listing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  listingText: { flex: 1, fontSize: typeScale.caption + 1, fontWeight: '600', color: colors.primary },
  listingGone: { flex: 1, fontSize: typeScale.caption + 1, color: colors.inkMuted },
  list: { paddingVertical: spacing.sm },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
  blocked: {
    padding: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  blockedText: { fontSize: fontSize.md, color: colors.inkMuted, textAlign: 'center' },
});
