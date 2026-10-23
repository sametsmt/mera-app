// 0012 hata kodları (SQLSTATE olarak error.code, ek bilgi error.hint). Bu dosya yalnızca bunları Türkçeye çevirir;
// 42501 / 22023 eşlemesi messaging.ts'te kalır ve önce buraya bakar. Bağımlılığı yok (Node ile doğrulanabilir).
export type RpcErrorLike = { code?: string | null; hint?: string | null; message?: string | null };

type Rule = { code: string; hintPrefix?: string; message: string };

const RULES: Rule[] = [
  { code: 'MR001', hintPrefix: 'message:', message: 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.' },
  {
    code: 'MR001',
    hintPrefix: 'conversation:',
    message: 'Kısa sürede çok fazla yeni konuşma başlattın. Biraz sonra tekrar dene.',
  },
  { code: 'MR002', message: 'Aynı mesajı çok fazla kişiye gönderiyorsun. Mesajını değiştirip tekrar dene.' },
  { code: 'MR003', hintPrefix: 'conversation_report:', message: 'Bu konuşmayı kısa süre önce şikayet ettin.' },
  { code: 'MR003', hintPrefix: 'daily_report:', message: 'Bugün çok fazla şikayet gönderdin.' },
];

// Bilinen MR koduyla eşleşirse Türkçe mesaj, aksi halde null (çağıran genel mesajını kullanır). Hata fırlatmaz.
export function messagingLimitMessage(error: RpcErrorLike | null | undefined): string | null {
  const code = error?.code;
  if (!code) return null;
  const hint = typeof error?.hint === 'string' ? error.hint : '';
  for (const r of RULES) {
    if (r.code !== code) continue;
    if (r.hintPrefix && !hint.startsWith(r.hintPrefix)) continue;
    return r.message;
  }
  return null;
}
