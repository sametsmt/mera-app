import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ListingThumb } from '@/components/messages/ListingThumb';
import { UnreadBadge } from '@/components/messages/UnreadBadge';
import { relativeTime } from '@/lib/format';
import { colors, radius, spacing, typeScale } from '@/theme';
import type { ConversationRow as Row } from '@/types/database';

type Props = { item: Row; userId: string | undefined; onPress: (id: string) => void };

// Konuşma listesi satırı: ilanın fotoğrafı, karşı tarafın adı, ilan başlığı, son mesaj önizlemesi (düz metin), zaman, rozet.
function ConversationRowBase({ item, userId, onPress }: Props) {
  const name = item.other_full_name?.trim() || 'Kullanıcı';
  const mine = item.last_message_sender_id === userId;
  const preview = item.last_message_body ? `${mine ? 'Sen: ' : ''}${item.last_message_body}` : '';
  const unread = item.unread_count > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${item.listing_title}${unread ? `, ${item.unread_count} okunmamış mesaj` : ''}`}
      onPress={() => onPress(item.conversation_id)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
      <ListingThumb path={item.listing_thumb_path} size={48} />
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.name, unread && styles.bold]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.time} numberOfLines={1}>
            {relativeTime(item.last_message_at)}
          </Text>
        </View>
        <Text style={styles.listing} numberOfLines={1}>
          {item.listing_title}
        </Text>
        <View style={styles.bottom}>
          <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
            {preview}
          </Text>
          <UnreadBadge count={item.unread_count} />
        </View>
      </View>
    </Pressable>
  );
}

export const ConversationRow = memo(ConversationRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
    padding: spacing.sm + 4,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { flex: 1, fontSize: typeScale.body, fontWeight: '600', color: colors.ink },
  bold: { fontWeight: '800' },
  time: { fontSize: typeScale.caption, color: colors.inkMuted },
  listing: { fontSize: typeScale.caption, color: colors.primary },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  preview: { flex: 1, fontSize: typeScale.caption + 1, color: colors.inkMuted },
  previewUnread: { color: colors.ink, fontWeight: '600' },
});
