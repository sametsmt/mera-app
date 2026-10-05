import { isLive } from '@/lib/listingStatus';
import { LIST_SELECT, type ListingListItem } from '@/lib/listings';
import { supabase } from '@/lib/supabase';

// Favorilerim ekranında gösterilen en fazla favori (sayfalama yok). Daha eski favoriler listelenmez ama silinmez.
export const FAVORITES_LIMIT = 100;
// Kalp durumu için oturum açılınca çekilen en fazla favori ilan kimliği. Bundan fazla favorisi olan
// kullanıcıda en eski favorilerin kalbi yanlışlıkla boş görünür.
export const FAVORITE_IDS_LIMIT = 1000;

export class FavoriteError extends Error {}

// Postgres unique ihlali: favori zaten var (başka cihazdan eklenmiş olabilir); hata sayılmaz.
const UNIQUE_VIOLATION = '23505';

export async function fetchFavoriteIds(): Promise<string[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('listing_id')
    .order('created_at', { ascending: false })
    .limit(FAVORITE_IDS_LIMIT);
  if (error) throw new FavoriteError('Favoriler yüklenemedi.');
  return (data ?? []).map((r) => r.listing_id);
}

export async function addFavorite(userId: string, listingId: string): Promise<void> {
  const { error } = await supabase.from('favorites').insert({ user_id: userId, listing_id: listingId });
  if (error && error.code !== UNIQUE_VIOLATION) throw new FavoriteError('Favori eklenemedi.');
}

export async function removeFavorite(userId: string, listingId: string): Promise<void> {
  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('listing_id', listingId);
  if (error) throw new FavoriteError('Favori kaldırılamadı.');
}

// !inner: ilanı görünmeyen (kaldırılmış, satılmış, süresi dolmuş...) favoriler RLS yüzünden sonuçtan düşer.
// Limit, bu süzmeden sonra uygulanır: görünmeyen favoriler 100'lük kotayı yemez.
const FAVORITES_SELECT = `created_at, listings!inner(${LIST_SELECT})` as const;

// En yeni favori üstte. Satır silinmez; ilan tekrar yayına girerse listeye geri döner.
export async function fetchFavorites(userId: string): Promise<ListingListItem[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select(FAVORITES_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listings.listing_images', ascending: true })
    .limit(1, { referencedTable: 'listings.listing_images' })
    .limit(FAVORITES_LIMIT);
  if (error) throw new FavoriteError('Favoriler yüklenemedi.');
  // RLS'e ek olarak istemcide de süzülür (listings!inner ile aynı kural: aktif ve süresi dolmamış).
  return (data ?? []).flatMap((row) => (row.listings && isLive(row.listings) ? [row.listings] : []));
}
