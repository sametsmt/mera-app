import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typeScale } from '@/theme';
import type { Message } from '@/types/database';

function timeLabel(iso: string): string {
  const d = new Date(iso);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

type Props = { message: Message; mine: boolean };

// Mesaj balonu: benim sağda (yeşil), karşı taraf solda (gri). Gövde düz metin: bağlantılar otomatik açılmaz.
function MessageBubbleBase({ message, mine }: Props) {
  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowOther]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
        <Text style={[styles.body, mine && styles.bodyMine]}>{message.body}</Text>
        <Text style={[styles.time, mine && styles.timeMine]}>{timeLabel(message.created_at)}</Text>
      </View>
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: spacing.md },
  rowMine: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: spacing.sm + 4, paddingVertical: spacing.sm, borderRadius: radius.lg, gap: 2 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: colors.line, borderBottomLeftRadius: 4 },
  body: { fontSize: typeScale.body, lineHeight: 21, color: colors.ink },
  bodyMine: { color: colors.white },
  time: { alignSelf: 'flex-end', fontSize: 11, color: colors.inkMuted },
  timeMine: { color: 'rgba(255, 255, 255, 0.8)' },
});
