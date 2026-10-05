import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { canRenew, displayStatus, remainingText } from '@/lib/listingStatus';
import { colors, fontSize, spacing } from '@/theme';
import type { ListingStatus } from '@/types/database';

type Props = {
  listing: { status: ListingStatus; expires_at: string };
  busy: boolean;
  // Durum satırı başka yerde (fotoğrafın altında) gösteriliyorsa true.
  hideStatus?: boolean;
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

// Sahibine görünen durum çipi, kalan süre ve duruma göre not.
export function OwnerStatusInfo({ listing }: { listing: { status: ListingStatus; expires_at: string } }) {
  const status = displayStatus(listing);
  const remaining = remainingText(listing);
  return (
    <View style={styles.statusBox}>
      <View style={styles.statusRow}>
        <StatusBadge status={status} solid />
        {remaining ? <Text style={styles.remaining}>{remaining}</Text> : null}
      </View>
      {NOTES[status] ? <Text style={styles.note}>{NOTES[status]}</Text> : null}
    </View>
  );
}

// Sahibine görünen işlemler. Hangi işlemin açık olduğu DB kurallarını (0004) yansıtır.
export function OwnerActions({
  listing,
  busy,
  hideStatus,
  onEdit,
  onRenew,
  onMarkSold,
  onReactivate,
  onDelete,
}: Props) {
  const isActive = listing.status === 'active'; // süresi dolmuş dahil

  return (
    <View style={styles.box}>
      {hideStatus ? null : <OwnerStatusInfo listing={listing} />}

      {isActive ? <Button title="Düzenle" onPress={onEdit} disabled={busy} /> : null}
      {isActive ? (
        <Button title="Satıldı olarak işaretle" variant="outlinePrimary" onPress={onMarkSold} disabled={busy} />
      ) : null}
      {canRenew(listing) ? (
        <Button title="Yenile" variant="outlinePrimary" onPress={onRenew} disabled={busy} />
      ) : null}
      {/* İpucu yalnızca "Yenile" gizliyken (active ve kalan süre 7 günden fazla): düğme görünürken çelişir. */}
      {isActive && !canRenew(listing) ? (
        <Text style={styles.hint}>Süresi dolmadan 7 gün kala yenilenebilir</Text>
      ) : null}
      {listing.status === 'sold' ? <Button title="Yayına geri al" onPress={onReactivate} disabled={busy} /> : null}
      <Button title="Sil" variant="danger" onPress={onDelete} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  statusBox: { gap: spacing.xs },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  remaining: { fontSize: fontSize.sm, color: colors.inkMuted },
  note: { fontSize: fontSize.sm, color: colors.inkMuted },
  hint: { fontSize: fontSize.sm, color: colors.inkMuted, textAlign: 'center' },
});
