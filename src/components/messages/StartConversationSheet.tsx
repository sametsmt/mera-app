import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { MAX_BODY, validBody } from '@/lib/messaging';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

type Props = {
  visible: boolean;
  sending: boolean;
  error: string | null;
  onSend: (body: string) => void;
  onClose: () => void;
};

// İlk mesaj alt sayfası: ilanda "Mesaj Gönder"e basılınca (konuşma yoksa) açılır. Gönderme işini çağıran yapar.
export function StartConversationSheet({ visible, sending, error, onSend, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) setText('');
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <Text style={styles.title}>Satıcıya mesaj yaz</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.body}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Merhaba, bu ilan hâlâ duruyor mu?"
              placeholderTextColor={colors.textMuted}
              multiline
              autoFocus
              maxLength={MAX_BODY}
              accessibilityLabel="Mesajın"
              dataDetectorTypes="none"
            />
            <Text style={styles.counter}>
              {text.length}/{MAX_BODY}
            </Text>
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
          </View>
          <View style={styles.actions}>
            <Button title="Vazgeç" variant="outline" onPress={onClose} disabled={sending} style={styles.flex} />
            <Button
              title="Gönder"
              onPress={() => onSend(text)}
              loading={sending}
              disabled={!validBody(text)}
              style={styles.flex}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  body: { padding: spacing.md, gap: spacing.xs },
  input: {
    minHeight: 96,
    maxHeight: 180,
    padding: spacing.md,
    fontSize: typeScale.body,
    color: colors.ink,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
  },
  counter: { alignSelf: 'flex-end', fontSize: typeScale.caption, color: colors.inkMuted },
  error: { fontSize: typeScale.caption, color: colors.danger },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md },
  flex: { flex: 1 },
});
