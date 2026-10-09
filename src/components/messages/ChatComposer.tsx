import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_BODY, validBody } from '@/lib/messaging';
import { colors, radius, spacing, typeScale } from '@/theme';

type Props = {
  sending: boolean;
  error: string | null;
  // Başarıda true: yazma kutusu temizlenir. Başarısızsa metin kutuda kalır.
  onSend: (body: string) => Promise<boolean>;
};

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

// Alttaki yazma kutusu: çok satırlı, 1000 karakter sınırı, boş (yalnız boşluk) iken gönderme kapalı.
export function ChatComposer({ sending, error, onSend }: Props) {
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [text, setText] = useState('');
  const canSend = validBody(text) && !sending;

  async function submit() {
    if (!canSend) return;
    const ok = await onSend(text);
    if (ok) setText('');
  }

  return (
    <View style={[styles.wrap, { paddingBottom: keyboardVisible ? spacing.sm : insets.bottom + spacing.sm }]}>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Mesaj yaz"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={MAX_BODY}
          accessibilityLabel="Mesaj yaz"
          dataDetectorTypes="none"
        />
        <Pressable
          onPress={submit}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Gönder"
          accessibilityState={{ disabled: !canSend }}
          style={[styles.send, !canSend && styles.sendOff]}>
          <Ionicons name="send" size={20} color={colors.white} />
        </Pressable>
      </View>
      {text.length >= 900 ? <Text style={styles.counter}>{text.length}/{MAX_BODY}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 12 : 8,
    paddingBottom: Platform.OS === 'ios' ? 12 : 8,
    fontSize: typeScale.body,
    color: colors.ink,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.4 },
  error: { fontSize: typeScale.caption, color: colors.danger },
  counter: { alignSelf: 'flex-end', fontSize: typeScale.caption, color: colors.inkMuted },
});
