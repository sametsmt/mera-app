import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { LocationPicker } from '@/components/location/LocationPicker';
import { isValidLocation } from '@/constants/turkeyDistricts';
import { confirmAction } from '@/lib/confirm';
import { signOutAll } from '@/lib/socialAuth';
import { useLocation } from '@/providers/LocationProvider';
import { colors, fontSize, spacing, typeScale } from '@/theme';

// İlk giriş konum ekranı: il ve ilçe seçilmeden uygulama ekranlarına geçilmez (bkz. app/_layout.tsx).
// Kaydedince LocationProvider durumu güncellenir ve kök Stack uygulama ekranlarına geçer.
export default function LocationSetupScreen() {
  const insets = useSafeAreaInsets();
  const location = useLocation();
  const [city, setCity] = useState(location.city ?? '');
  const [district, setDistrict] = useState(location.district ?? '');
  const [saving, setSaving] = useState(false);

  const valid = isValidLocation(city, district);

  async function submit() {
    if (!valid || saving) return;
    setSaving(true);
    const ok = await location.save(city, district);
    if (!ok) {
      setSaving(false);
      Alert.alert('Konum kaydedilemedi', 'Bağlantını kontrol edip tekrar dene.');
    }
    // Başarıda ekran Stack.Protected ile kapanır.
  }

  async function logout() {
    const yes = await confirmAction({
      title: 'Çıkış Yap',
      message: 'Hesabından çıkmak istediğine emin misin?',
      confirmText: 'Çıkış Yap',
      destructive: true,
    });
    if (yes) await signOutAll();
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title}>Konumunu seç</Text>
          <Text style={styles.text}>
            Sana yakın ilanları gösterebilmemiz için il ve ilçeni seçmen gerekiyor. Bunu profilinden sonra
            değiştirebilirsin.
          </Text>
        </View>

        <LocationPicker
          city={city}
          district={district}
          onChange={(next) => {
            setCity(next.city);
            setDistrict(next.district);
          }}
        />

        <Button title="Devam et" onPress={submit} loading={saving} disabled={!valid} />

        <Pressable onPress={logout} hitSlop={8} accessibilityRole="button" style={styles.logout}>
          <Text style={styles.logoutText}>Çıkış yap</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: { gap: spacing.sm },
  title: { fontSize: typeScale.heading, lineHeight: 30, fontWeight: '800', color: colors.ink },
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.inkMuted },
  logout: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  logoutText: { fontSize: fontSize.md, fontWeight: '600', color: colors.inkMuted },
});
