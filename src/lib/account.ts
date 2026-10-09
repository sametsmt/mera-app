import { signOutAll } from '@/lib/socialAuth';
import { supabase } from '@/lib/supabase';

const BUCKET = 'listing-images';
const AVATAR_BUCKET = 'avatars';
const LIST_PAGE = 100;
const REMOVE_CHUNK = 100;

export class AccountError extends Error {}

export type DeleteStep = 'hide' | 'files' | 'account';

export const DELETE_STEP_LABELS: Record<DeleteStep, string> = {
  hide: 'İlanlar gizleniyor…',
  files: 'Fotoğraflar siliniyor…',
  account: 'Hesap siliniyor…',
};

// İ/ı ve I/i aynı sayılır: "sil", "SİL" ve "SIL" kabul edilir.
function fold(text: string): string {
  return text.trim().replace(/[iıİI]/g, 'I').toUpperCase();
}

export function isDeleteConfirmed(input: string): boolean {
  return fold(input) === fold('SİL');
}

// Klasördeki dosyaların yolları (alt klasörler hariç), sayfalayarak.
async function listFiles(folder: string, bucket: string = BUCKET): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += LIST_PAGE) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(folder, { limit: LIST_PAGE, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error('storage list');
    if (!data || data.length === 0) break;
    // Klasör kayıtlarının id'si null'dır; yalnızca dosyalar toplanır.
    for (const item of data) if (item.id) paths.push(`${folder}/${item.name}`);
    if (data.length < LIST_PAGE) break;
  }
  return paths;
}

// Sıra: (a) active/sold ilanları gizle (b) storage dosyaları (ilan fotoğrafları + profil fotoğrafları) (c) hesabı sil
// (profile_private numara satırı cascade ile gider) (d) oturumu kapat.
// (a) ya da (b) hata verirse durulur, hesap silinmez ve yeniden denenebilir. (b)'den sonra (c) düşerse dosyalar
// silinmiş ama hesap duruyor olabilir (ilanlar zaten gizlidir); yeniden denemek güvenlidir.
export async function deleteMyAccount(userId: string, onStep?: (step: DeleteStep) => void): Promise<void> {
  // a) Dosyalar silinip hesap silinemezse başkaları kırık görselli ilan görmesin. pending/rejected'a dokunulmaz.
  onStep?.('hide');
  const { error: hideError } = await supabase
    .from('listings')
    .update({ status: 'removed' })
    .eq('seller_id', userId)
    .in('status', ['active', 'sold']);
  if (hideError) {
    throw new AccountError('İlanlarınız gizlenemedi. Hesabınız silinmedi, lütfen tekrar deneyin.');
  }

  // b) Tüm dosyalar önce toplanır, sonra silinir (silerken listelemek sayfa kaydırıp dosya atlatırdı).
  onStep?.('files');
  let paths: string[];
  try {
    paths = [...(await listFiles(userId)), ...(await listFiles(`${userId}/thumbs`))];
  } catch {
    throw new AccountError('Dosyalarınız listelenemedi. Hesabınız silinmedi, lütfen tekrar deneyin.');
  }
  for (let i = 0; i < paths.length; i += REMOVE_CHUNK) {
    const chunk = paths.slice(i, i + REMOVE_CHUNK);
    const { data, error } = await supabase.storage.from(BUCKET).remove(chunk);
    if (error) {
      throw new AccountError('Dosyalarınız silinemedi. Hesabınız silinmedi, lütfen tekrar deneyin.');
    }
    // RLS yüzünden bazı dosyalar sessizce silinmemiş olabilir; hata sayılmaz, yalnızca loglanır.
    if ((data?.length ?? 0) < chunk.length) {
      console.warn(`Storage: ${chunk.length} dosyadan ${data?.length ?? 0} tanesi silindi.`);
    }
  }

  // b2) Profil fotoğrafları (avatars/{uid}/...): public bucket'ta kalmasın.
  let avatarPaths: string[];
  try {
    avatarPaths = await listFiles(userId, AVATAR_BUCKET);
  } catch {
    throw new AccountError('Dosyalarınız listelenemedi. Hesabınız silinmedi, lütfen tekrar deneyin.');
  }
  for (let i = 0; i < avatarPaths.length; i += REMOVE_CHUNK) {
    const { error } = await supabase.storage.from(AVATAR_BUCKET).remove(avatarPaths.slice(i, i + REMOVE_CHUNK));
    if (error) {
      throw new AccountError('Dosyalarınız silinemedi. Hesabınız silinmedi, lütfen tekrar deneyin.');
    }
  }

  // c) Hesabı sil (cascade: profil, ilanlar, fotoğraf satırları, favoriler, engeller). Şikayetler kalır.
  onStep?.('account');
  const { error: rpcError } = await supabase.rpc('delete_my_account');
  if (rpcError) {
    throw new AccountError(
      'Hesabınız silinemedi. Fotoğraflarınız silinmiş olabilir; lütfen tekrar deneyin.',
    );
  }

  // d) Kullanıcı sunucuda silindi: Google oturumu ve yerel oturum kapatılır (sunucu çağrısı hata verebilir).
  try {
    await signOutAll();
  } catch {
    // Yerel oturum aşağıda kapatılır.
  }
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}
