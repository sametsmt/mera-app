import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import {
  buildPayload,
  buildUpdatePayload,
  emptyValues,
  type FormValues,
  type NewPhoto,
  type PhotoItem,
} from '@/lib/listingForm';
import { titleSearchPattern } from '@/lib/escapeLike';
import { isLive } from '@/lib/listingStatus';
import { supabase } from '@/lib/supabase';
import type { Listing, ListingImage, Profile } from '@/types/database';

const BUCKET = 'listing-images';
const FULL_EDGE = 1600;
const FULL_QUALITY = 0.8;
const THUMB_EDGE = 480;
const THUMB_QUALITY = 0.7;

export class ListingError extends Error {}

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Uzun kenarı maxEdge'den büyükse küçültür (küçük orijinal büyütülmez), JPEG olarak kaydeder.
async function compress(photo: NewPhoto, maxEdge: number, quality: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(photo.uri);
  const { width, height } = photo;
  if (width > maxEdge || height > maxEdge) {
    ctx.resize(width >= height ? { width: maxEdge } : { height: maxEdge });
  }
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  return result.uri;
}

async function readBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error('empty file');
  return buffer;
}

type UploadedPhoto = { path: string; thumbPath: string };

// Fotoğrafı küçültür; tam kopya ve thumb'ı yükler. Yüklenen her yolu `uploaded`a ekler (hata temizliği için).
async function uploadNewPhoto(userId: string, photo: NewPhoto, uploaded: string[]): Promise<UploadedPhoto> {
  let fullBytes: ArrayBuffer;
  let thumbBytes: ArrayBuffer;
  try {
    fullBytes = await readBytes(await compress(photo, FULL_EDGE, FULL_QUALITY));
    thumbBytes = await readBytes(await compress(photo, THUMB_EDGE, THUMB_QUALITY));
  } catch {
    throw new ListingError('Fotoğraf işlenemedi. Farklı bir fotoğraf deneyin.');
  }
  const path = `${userId}/${uuidv4()}.jpg`;
  const thumbPath = `${userId}/thumbs/${uuidv4()}.jpg`;
  for (const [p, bytes] of [
    [path, fullBytes],
    [thumbPath, thumbBytes],
  ] as const) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(p, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new ListingError('Fotoğraflar yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.');
    uploaded.push(p);
  }
  return { path, thumbPath };
}

async function removeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await supabase.storage.from(BUCKET).remove(paths).catch(() => {});
}

export async function createListing(
  userId: string,
  values: FormValues,
  onProgress?: (message: string) => void,
): Promise<string> {
  const photos = values.photos.filter((p): p is NewPhoto => p.kind === 'new');
  if (photos.length === 0) throw new ListingError('En az 1 fotoğraf ekleyin.');

  const uploaded: string[] = []; // tam kopyalar ve thumb'lar; hata durumunda hepsi silinir
  const files: UploadedPhoto[] = [];
  let listingId: string | null = null;

  try {
    // a) küçült (tam kopya + thumb, ikisi de orijinalden)  b) yükle
    for (let i = 0; i < photos.length; i++) {
      onProgress?.(`Fotoğraflar yükleniyor (${i + 1}/${photos.length})`);
      files.push(await uploadNewPhoto(userId, photos[i], uploaded));
    }

    // c) ilan satırı
    onProgress?.('İlan kaydediliyor');
    const { data, error } = await supabase
      .from('listings')
      .insert(buildPayload(userId, values))
      .select('id')
      .single();
    if (error || !data) throw new ListingError('İlan kaydedilemedi. Lütfen tekrar deneyin.');
    listingId = data.id;

    // d) fotoğraf satırları
    const { error: imgError } = await supabase.from('listing_images').insert(
      files.map((f, position) => ({
        listing_id: data.id,
        path: f.path,
        thumb_path: f.thumbPath,
        position,
      })),
    );
    if (imgError) throw new ListingError('Fotoğraflar ilana eklenemedi. Lütfen tekrar deneyin.');

    return data.id;
  } catch (e) {
    // e) yetim kayıt bırakma
    await removeFiles(uploaded);
    if (listingId) {
      await supabase.from('listings').delete().eq('id', listingId);
    }
    if (e instanceof ListingError) throw e;
    throw new ListingError('İlan yayınlanamadı. Lütfen tekrar deneyin.');
  }
}

// ---------------------------------------------------------------------------
// Güncelleme, silme, durum, yenileme (yalnızca ilan sahibi; RLS + trigger ayrıca korur)
// ---------------------------------------------------------------------------

// Sıra: yeni dosyaları yükle → ilan alanlarını güncelle → kaldırılan fotoğraf satırlarını sil →
// yeni satırları ekle → sıraları yaz → kaldırılanların dosyalarını sil.
// Satırlar eklenmeden hata olursa yüklenen yeni dosyalar silinir. Satır silme (8 fotoğraf trigger'ı
// yüzünden) eklemeden önce yapılır; araya hata girerse kaldırılan fotoğraflar zaten gitmiş olur.
export async function updateListing(
  listingId: string,
  userId: string,
  values: FormValues,
  original: Pick<ListingImage, 'id' | 'path' | 'thumb_path' | 'position'>[],
  onProgress?: (message: string) => void,
): Promise<void> {
  if (values.photos.length === 0) throw new ListingError('En az 1 fotoğraf ekleyin.');

  const keptIds = new Set(values.photos.flatMap((p) => (p.kind === 'existing' ? [p.id] : [])));
  const removed = original.filter((i) => !keptIds.has(i.id));
  const removedFiles = removed.flatMap((i) => (i.thumb_path ? [i.path, i.thumb_path] : [i.path]));
  const uploaded: string[] = [];
  let rowsDeleted = false;
  let rowsInserted = false;

  try {
    const fresh = new Map<NewPhoto, UploadedPhoto>();
    const newPhotos = values.photos.filter((p): p is NewPhoto => p.kind === 'new');
    for (let i = 0; i < newPhotos.length; i++) {
      onProgress?.(`Fotoğraflar yükleniyor (${i + 1}/${newPhotos.length})`);
      fresh.set(newPhotos[i], await uploadNewPhoto(userId, newPhotos[i], uploaded));
    }

    onProgress?.('İlan kaydediliyor');
    const { data, error } = await supabase
      .from('listings')
      .update(buildUpdatePayload(values))
      .eq('id', listingId)
      .eq('seller_id', userId)
      .select('id')
      .maybeSingle();
    if (error || !data) throw new ListingError('İlan güncellenemedi. Lütfen tekrar deneyin.');

    if (removed.length > 0) {
      const { error: delError } = await supabase
        .from('listing_images')
        .delete()
        .in(
          'id',
          removed.map((i) => i.id),
        );
      if (delError) throw new ListingError('Fotoğraflar güncellenemedi. Lütfen tekrar deneyin.');
      rowsDeleted = true;
    }

    const inserts = values.photos.flatMap((p, position) => {
      const f = p.kind === 'new' ? fresh.get(p) : undefined;
      return f ? [{ listing_id: listingId, path: f.path, thumb_path: f.thumbPath, position }] : [];
    });
    if (inserts.length > 0) {
      const { error: insError } = await supabase.from('listing_images').insert(inserts);
      if (insError) throw new ListingError('Fotoğraflar ilana eklenemedi. Lütfen tekrar deneyin.');
      rowsInserted = true;
    }

    // listing_images'ta (listing_id, position) unique kısıtı yok: sıra doğrudan güncellenir.
    const originalPos = new Map(original.map((i) => [i.id, i.position]));
    const moves = values.photos.flatMap((p, position) =>
      p.kind === 'existing' && originalPos.get(p.id) !== position ? [{ id: p.id, position }] : [],
    );
    const results = await Promise.all(
      moves.map((m) => supabase.from('listing_images').update({ position: m.position }).eq('id', m.id)),
    );
    if (results.some((r) => r.error)) {
      throw new ListingError('Fotoğraf sırası kaydedilemedi. Lütfen tekrar deneyin.');
    }

    await removeFiles(removedFiles);
  } catch (e) {
    if (!rowsInserted) await removeFiles(uploaded);
    if (rowsDeleted) await removeFiles(removedFiles);
    if (e instanceof ListingError) throw e;
    throw new ListingError('İlan güncellenemedi. Lütfen tekrar deneyin.');
  }
}

// Sıra: (varsa) status = removed (ilan gizlenir) → storage dosyaları → ilan satırı (fotoğraf satırları cascade).
// Araya hata girerse ilan gizli "Kaldırıldı" olarak kalır, kırık görsel göstermez; tekrar silinebilir.
// pending/rejected ilanda status değiştirilemez (guard); adım atlanır, DELETE yine serbest.
export async function deleteListing(listingId: string): Promise<void> {
  const failMessage = 'İlan silinemedi. Lütfen tekrar deneyin.';
  const { data: listing, error } = await supabase
    .from('listings')
    .select('id, status, listing_images(path, thumb_path)')
    .eq('id', listingId)
    .maybeSingle();
  if (error) throw new ListingError(failMessage);
  if (!listing) return; // zaten yok

  if (listing.status === 'active' || listing.status === 'sold') {
    const { error: hideError } = await supabase
      .from('listings')
      .update({ status: 'removed' })
      .eq('id', listingId);
    if (hideError) throw new ListingError(failMessage);
  }

  const paths = listing.listing_images.flatMap((i) => (i.thumb_path ? [i.path, i.thumb_path] : [i.path]));
  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths);
    if (storageError) throw new ListingError(failMessage);
  }

  const { data: deleted, error: delError } = await supabase
    .from('listings')
    .delete()
    .eq('id', listingId)
    .select('id');
  if (delError || !deleted || deleted.length === 0) throw new ListingError(failMessage);
}

// sold <-> active. Süresi dolmuşsa active'e dönse de görünmez; kullanıcı "Yenile" ile süreyi uzatır.
export async function setListingStatus(listingId: string, status: 'active' | 'sold'): Promise<void> {
  const { data, error } = await supabase
    .from('listings')
    .update({ status })
    .eq('id', listingId)
    .select('id')
    .maybeSingle();
  if (error || !data) throw new ListingError('İlan durumu güncellenemedi. Lütfen tekrar deneyin.');
}

// Kurallar sunucuda (renew_listing, 0004): sahibi, active, süresi dolmuş ya da kalan <= 7 gün.
export async function renewListing(listingId: string): Promise<string> {
  const { data, error } = await supabase.rpc('renew_listing', { p_listing_id: listingId });
  if (error || !data) throw new ListingError('İlan yenilenemedi. Lütfen tekrar deneyin.');
  return data;
}

// ---------------------------------------------------------------------------
// Okuma
// ---------------------------------------------------------------------------

export const PAGE_SIZE = 12;
const MY_LISTINGS_LIMIT = 200;

type ListColumns =
  | 'id'
  | 'seller_id'
  | 'title'
  | 'price'
  | 'price_negotiable'
  | 'city'
  | 'district'
  | 'status'
  | 'expires_at'
  | 'created_at'
  | 'age_months'
  | 'weight_kg';

type DetailColumns =
  | ListColumns
  | 'category_id'
  | 'animal_class_id'
  | 'breed_id'
  | 'description'
  | 'quantity'
  | 'gender'
  | 'age_months'
  | 'weight_kg'
  | 'contact_phone';

export type ListingListItem = Pick<Listing, ListColumns> & {
  listing_images: Pick<ListingImage, 'path' | 'thumb_path' | 'position'>[];
  categories: { name: string; slug: string } | null;
  animal_classes: { name: string } | null;
  breeds: { name: string } | null;
};

export type ListingDetail = Pick<Listing, DetailColumns> & {
  listing_images: Pick<ListingImage, 'id' | 'path' | 'thumb_path' | 'position'>[];
  categories: { name: string; slug: string } | null;
  animal_classes: { name: string } | null;
  breeds: { name: string } | null;
  profiles: Pick<Profile, 'full_name' | 'avatar_url' | 'account_type' | 'created_at'> | null;
};

export function listingImageUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Listede telefon/açıklama gibi alanlar çekilmez; detay ve düzenleme için fetchListing kullanılır.
export const LIST_SELECT =
  'id, seller_id, title, price, price_negotiable, city, district, status, expires_at, created_at, age_months, weight_kg, listing_images(path, thumb_path, position), categories(name, slug), animal_classes(name), breeds(name)';

// profiles gömmesi açık kısıt adıyla: favorites (0005) listings ile profiles arasında ikinci bir yol açtığı için
// `profiles(...)` belirsiz kalır (PostgREST PGRST201, birden fazla ilişki).
const DETAIL_SELECT =
  'id, seller_id, category_id, animal_class_id, breed_id, title, description, price, price_negotiable, quantity, gender, age_months, weight_kg, city, district, contact_phone, status, expires_at, created_at, listing_images(id, path, thumb_path, position), categories(name, slug), animal_classes(name), breeds(name), profiles!listings_seller_id_fkey(full_name, avatar_url, account_type, created_at)';

// Feed arama ve filtreleri. Boş/null alan = o alanda filtre yok.
export type FeedFilters = {
  categoryId?: number | null;
  query?: string; // yalnızca başlıkta aranır
  city?: string | null;
  minPrice?: number | null; // 0 ya da null = alt sınır yok
  maxPrice?: number | null; // 0 ya da null = üst sınır yok
};

// RLS'e güvenmeden: yalnızca aktif ve süresi dolmamış ilanlar.
export async function fetchListings(
  opts: FeedFilters & { page: number },
): Promise<{ items: ListingListItem[]; hasMore: boolean }> {
  const from = opts.page * PAGE_SIZE;
  let query = supabase
    .from('listings')
    .select(LIST_SELECT)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .limit(1, { referencedTable: 'listing_images' })
    .range(from, from + PAGE_SIZE - 1);
  if (opts.categoryId != null) query = query.eq('category_id', opts.categoryId);
  if (opts.city) query = query.eq('city', opts.city);
  if (opts.minPrice && opts.minPrice > 0) query = query.gte('price', opts.minPrice);
  if (opts.maxPrice && opts.maxPrice > 0) query = query.lte('price', opts.maxPrice);
  // Tek ilike; ham girdi .or() içine konmaz, joker karakterler kaçırılır.
  const pattern = titleSearchPattern(opts.query ?? '');
  if (pattern) query = query.ilike('title', pattern);

  const { data, error } = await query;
  if (error) throw new ListingError('İlanlar yüklenemedi.');
  const items = data ?? [];
  return { items, hasMore: items.length === PAGE_SIZE };
}

// Kullanıcının tüm ilanları (her durum). RLS yalnızca sahibine gösterir; sorgu ayrıca seller_id ile süzer.
export async function fetchMyListings(userId: string): Promise<ListingListItem[]> {
  const { data, error } = await supabase
    .from('listings')
    .select(LIST_SELECT)
    .eq('seller_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .limit(1, { referencedTable: 'listing_images' })
    .limit(MY_LISTINGS_LIMIT);
  if (error) throw new ListingError('İlanlar yüklenemedi.');
  return data ?? [];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// İlan yoksa, görünmüyorsa ya da id geçersizse null. Sahibi kendi ilanını her durumda görür;
// başkası yalnızca aktif ve süresi dolmamış ilanı (RLS'e ek olarak istemcide de süzülür).
export async function fetchListing(id: string, viewerId: string | undefined): Promise<ListingDetail | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabase
    .from('listings')
    .select(DETAIL_SELECT)
    .eq('id', id)
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .maybeSingle();
  if (error) throw new ListingError('İlan yüklenemedi.');
  if (!data) return null;
  if (data.seller_id !== viewerId && !isLive(data)) return null;
  return data;
}

// Düzenleme formunun başlangıç değerleri.
export function valuesFromListing(l: ListingDetail): FormValues {
  const photos: PhotoItem[] = [...l.listing_images]
    .sort((a, b) => a.position - b.position)
    .map((i) => ({
      kind: 'existing',
      id: i.id,
      path: i.path,
      thumbPath: i.thumb_path,
      uri: listingImageUrl(i.thumb_path ?? i.path),
    }));
  return {
    ...emptyValues,
    photos,
    categoryId: l.category_id,
    animalClassId: l.animal_class_id,
    breedId: l.breed_id,
    title: l.title,
    description: l.description ?? '',
    price: String(Math.round(l.price)),
    priceNegotiable: l.price_negotiable,
    quantity: String(l.quantity),
    gender: l.gender,
    ageMonths: l.age_months != null ? String(l.age_months) : '',
    weightKg: l.weight_kg != null ? String(l.weight_kg).replace('.', ',') : '',
    city: l.city,
    district: l.district,
    showPhone: !!l.contact_phone,
    phone: l.contact_phone ?? '',
  };
}
