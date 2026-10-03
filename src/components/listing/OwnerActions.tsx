import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { canRenew, displayStatus, remainingText } from '@/lib/listingStatus';
import { colors, fontSize, spacing } from '@/theme';
import type { ListingStatus } from '@/types/database';

type Props = {
  listing: { status: ListingStatus; expires_at: string };
  busy: boolean;
  onEdit: () => void;
  onRenew: () => void;
  onMarkSold: () => void;
  onReactivate: () => void;
  onDelete: () => void;
};

const NOTES: Partial<Record<ReturnType<typeof displayStatus>, string>> = {
  expired: 'İlanınızın süresi doldu; yenileyene kadar başkaları göremez.',
  pending: 'İlanınız inceleniyor. Bu sırada düzenlenemez.',
  rejected: 'İlanınız yayınlanmadı. Düzenlenemez; silebilirsiniz.',
  removed: 'Bu ilan kaldırıldı. Yalnızca silebilirsiniz.',
  sold: 'Bu ilanı satıldı olarak işaretlediniz; başkaları göremez.',
};

// Sahibine görünen durum ve işlemler. Hangi işlemin açık olduğu DB kurallarını (0004) yansıtır.
export function OwnerActions({ listing, busy, onEdit, onRenew, onMarkSold, onReactivate, onDelete }: Props) {
  const status = displayStatus(listing);
  const remaining = remainingText(listing);
  const isActive = listing.status === 'active'; // süresi dolmuş dahil

  return (
    <View style={styles.box}>
      <View style={styles.statusRow}>
        <StatusBadge status={status} />
        {remaining ? <Text style={styles.remaining}>{remaining}</Text> : null}
      </View>
      {NOTES[status] ? <Text style={styles.note}>{NOTES[status]}</Text> : null}

      {isActive ? <Button title="Düzenle" icon="create-outline" onPress={onEdit} disabled={busy} /> : null}
      {canRenew(listing) ? (
        <Button title="Yenile" icon="refresh" variant="outline" onPress={onRenew} disabled={busy} />
      ) : null}
      {isActive ? (
        <Button title="Satıldı olarak işaretle" icon="checkmark-circle-outline" variant="outline" onPress={onMarkSold} disabled={busy} />
      ) : null}
      {listing.status === 'sold' ? (
        <Button title="Yayına geri al" icon="arrow-undo-outline" onPress={onReactivate} disabled={busy} />
      ) : null}
      <Button title="İlanı Sil" icon="trash-outline" variant="danger" onPress={onDelete} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  remaining: { fontSize: fontSize.sm, color: colors.textMuted },
  note: { fontSize: fontSize.sm, color: colors.textMuted },
});
