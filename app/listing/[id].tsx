import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ContactActions } from '@/components/listing/ContactActions';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { InfoRows } from '@/components/listing/InfoRows';
import { ModerationActions } from '@/components/listing/ModerationActions';
import { OwnerActions, OwnerStatusInfo } from '@/components/listing/OwnerActions';
import { StartConversationSheet } from '@/components/messages/StartConversationSheet';
import { PhotoGallery } from '@/components/listing/PhotoGallery';
import { SellerCard } from '@/components/listing/SellerCard';
import { GENDER_LABELS, ageText, formatDate, formatPrice } from '@/lib/format';
import { confirmAction } from '@/lib/confirm';
import {
  ListingError,
  deleteListing,
  fetchListing,
  listingImageUrl,
  renewListing,
  setListingStatus,
  type ListingDetail,
} from '@/lib/listings';
import { useListingPhone } from '@/hooks/useListingPhone';
import { MessagingError, findConversationForListing, startConversation } from '@/lib/messaging';
import { useAuth } from '@/providers/AuthProvider';
import { colors, fontSize, radius, spacing, typeScale } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'missing' }
  | { kind: 'ready'; listing: ListingDetail };

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const [state, setState] = useState<State>({ kind: 'loading' });

  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);
  const userId = session?.user.id;
  // Satıcının profil telefonu (get_listing_phone): yalnızca satıcı göstermeyi açtıysa gelir; yoksa eski contact_phone.
  const sellerPhone = useListingPhone(
    String(id),
    state.kind === 'ready' && state.listing.seller_id !== userId,
  );

  // Mesaj gönder: mevcut konuşma varsa doğrudan ona gider; yoksa ilk mesaj alt sayfası açılır.
  const [sheetOpen, setSheetOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [msgSending, setMsgSending] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);

  async function openMessage(listingId: string) {
    if (!userId || checking) return;
    setChecking(true);
    try {
      const existing = await findConversationForListing(listingId, userId);
      if (existing) {
        // typedRoutes tipleri dev server ile üretilir; yeni rotalar ilk başlatmaya kadar tipte yoktur.
        router.push(`/chat/${existing}` as Href);
      } else {
        setMsgError(null);
        setSheetOpen(true);
      }
    } catch {
      Alert.alert('Mesaj açılamadı', 'Bağlantını kontrol edip tekrar dene.');
    } finally {
      setChecking(false);
    }
  }

  async function sendFirstMessage(listingId: string, body: string) {
    if (msgSending) return;
    setMsgSending(true);
    setMsgError(null);
    try {
      const conversationId = await startConversation(listingId, body);
      setSheetOpen(false);
      router.push(`/chat/${conversationId}` as Href);
    } catch (e) {
      setMsgError(e instanceof MessagingError ? e.message : 'Mesaj gönderilemedi. Bağlantını kontrol edip tekrar dene.');
    } finally {
      setMsgSending(false);
    }
  }

  // İlk yüklemede spinner; sonraki odaklanmalarda (düzenlemeden dönüş vb.) sessizce tazelenir.
  const load = useCallback(async () => {
    if (!loaded.current) setState({ kind: 'loading' });
    try {
      const listing = await fetchListing(String(id), userId);
      setState(listing ? { kind: 'ready', listing } : { kind: 'missing' });
      loaded.current = true;
    } catch {
      if (!loaded.current) setState({ kind: 'error' });
    }
  }, [id, userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function run(action: () => Promise<void>, onDone?: () => void) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      onDone?.();
    } catch (e) {
      Alert.alert('İşlem yapılamadı', e instanceof ListingError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete(listingId: string) {
    const yes = await confirmAction({
      title: 'İlanı Sil',
      message: 'İlan ve fotoğrafları kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      confirmText: 'Sil',
      destructive: true,
    });
    if (!yes) return;
    await run(() => deleteListing(listingId), goBack);
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (state.kind === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state.kind === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>İlan yüklenemedi. Lütfen tekrar deneyin.</Text>
        <Button title="Tekrar dene" variant="outline" onPress={load} style={styles.action} />
      </View>
    );
  }

  if (state.kind === 'missing') {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={56} color={colors.textMuted} />
        <Text style={styles.missingTitle}>Bu ilan artık yayında değil</Text>
        <Text style={styles.muted}>Bu ilan satılmış, kaldırılmış ya da süresi dolmuş olabilir.</Text>
        <Button title="Geri Dön" onPress={goBack} style={styles.action} />
      </View>
    );
  }

  const l = state.listing;
  const urls = l.listing_images.map((i) => listingImageUrl(i.path));
  const isOwn = session?.user.id === l.seller_id;
  const location = `${l.city} / ${l.district}`;

  async function share() {
    try {
      await Share.share({ message: `${l.title}\n${formatPrice(l.price)} · ${location}` });
    } catch {
      // Paylaşım iptal/hata: sessiz.
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerActions}>
              <FavoriteButton listingId={l.id} sellerId={l.seller_id} size={24} />
              <Pressable onPress={share} hitSlop={12} accessibilityRole="button" accessibilityLabel="Paylaş">
                <Ionicons name="share-outline" size={24} color={colors.text} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll}>
        <PhotoGallery urls={urls} categorySlug={l.categories?.slug} />

        <View style={styles.content}>
          {isOwn ? <OwnerStatusInfo listing={l} /> : null}

          <View style={styles.titleBlock}>
            <View style={styles.priceRow}>
              <Text style={styles.price} numberOfLines={1}>
                {formatPrice(l.price)}
              </Text>
              {l.price_negotiable ? (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>Pazarlık payı var</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.title}>{l.title}</Text>
          </View>

          <InfoRows
            items={[
              { label: 'Kategori', value: l.categories?.name },
              { label: 'Sınıf', value: l.animal_classes?.name },
              { label: 'Irk', value: l.breeds?.name },
              { label: 'Cinsiyet', value: l.gender ? GENDER_LABELS[l.gender] : null },
              { label: 'Yaş', value: l.age_months != null ? ageText(l.age_months) : null },
              { label: 'Kilo', value: l.weight_kg != null ? `${String(l.weight_kg).replace('.', ',')} kg` : null },
              { label: 'Adet', value: String(l.quantity) },
              { label: 'Konum', value: location },
              { label: 'İlan tarihi', value: formatDate(l.created_at) },
            ]}
          />

          {l.description ? (
            <View style={styles.block}>
              <Text style={styles.sectionTitle}>Açıklama</Text>
              <Text style={styles.description}>{l.description}</Text>
            </View>
          ) : null}

          {isOwn ? (
            <OwnerActions
              listing={l}
              busy={busy}
              hideStatus
              onEdit={() => router.push({ pathname: '/listing/edit/[id]', params: { id: l.id } })}
              onRenew={() => run(async () => void (await renewListing(l.id)), load)}
              onMarkSold={() => run(() => setListingStatus(l.id, 'sold'), load)}
              onReactivate={() => run(() => setListingStatus(l.id, 'active'), load)}
              onDelete={() => confirmDelete(l.id)}
            />
          ) : (
            <>
              <View style={styles.sellerCard}>
                <Text style={styles.sectionTitle}>Satıcı</Text>
                <SellerCard seller={l.profiles} />
                <ContactActions
                  phone={sellerPhone.phone ?? l.contact_phone}
                  isOwn={false}
                  phoneReady={sellerPhone.ready}
                  onMessage={() => openMessage(l.id)}
                  messageBusy={checking}
                />
              </View>
              <ModerationActions
                listingId={l.id}
                sellerId={l.seller_id}
                sellerName={l.profiles?.full_name ?? null}
                onBlocked={goBack}
              />
              <StartConversationSheet
                visible={sheetOpen}
                sending={msgSending}
                error={msgError}
                onSend={(body) => sendFirstMessage(l.id, body)}
                onClose={() => setSheetOpen(false)}
              />
            </>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  scroll: { paddingBottom: spacing.xl * 2 },
  content: { padding: spacing.md, gap: spacing.md, width: '100%', maxWidth: 560, alignSelf: 'center' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  titleBlock: { gap: spacing.xs },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  // Fiyat gerekirse kısalır, çip sağda kalır.
  price: { flexShrink: 1, fontSize: fontSize.xl, fontWeight: '800', color: colors.primary },
  tag: {
    flexShrink: 0,
    backgroundColor: 'rgba(226, 167, 46, 0.18)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  tagText: { fontSize: fontSize.sm, fontWeight: '600', color: '#8A6410' },
  block: { gap: spacing.sm },
  sectionTitle: { fontSize: typeScale.title, fontWeight: '700', color: colors.ink },
  description: { fontSize: fontSize.md, lineHeight: 22, color: colors.ink },
  sellerCard: {
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  missingTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center' },
  muted: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  errorText: { fontSize: fontSize.md, color: colors.danger, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
