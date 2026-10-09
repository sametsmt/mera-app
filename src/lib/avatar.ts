import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '@/lib/supabase';

const BUCKET = 'avatars';
const SIZE = 512;
const QUALITY = 0.8;

export class AvatarError extends Error {}

export type PickedAvatar = { uri: string; width: number; height: number };

// Public URL bizim bucket'a aitse dosya yolunu ({user_id}/dosya.jpg) döndürür; dış URL'ler (Google/Apple
// fotoğrafı) için null: onları silmeyiz.
export function avatarPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const base = supabase.storage.from(BUCKET).getPublicUrl('x').data.publicUrl.slice(0, -1);
  if (!url.startsWith(base)) return null;
  const path = url.slice(base.length).split('?')[0];
  return path || null;
}

// Ortadan kare kırpar, 512×512 JPEG yapar (küçük görsel büyütülmez).
async function compress(photo: PickedAvatar): Promise<string> {
  const side = Math.min(photo.width, photo.height);
  const ctx = ImageManipulator.manipulate(photo.uri).crop({
    originX: Math.floor((photo.width - side) / 2),
    originY: Math.floor((photo.height - side) / 2),
    width: side,
    height: side,
  });
  if (side > SIZE) ctx.resize({ width: SIZE });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  return result.uri;
}

async function readBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error('empty file');
  return buffer;
}

async function removeQuietly(path: string | null): Promise<void> {
  if (!path) return;
  await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
}

// Sıra: yükle → profili güncelle → eski dosyayı sil. Güncelleme düşerse yeni dosya silinir (yetim kalmaz).
// Eski dosya silinemezse sessizce yetim kalır (kullanıcıya hata gösterilmez). Dosya adı her seferinde yeni:
// URL değişir, Image önbelleği kendiliğinden tazelenir.
export async function changeAvatar(
  userId: string,
  photo: PickedAvatar,
  previousUrl: string | null,
  saveUrl: (url: string) => Promise<boolean>,
): Promise<void> {
  let bytes: ArrayBuffer;
  try {
    bytes = await readBytes(await compress(photo));
  } catch {
    throw new AvatarError('Fotoğraf işlenemedi. Farklı bir fotoğraf dene.');
  }
  // Zaman damgası + rastgele ek: aynı milisaniyede ikinci yükleme çakışmasın.
  const path = `${userId}/avatar-${Date.now()}-${Math.random().toString(16).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new AvatarError('Fotoğraf yüklenemedi. Bağlantını kontrol edip tekrar dene.');

  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const saved = await saveUrl(url);
  if (!saved) {
    await removeQuietly(path);
    throw new AvatarError('Fotoğraf yüklenemedi. Bağlantını kontrol edip tekrar dene.');
  }
  await removeQuietly(avatarPathFromUrl(previousUrl));
}

// Önce profilden kaldırılır, sonra (bizim bucket'taysa) dosya silinir.
export async function removeAvatar(
  currentUrl: string | null,
  clearUrl: () => Promise<boolean>,
): Promise<void> {
  const cleared = await clearUrl();
  if (!cleared) throw new AvatarError('Fotoğraf kaldırılamadı. Tekrar dene.');
  await removeQuietly(avatarPathFromUrl(currentUrl));
}
