import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { buildPayload, type FormValues, type PhotoItem } from '@/lib/listingForm';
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
async function compress(photo: PhotoItem, maxEdge: number, quality: number): Promise<string> {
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

export async function createListing(
  userId: string,
  values: FormValues,
  onProgress?: (message: string) => void,
): Promise<string> {
  const uploaded: string[] = []; // tam kopyalar ve thumb'lar; hata durumunda hepsi silinir
  const files: { path: string; thumbPath: string }[] = [];
  let listingId: string | null = null;

  async function upload(path: string, bytes: ArrayBuffer, failMessage: string) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new ListingError(failMessage);
    uploaded.push(path);
  }

  try {
    // a) küçült (tam kopya + thumb, ikisi de orijinalden)  b) yükle
    const total = values.photos.length;
    for (let i = 0; i < total; i++) {
      onProgress?.(`Fotoğraflar yükleniyor (${i + 1}/${total})`);
      let fullBytes: ArrayBuffer;
      let thumbBytes: ArrayBuffer;
      try {
        fullBytes = await readBytes(await compress(values.photos[i], FULL_EDGE, FULL_QUALITY));
        thumbBytes = await readBytes(await compress(values.photos[i], THUMB_EDGE, THUMB_QUALITY));
      } catch {
        throw new ListingError('Fotoğraf işlenemedi. Farklı bir fotoğraf deneyin.');
      }
      const id = uuidv4();
      const path = `${userId}/${id}.jpg`;
      const thumbPath = `${userId}/thumbs/${uuidv4()}.jpg`;
      const failMessage = 'Fotoğraflar yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.';
      await upload(path, fullBytes, failMessage);
      await upload(thumbPath, thumbBytes, failMessage);
      files.push({ path, thumbPath });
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
    if (files.length > 0) {
      const { error: imgError } = await supabase.from('listing_images').insert(
        files.map((f, position) => ({
          listing_id: data.id,
          path: f.path,
          thumb_path: f.thumbPath,
          position,
        })),
      );
      if (imgError) throw new ListingError('Fotoğraflar ilana eklenemedi. Lütfen tekrar deneyin.');
    }

    return data.id;
  } catch (e) {
    // e) yetim kayıt bırakma
    if (uploaded.length > 0) {
      await supabase.storage.from(BUCKET).remove(uploaded).catch(() => {});
    }
    if (listingId) {
      await supabase.from('listings').delete().eq('id', listingId);
    }
    if (e instanceof ListingError) throw e;
    throw new ListingError('İlan yayınlanamadı. Lütfen tekrar deneyin.');
  }
}

// ---------------------------------------------------------------------------
// Okuma
// ---------------------------------------------------------------------------

export const PAGE_SIZE = 12;

export type ListingListItem = Listing & {
  listing_images: Pick<ListingImage, 'path' | 'thumb_path' | 'position'>[];
  categories: { name: string; slug: string } | null;
  animal_classes: { name: string } | null;
  breeds: { name: string } | null;
};

export type ListingDetail = ListingListItem & {
  profiles: Pick<Profile, 'full_name' | 'avatar_url' | 'account_type' | 'created_at'> | null;
};

export function listingImageUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// RLS'e güvenmeden: yalnızca aktif ve süresi dolmamış ilanlar.
export async function fetchListings(opts: {
  categoryId?: number | null;
  page: number;
}): Promise<{ items: ListingListItem[]; hasMore: boolean }> {
  const from = opts.page * PAGE_SIZE;
  let query = supabase
    .from('listings')
    .select('*, listing_images(path, thumb_path, position), categories(name, slug), animal_classes(name), breeds(name)')
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .limit(1, { referencedTable: 'listing_images' })
    .range(from, from + PAGE_SIZE - 1);
  if (opts.categoryId != null) query = query.eq('category_id', opts.categoryId);

  const { data, error } = await query;
  if (error) throw new ListingError('İlanlar yüklenemedi.');
  const items = data ?? [];
  return { items, hasMore: items.length === PAGE_SIZE };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// İlan yoksa, görünmüyorsa ya da id geçersizse null.
export async function fetchListing(id: string): Promise<ListingDetail | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabase
    .from('listings')
    .select(
      '*, listing_images(path, thumb_path, position), categories(name, slug), animal_classes(name), breeds(name), profiles(full_name, avatar_url, account_type, created_at)',
    )
    .eq('id', id)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .maybeSingle();
  if (error) throw new ListingError('İlan yüklenemedi.');
  return data;
}
