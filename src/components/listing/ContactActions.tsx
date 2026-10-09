import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, fontSize, spacing } from '@/theme';

type Props = {
  phone: string | null;
  isOwn: boolean;
  // Telefon (profil RPC'si) yüklenene kadar yalnızca Ara/WhatsApp satırı gizlenir; Mesaj Gönder hemen görünür.
  phoneReady?: boolean;
  onMessage?: () => void;
  messageBusy?: boolean;
};

async function open(url: string, unavailableMessage: string) {
  try {
    if (!(await Linking.canOpenURL(url))) {
      Alert.alert('Açılamadı', unavailableMessage);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert('Açılamadı', unavailableMessage);
  }
}

export function ContactActions({ phone, isOwn, phoneReady = true, onMessage, messageBusy }: Props) {
  if (isOwn) {
    return (
      <View style={styles.box}>
        <Text style={styles.note}>Bu sizin ilanınız</Text>
      </View>
    );
  }

  // contact_phone: 05XXXXXXXXX → wa.me/90XXXXXXXXXX
  const national = phone ? phone.replace(/\D/g, '').slice(-10) : null;

  return (
    <View style={styles.box}>
      {!phoneReady ? null : phone && national ? (
        <View style={styles.row}>
          <Button
            title="Ara"
            icon="call"
            onPress={() => open(`tel:${phone}`, 'Bu cihazda arama yapılamıyor.')}
            style={styles.flex}
          />
          <Button
            title="WhatsApp"
            icon="logo-whatsapp"
            onPress={() => open(`https://wa.me/90${national}`, 'Bu cihazda WhatsApp bağlantısı açılamıyor.')}
            style={styles.flex}
          />
        </View>
      ) : (
        <Text style={styles.note}>Satıcı telefon paylaşmadı</Text>
      )}
      <Button
        title="Mesaj Gönder"
        icon="chatbubble-outline"
        variant="outlinePrimary"
        onPress={() => onMessage?.()}
        loading={messageBusy}
        disabled={!onMessage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  note: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.sm },
});
