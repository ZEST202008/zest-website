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

// 期限の入っていない旧形式は、署名が正しくても通さない
const legacy = createHmac('sha256', secret).update('acme:S1').digest('base64url');
check('旧形式（期限なし）', verifyReplyToken(secret, 'acme', 'S1', legacy), 'invalid');
check('空のトークン', verifyReplyToken(secret, 'acme', 'S1', ''), 'invalid');

// 自社でも、共有トークンそのものでは返信できない（以前は移行のため通していた）。
// 設定はモジュールの読み込み時に環境変数から決まるので、先に入れてから読み込む
process.env.STAFF_REPLY_TOKEN = 'shared-token';
process.env.DEFAULT_TENANT_SLUG = 'zest';
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
const { authorizeStaff } = await import('../src/lib/tenant/staff-auth');
const { NextRequest } = await import('next/server');
const ask = async (sessionId: string, token: string) => {
  const r = await authorizeStaff(new NextRequest('https://example.com/?tenant=zest'), sessionId, token);
  return r.ok ? 'ok' : (r.reason ?? '');
};
const own = signReplyToken('shared-token', 'zest', 'S1');
check('自社：共有トークンをそのまま使う', await ask('S1', 'shared-token'), 'invalid_token');
check('自社：正しい返信リンク', await ask('S1', own), 'ok');
check('自社：別の会話に流用', await ask('S2', own), 'invalid_token');
check('自社：期限切れ', await ask('S1', signReplyToken('shared-token', 'zest', 'S1', -1)), 'expired');

for (const [label, detail] of cases) console.log(`${label.padEnd(30)} ${detail}`);
const failed = cases.filter(([l]) => l.startsWith('✗')).length;
console.log(`\n失敗: ${failed}件`);
process.exit(failed === 0 ? 0 : 1);
