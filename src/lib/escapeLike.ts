// ilike/like desenindeki özel karakterleri (\, %, _) kaçırır; kullanıcı girdisi joker olarak yorumlanmaz.
// Kaçış karakteri PostgreSQL'de varsayılan olarak ters bölüdür. Önce \ kaçırılır, yoksa eklenen \ tekrar kaçırılırdı.
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export const MAX_SEARCH_LENGTH = 100;

// Başlık araması için ilike deseni; aranacak metin yoksa null.
// PostgREST like/ilike değerindeki * karakterini % gibi okuyabildiği için (kaçırılamaz) * kaldırılır.
export function titleSearchPattern(input: string): string | null {
  const text = input.replace(/\*/g, '').trim().slice(0, MAX_SEARCH_LENGTH);
  return text ? `%${escapeLike(text)}%` : null;
}
