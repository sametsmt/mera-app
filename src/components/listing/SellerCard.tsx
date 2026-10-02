import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { ACCOUNT_LABELS, formatDate } from '@/lib/format';
import type { ListingDetail } from '@/lib/listings';
import { colors, fontSize, radius, spacing } from '@/theme';

export function SellerCard({ seller }: { seller: ListingDetail['profiles'] }) {
  return (
    <View style={styles.card}>
      <Avatar uri={seller?.avatar_url} name={seller?.full_name} size={56} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {seller?.full_name || 'İsimsiz kullanıcı'}
        </Text>
        {seller ? (
          <>
            <Text style={styles.meta}>{ACCOUNT_LABELS[seller.account_type]}</Text>
            <Text style={styles.meta}>{formatDate(seller.created_at)} tarihinden beri üye</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  info: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
});
