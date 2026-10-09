import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AvatarError, changeAvatar, removeAvatar } from '@/lib/avatar';
import { confirmAction } from '@/lib/confirm';
import { colors } from '@/theme';

type Props = {
  userId: string;
  uri: string | null;
  name: string | null;
  // Profildeki avatar_url'i günceller (null = kaldır). Başarıyı döndürür.
  onSaveUrl: (url: string | null) => Promise<boolean>;
};

const SIZE = 96;

// Profil dairesi: dokununca menü (galeri, kamera, kaldır, vazgeç); fotoğraf yoksa harfli daire kalır. Köşedeki kamera
// simgesi dokunulabilir olduğunu gösterir. Seçim kare kırpma arayüzüyle yapılır; sıkıştırma ve yükleme lib/avatar'da.
export function AvatarPicker({ userId, uri, name, onSaveUrl }: Props) {
  const [busy, setBusy] = useState(false);

  async function pick(source: 'library' | 'camera') {
    try {
      if (source === 'library') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('İzin gerekli', 'Fotoğraflarına erişim izni vermedin. Ayarlar’dan izin verebilirsin.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('İzin gerekli', 'Kamera izni vermedin. Ayarlar’dan izin verebilirsin.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      };
      const result =
        source === 'library'
          ? await ImagePicker.launchImageLibraryAsync(options)
          : await ImagePicker.launchCameraAsync(options);
      if (result.canceled || !result.assets[0]) return; // iptal: sessiz
      const asset = result.assets[0];

      setBusy(true);
      await changeAvatar(userId, { uri: asset.uri, width: asset.width, height: asset.height }, uri, (url) =>
        onSaveUrl(url),
      );
    } catch (e) {
      const message =
        e instanceof AvatarError ? e.message : 'Fotoğraf yüklenemedi. Bağlantını kontrol edip tekrar dene.';
      Alert.alert('Fotoğraf yüklenemedi', message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const yes = await confirmAction({
      title: 'Fotoğrafı kaldır',
      message: 'Profil fotoğrafın kaldırılsın mı?',
      confirmText: 'Kaldır',
      destructive: true,
    });
    if (!yes) return;
    setBusy(true);
    try {
      await removeAvatar(uri, () => onSaveUrl(null));
    } catch (e) {
      Alert.alert('Fotoğraf kaldırılamadı', e instanceof AvatarError ? e.message : 'Fotoğraf kaldırılamadı. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  function openMenu() {
    if (busy) return;
    const hasPhoto = !!uri;
    const items: { label: string; run?: () => void; destructive?: boolean }[] = [
      { label: 'Galeriden seç', run: () => void pick('library') },
      { label: 'Fotoğraf çek', run: () => void pick('camera') },
      ...(hasPhoto ? [{ label: 'Fotoğrafı kaldır', run: () => void remove(), destructive: true }] : []),
      { label: 'Vazgeç' },
    ];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: items.map((i) => i.label),
          cancelButtonIndex: items.length - 1,
          destructiveButtonIndex: items.findIndex((i) => i.destructive),
        },
        (index) => items[index]?.run?.(),
      );
      return;
    }
    // Android: Alert en çok 3 düğme gösterebilir; denenmedi. Fotoğraf varken "Galeriden seç / Fotoğraf çek / Kaldır"
    // gösterilir, dışarı dokunmak vazgeçmektir.
    Alert.alert(
      'Profil fotoğrafı',
      undefined,
      items
        .filter((i) => i.label !== 'Vazgeç')
        .slice(0, 3)
        .map((i) => ({ text: i.label, style: i.destructive ? ('destructive' as const) : ('default' as const), onPress: i.run })),
      { cancelable: true },
    );
  }

  return (
    <Pressable
      onPress={openMenu}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Profil fotoğrafını değiştir"
      style={styles.wrap}>
      <Avatar uri={uri} name={name} size={SIZE} />
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.white} />
        </View>
      ) : null}
      <View style={styles.camera} pointerEvents="none">
        <Ionicons name="camera" size={16} color={colors.white} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE },
  busy: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: SIZE / 2,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
