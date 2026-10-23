// Doğrulama: node scripts/check-messaging-errors.mjs  (Node'un yerleşik TypeScript desteğiyle, ek paket gerekmez)
import assert from 'node:assert/strict';

import { messagingLimitMessage } from '../src/lib/messagingErrors.ts';

const cases = [
  [{ code: 'MR001', hint: 'message:45' }, 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'],
  [{ code: 'MR001', hint: 'conversation:600' }, 'Kısa sürede çok fazla yeni konuşma başlattın. Biraz sonra tekrar dene.'],
  [{ code: 'MR002', hint: 'duplicate:120' }, 'Aynı mesajı çok fazla kişiye gönderiyorsun. Mesajını değiştirip tekrar dene.'],
  [{ code: 'MR002', hint: null }, 'Aynı mesajı çok fazla kişiye gönderiyorsun. Mesajını değiştirip tekrar dene.'],
  [{ code: 'MR003', hint: 'conversation_report:3600' }, 'Bu konuşmayı kısa süre önce şikayet ettin.'],
  [{ code: 'MR003', hint: 'daily_report:7200' }, 'Bugün çok fazla şikayet gönderdin.'],
  // Bilinmeyen kod ya da hint: null (çağıran genel mesajı kullanır), çökme yok.
  [{ code: 'MR999', hint: 'message:1' }, null],
  [{ code: 'MR001', hint: 'baska:1' }, null],
  [{ code: 'MR001', hint: null }, null],
  [{ code: 'MR003', hint: undefined }, null],
  [{ code: '42501' }, null],
  [{ code: '22023', message: 'x' }, null],
  [{}, null],
  [null, null],
  [undefined, null],
];

for (const [input, expected] of cases) {
  assert.equal(messagingLimitMessage(input), expected, JSON.stringify(input));
}
console.log(`messagingErrors: ${cases.length} durum geçti`);
