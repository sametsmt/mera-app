import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ReportSheet } from '@/components/listing/ReportSheet';
import { confirmAction } from '@/lib/confirm';
import { LISTING_REPORT, ModerationError, blockUser, reportListing } from '@/lib/moderation';
import { useAuth } from '@/providers/AuthProvider';
import { spacing } from '@/theme';
import type { ReportReason } from '@/types/database';

type Props = {
  listingId: string;
  sellerId: string;
  sellerName: string | null;
  // Satıcı engellenince çağrılır (ilan artık görünmez; detay ekranı kapanır).
  onBlocked: () => void;
};

// "Şikayet et" ve "Satıcıyı engelle". Kendi ilanında görünmez.
export function ModerationActions({ listingId, sellerId, sellerName, onBlocked }: Props) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [reportOpen, setReportOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [blocking, setBlocking] = useState(false);

  if (!userId || userId === sellerId) return null;

  async function submitReport(reason: ReportReason, note: string) {
    if (submitting || !userId) return;
    setSubmitting(true);
    try {
      await reportListing(userId, listingId, reason, note);
      setReportOpen(false);
      Alert.alert('Şikayetiniz alındı', 'Bildiriminiz için teşekkürler. İlan incelenecek.');
    } catch (e) {
      Alert.alert('Şikayet gönderilemedi', e instanceof ModerationError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmBlock() {
    if (blocking || !userId) return;
    const name = sellerName?.trim() || 'Bu kullanıcı';
    const yes = await confirmAction({
      title: 'Satıcıyı engelle',
      message:
        `${name} adlı kullanıcının ilanlarını artık görmeyeceksiniz. ` +
        'Engelledikten sonra ilan görünmez olacağından şikayet edemezsiniz; şikayet etmek istiyorsanız önce ilanı şikayet edin. ' +
        'Engeli Profil > Engellediklerim bölümünden kaldırabilirsiniz.',
      confirmText: 'Engelle',
      destructive: true,
    });
    if (!yes) return;
    setBlocking(true);
    try {
      await blockUser(userId, sellerId);
      Alert.alert('Satıcı engellendi', 'Bu kullanıcının ilanlarını artık görmeyeceksiniz.');
      onBlocked();
    } catch (e) {
      Alert.alert('Engellenemedi', e instanceof ModerationError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setBlocking(false);
    }
  }

  return (
    <View style={styles.row}>
      <Button
        title="Şikayet et"
        icon="flag-outline"
        variant="outlinePrimary"
        onPress={() => setReportOpen(true)}
        disabled={blocking}
        style={styles.flex}
      />
      <Button
        title="Satıcıyı engelle"
        icon="ban-outline"
        variant="danger"
        onPress={confirmBlock}
        loading={blocking}
        style={styles.flex}
      />
      <ReportSheet
        config={LISTING_REPORT}
        visible={reportOpen}
        submitting={submitting}
        onSubmit={submitReport}
        onClose={() => setReportOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
