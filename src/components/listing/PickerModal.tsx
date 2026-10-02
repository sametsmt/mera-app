import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { normalizeTr } from '@/constants/turkeyCities';
import { colors, fontSize, radius, spacing } from '@/theme';

export type PickerOption = { id: string | number; label: string };

type Props = {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selectedId: string | number | null;
  searchable?: boolean;
  clearLabel?: string;
  onSelect: (id: string | number | null) => void;
  onClose: () => void;
};

export function PickerModal({ visible, title, options, selectedId, searchable, clearLabel, onSelect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeTr(query);
    return q ? options.filter((o) => normalizeTr(o.label).includes(q)) : options;
  }, [options, query]);

  function close() {
    setQuery('');
    onClose();
  }

  function pick(id: string | number | null) {
    setQuery('');
    onSelect(id);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          {searchable ? (
            <TextInput
              style={styles.search}
              value={query}
              onChangeText={setQuery}
              placeholder="Ara"
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
              returnKeyType="search"
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(o) => String(o.id)}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              clearLabel && selectedId != null ? (
                <Pressable style={styles.row} onPress={() => pick(null)} accessibilityRole="button">
                  <Text style={[styles.rowText, { color: colors.danger }]}>{clearLabel}</Text>
                </Pressable>
              ) : null
            }
            ListEmptyComponent={<Text style={styles.empty}>Sonuç bulunamadı.</Text>}
            renderItem={({ item }) => {
              const active = item.id === selectedId;
              return (
                <Pressable style={styles.row} onPress={() => pick(item.id)} accessibilityRole="button">
                  <Text style={[styles.rowText, active && styles.rowActive]}>{item.label}</Text>
                  {active ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    maxHeight: '80%',
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  search: {
    minHeight: 48,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    fontSize: fontSize.md,
    color: colors.text,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  rowText: { fontSize: fontSize.md, color: colors.text },
  rowActive: { fontWeight: '700', color: colors.primary },
  empty: { padding: spacing.lg, textAlign: 'center', color: colors.textMuted },
});
