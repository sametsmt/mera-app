import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const ICONS: Record<string, IconName> = {
  buyukbas: 'cow',
  kucukbas: 'sheep',
  kanatli: 'bird',
};

type Props = { slug?: string | null; size?: number; style?: ViewStyle };

export function CoverPlaceholder({ slug, size = 40, style }: Props) {
  return (
    <View style={[styles.box, style]}>
      <MaterialCommunityIcons name={(slug && ICONS[slug]) || 'paw'} size={size} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
