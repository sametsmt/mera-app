import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { confirmAction } from '@/lib/confirm';
import { ModerationError, fetchBlockedUsers, unblockUser, type BlockedUser } from '@/lib/moderation';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, radius, spacing } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; items: BlockedUser[] };

export default function BlockedUsersScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busyId, setBusyId] = useState<string | null>(null);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const items = await fetchBlockedUsers(userId);
      setState({ kind: 'ready', items });
      loaded.current = true;
    } catch {
      if (!loaded.current) setState({ kind: 'error' });
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const retry = useCallback(() => {
    loaded.current = false;
    setState({ kind: 'loading' });
    load();
  }, [load]);

  async function unblock(user: BlockedUser) {
    if (!userId || busyId) return;
    const name = user.profiles?.full_name?.trim() || 'Bu kullanıcı';
    const yes = await confirmAction({
      title: 'Engeli kaldır',
      message: `${name} adlı kullanıcının ilanlarını yeniden görebileceksiniz.`,
      confirmText: 'Engeli kaldır',
    });
    if (!yes) return;
    setBusyId(user.blocked_id);
    try {
      await unblockUser(userId, user.blocked_id);
      setState((s) =>
        s.kind === 'ready' ? { kind: 'ready', items: s.items.filter((i) => i.blocked_id !== user.blocked_id) } : s,
      );
    } catch (e) {
      Alert.alert('İşlem yapılamadı', e instanceof ModerationError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setBusyId(null);
    }
  }

  if (state.kind === 'loading') {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Yükleniyor…</Text>
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Engellenenler yüklenemedi. Lütfen tekrar deneyin.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={retry} style={styles.action} />
      </View>
    );
  }

  if (state.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Engellediğiniz kullanıcı yok</Text>
        <Text style={styles.muted}>Bir ilanın detayından satıcıyı engelleyebilirsiniz.</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.flex}
      data={state.items}
      keyExtractor={(i) => i.blocked_id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Avatar uri={item.profiles?.avatar_url} name={item.profiles?.full_name} size={44} />
          <Text style={styles.name} numberOfLines={1}>
            {item.profiles?.full_name || 'İsimsiz kullanıcı'}
          </Text>
          <Button
            title="Engeli kaldır"
            variant="outline"
            onPress={() => unblock(item)}
            loading={busyId === item.blocked_id}
            disabled={busyId !== null}
            style={styles.unblock}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  name: { flex: 1, fontSize: fontSize.md, fontWeight: '600', color: colors.text },
  unblock: { minHeight: 40, paddingHorizontal: spacing.sm + 4 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  muted: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
