import { escapeLike } from '@/lib/escapeLike';
import { LIST_SELECT, ListingError, PAGE_SIZE, type ListingListItem } from '@/lib/listings';
import { supabase } from '@/lib/supabase';

export const NEARBY_LIMIT = 5;

// "Sana en yakın ilanlar": (1) aynı il ve ilçe, (2) eksik kalırsa aynı ilin diğer ilanları. En yeni önce, en çok
// NEARBY_LIMIT. Yalnızca aktif ve süresi dolmamış ilanlar; kendi ilanların hariç. Engellenen satıcıların ilanları
// mevcut RLS (listings_hide_blocked_sellers) ile zaten dönmez. LIST_SELECT'e alan eklenmez.
export async function fetchNearbyListings(opts: {
  city: string;
  district: string;
  excludeSellerId: string;
}): Promise<ListingListItem[]> {
  const now = new Date().toISOString();
  const base = () =>
    supabase
      .from('listings')
      .select(LIST_SELECT)
      .eq('status', 'active')
      .gt('expires_at', now)
      .eq('city', opts.city)
      .neq('seller_id', opts.excludeSellerId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .order('position', { referencedTable: 'listing_images', ascending: true })
      .limit(1, { referencedTable: 'listing_images' });

  // İlçe karşılaştırması büyük/küçük harfe duyarsız; kullanıcı girdisi değil kayıtlı değer olsa da joker karakterler kaçırılır.
  const sameDistrict = await base().ilike('district', escapeLike(opts.district)).limit(NEARBY_LIMIT);
  if (sameDistrict.error) throw new ListingError('Yakın ilanlar yüklenemedi.');
  const first = sameDistrict.data ?? [];
  if (first.length >= NEARBY_LIMIT) return first;

  let rest = base();
  if (first.length > 0) rest = rest.not('id', 'in', `(${first.map((i) => i.id).join(',')})`);
  const sameCity = await rest.limit(NEARBY_LIMIT - first.length);
  if (sameCity.error) throw new ListingError('Yakın ilanlar yüklenemedi.');
  return [...first, ...(sameCity.data ?? [])];
}

// "Tümünü gör" ekranı için sayfalı sürüm. PostgREST ifadeyle sıralayamadığı için iki aşama: önce aynı il + ilçe
// ('district'), bitince aynı ilin diğer ilçeleri ('city'). Her aşamada en yeni önce. Aşama geçişini ve tekrar eden
// ilanların ayıklanmasını çağıran (useNearbyFeed) yönetir.
export type NearbyPhase = 'district' | 'city';

export async function fetchNearbyPage(opts: {
  city: string;
  district: string;
  excludeSellerId: string;
  phase: NearbyPhase;
  page: number;
}): Promise<{ items: ListingListItem[]; hasMore: boolean }> {
  const from = opts.page * PAGE_SIZE;
  const pattern = escapeLike(opts.district);
  let query = supabase
    .from('listings')
    .select(LIST_SELECT)
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .eq('city', opts.city)
    .neq('seller_id', opts.excludeSellerId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .order('position', { referencedTable: 'listing_images', ascending: true })
    .limit(1, { referencedTable: 'listing_images' })
    .range(from, from + PAGE_SIZE - 1);
  query = opts.phase === 'district' ? query.ilike('district', pattern) : query.not('district', 'ilike', pattern);
  const { data, error } = await query;
  if (error) throw new ListingError('Yakın ilanlar yüklenemedi.');
  const items = data ?? [];
  return { items, hasMore: items.length === PAGE_SIZE };
}
