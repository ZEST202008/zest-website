/**
 * クライアント画面の認証・履歴・編集の確認用（検証専用）。
 *
 *   node scripts/fake-kv.mjs を別ターミナルで起動してから
 *   KV_REST_API_URL=http://localhost:7788 KV_REST_API_TOKEN=dummy \
 *   CLIENT_AUTH_SECRET=test-secret npx tsx scripts/check-client.mts
 *
 * 本番KVには触らない（お客様の会話が入っているため）。
 */
import {
  createLoginToken,
  consumeLoginToken,
  createClientSession,
  verifyClientSession,
} from '../src/lib/client-auth/session';
import {
  addMember,
  findMember,
  removeMember,
  setMemberDisabled,
  listTenantsForEmail,
} from '../src/lib/client-auth/members';
import { canEdit } from '../src/lib/client-auth/guard';
import { recordRevision, getRevisions } from '../src/lib/knowledge/history';
import { editProfile, restoreRevision } from '../src/lib/knowledge/edit';
import { saveTenant, getTenant, clearTenantCache } from '../src/lib/tenant/store';
import type { TenantConfig } from '../src/lib/tenant/types';
import type { Member } from '../src/lib/client-auth/types';

if (!process.env.CLIENT_AUTH_SECRET) {
  console.error('CLIENT_AUTH_SECRET を設定してください。');
  process.exit(1);
}
if (!process.env.KV_REST_API_URL) {
  console.error('KV_REST_API_URL を設定してください（node scripts/fake-kv.mjs）。');
  process.exit(1);
}

const results: string[] = [];
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  results.push(`${ok ? '✓' : '✗'} ${label.padEnd(44)} ${JSON.stringify(actual)}${ok ? '' : ` （期待: ${JSON.stringify(expected)}）`}`);
}

const tenant: TenantConfig = {
  slug: 'acme',
  companyName: '株式会社ACME',
  displayName: 'ACMEサポート',
  greeting: 'こんにちは',
  isActive: true,
  profile: '## ACMEについて\n保証期間は5年です。',
  allowedOrigins: ['https://www.acme.co.jp'],
  replySecret: 'reply-secret',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const member = (role: Member['role'] = 'editor'): Member => ({
  email: 'tanaka@acme.co.jp',
  name: '田中',
  role,
  addedAt: new Date().toISOString(),
});

async function main() {
  await saveTenant(tenant);

  // ── ログインリンク ──────────────────────────────
  const token = await createLoginToken('tanaka@acme.co.jp');
  check('リンクを発行できる', typeof token === 'string' && token.split('.').length === 4, true);
  check('1回目は入れる', await consumeLoginToken(token!), 'tanaka@acme.co.jp');
  check('2回目は入れない（使い捨て）', await consumeLoginToken(token!), null);

  const token2 = await createLoginToken('tanaka@acme.co.jp');
  const [exp, nonce, email] = token2!.split('.');
  check(
    '署名を書き換えたリンク',
    await consumeLoginToken(`${exp}.${nonce}.${email}.AAAA`),
    null
  );
  check('形の違うリンク', await consumeLoginToken('garbage'), null);

  // 期限切れ: 署名は正しいが exp が過去のもの（鍵を知らないと作れないので直接署名する）
  const { createHmac } = await import('node:crypto');
  const past = Math.floor(Date.now() / 1000) - 60;
  const payload = `${past}.${nonce}.${email}`;
  const sig = createHmac('sha256', process.env.CLIENT_AUTH_SECRET!)
    .update(payload)
    .digest('base64url');
  check('期限切れのリンク', await consumeLoginToken(`${payload}.${sig}`), null);

  // ── セッション ────────────────────────────────
  const session = createClientSession('tanaka@acme.co.jp');
  check('セッションから本人が分かる', verifyClientSession(session!), 'tanaka@acme.co.jp');
  check('改ざんしたセッション', verifyClientSession(`${session!.slice(0, -4)}AAAA`), null);
  check('空のセッション', verifyClientSession(undefined), null);
  check(
    '別アドレスに差し替えたセッション',
    verifyClientSession(
      `${session!.split('.')[0]}.${Buffer.from('attacker@evil.com').toString('base64url')}.${session!.split('.')[2]}`
    ),
    null
  );

  // ── 担当者 ──────────────────────────────────
  await addMember({ slug: 'acme', email: 'Tanaka@ACME.co.jp', name: '田中', role: 'editor' });
  check('大文字で登録しても引ける', (await findMember('acme', 'tanaka@acme.co.jp'))?.name, '田中');
  check('入れる会社が引ける', await listTenantsForEmail('tanaka@acme.co.jp'), ['acme']);
  check('別の会社には入れない', await findMember('beta', 'tanaka@acme.co.jp'), null);

  await setMemberDisabled('acme', 'tanaka@acme.co.jp', true);
  check('無効化すると入れない', await findMember('acme', 'tanaka@acme.co.jp'), null);
  check('無効化すると一覧からも消える', await listTenantsForEmail('tanaka@acme.co.jp'), []);
  await setMemberDisabled('acme', 'tanaka@acme.co.jp', false);
  check('戻すと入れる', (await findMember('acme', 'tanaka@acme.co.jp'))?.email, 'tanaka@acme.co.jp');

  await removeMember('acme', 'tanaka@acme.co.jp');
  check('削除すると入れない', await findMember('acme', 'tanaka@acme.co.jp'), null);
  check('削除すると逆引きも消える', await listTenantsForEmail('tanaka@acme.co.jp'), []);

  // ── 編集してよいかの判定 ────────────────────────
  check('editor は編集できる', canEdit(tenant, member('editor')), true);
  check('viewer は編集できない', canEdit(tenant, member('viewer')), false);
  check(
    'clientCanEdit=false なら editor でも不可',
    canEdit({ ...tenant, clientCanEdit: false }, member('editor')),
    false
  );

  // ── 履歴とロールバック ─────────────────────────
  const edited = await editProfile({
    tenant: (await getTenant('acme'))!,
    text: '## ACMEについて\n保証期間は10年です。',
    editor: { kind: 'client', id: 'tanaka@acme.co.jp', name: '田中' },
  });
  check('編集が記録される', edited.label, '会社情報');
  check('変更前が残っている', edited.before.includes('5年'), true);
  check('戻せる記録になっている', edited.restorable, true);

  clearTenantCache();
  check('本文が入れ替わっている', (await getTenant('acme'))!.profile!.includes('10年'), true);

  const restored = await restoreRevision({
    tenant: (await getTenant('acme'))!,
    revisionId: edited.id,
    editor: { kind: 'client', id: 'tanaka@acme.co.jp', name: '田中' },
  });
  check('戻した記録が残る', restored?.restoredFrom, edited.id);
  clearTenantCache();
  check('本文が元に戻っている', (await getTenant('acme'))!.profile!.includes('5年'), true);

  check(
    '存在しない記録には戻せない',
    await restoreRevision({
      tenant: (await getTenant('acme'))!,
      revisionId: 'rev-nope',
      editor: { kind: 'zest', id: 'zest', name: 'ZEST' },
    }),
    null
  );

  // 大きすぎる本文は戻せない記録になる（戻せると嘘をつかない）
  const huge = await recordRevision('acme', {
    editor: { kind: 'zest', id: 'zest', name: 'ZEST' },
    target: 'profile',
    label: '会社情報',
    before: 'あ'.repeat(50_000),
    after: '短い',
  });
  check('大きすぎる変更は戻せない印が付く', huge.restorable, false);
  check('戻せない記録は復元が拒否される', 
    await restoreRevision({
      tenant: (await getTenant('acme'))!,
      revisionId: huge.id,
      editor: { kind: 'zest', id: 'zest', name: 'ZEST' },
    }),
    null
  );

  const revisions = await getRevisions('acme');
  check('履歴が新しい順', revisions[0].id, huge.id);

  for (const line of results) console.log(line);
  const failed = results.filter((r) => r.startsWith('✗')).length;
  console.log(`\n失敗: ${failed}件`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
