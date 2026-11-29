/**
 * 返信リンクの署名・期限の確認用（検証専用）。
 *   npx tsx scripts/check-signing.mts
 */
import { signReplyToken, verifyReplyToken } from '../src/lib/tenant/signing';
import { createHmac } from 'node:crypto';

const secret = 'test-secret';
const other = 'other-secret';

const cases: [string, string][] = [];
const check = (label: string, actual: string, expected: string) => {
  cases.push([`${actual === expected ? '✓' : '✗'} ${label}`, `${actual}（期待: ${expected}）`]);
};

const valid = signReplyToken(secret, 'acme', 'S1');
check('正しいトークン', verifyReplyToken(secret, 'acme', 'S1', valid), 'ok');
check('別セッションに流用', verifyReplyToken(secret, 'acme', 'S2', valid), 'invalid');
check('別テナントに流用', verifyReplyToken(secret, 'beta', 'S1', valid), 'invalid');
check('別の鍵で検証', verifyReplyToken(other, 'acme', 'S1', valid), 'invalid');

// 期限切れ（1日前に失効するトークン）
const expired = signReplyToken(secret, 'acme', 'S1', -1);
check('期限切れ', verifyReplyToken(secret, 'acme', 'S1', expired), 'expired');

// 期限だけ書き換えた改ざん
const [, sig] = expired.split('.');
const tampered = `${Math.floor(Date.now() / 1000) + 86400}.${sig}`;
check('期限を書き換えた改ざん', verifyReplyToken(secret, 'acme', 'S1', tampered), 'invalid');

// 旧形式（期限なし）も移行期は通る
const legacy = createHmac('sha256', secret).update('acme:S1').digest('base64url');
check('旧形式（期限なし）', verifyReplyToken(secret, 'acme', 'S1', legacy), 'ok');
check('空のトークン', verifyReplyToken(secret, 'acme', 'S1', ''), 'invalid');

for (const [label, detail] of cases) console.log(`${label.padEnd(30)} ${detail}`);
console.log(`\n失敗: ${cases.filter(([l]) => l.startsWith('✗')).length}件`);
