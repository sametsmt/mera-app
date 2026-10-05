import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { useAuth } from '@/providers/AuthProvider';
import { useFavorites } from '@/providers/FavoritesProvider';
import { colors } from '@/theme';

type Props = {
  listingId: string;
  sellerId: string;
  size?: number;
  style?: ViewStyle;
};

// Kalp düğmesi. Kendi ilanında görünmez. İlk yükleme bitene kadar pasif ve soluk (durum bilinmiyor);
// yükleme hatasında dokunuş yeniden yüklemeyi dener.
export function FavoriteButton({ listingId, sellerId, size = 22, style }: Props) {
  const { session } = useAuth();
  const { status, isFavorite, toggle, reload } = useFavorites();
  if (!session || sellerId === session.user.id) return null;

  const favorite = status === 'ready' && isFavorite(listingId);
  const unknown = status !== 'ready';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
      accessibilityState={{ disabled: status === 'loading', selected: favorite }}
      onPress={() => (status === 'error' ? reload() : toggle(listingId))}
      disabled={status === 'loading'}
      hitSlop={10}
      style={[styles.base, unknown && styles.unknown, style]}>
      <Ionicons
        name={favorite ? 'heart' : 'heart-outline'}
        size={size}
        color={favorite ? colors.danger : colors.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  unknown: { opacity: 0.4 },
});
