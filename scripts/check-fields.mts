/**
 * 「どの項目を誰が変えてよいか」の確認用（検証専用）。
 *   npx tsx scripts/check-fields.mts
 *
 * 画面が2つあるので、ここが崩れると片方だけ緩いという事故になる。
 */
import { applyTenantPatch, fieldsFor, currentValue } from '../src/lib/tenant/fields';
import type { TenantConfig } from '../src/lib/tenant/types';

const base = (): TenantConfig => ({
  slug: 'acme',
  companyName: '株式会社ACME',
  displayName: 'ACMEサポート',
  greeting: 'こんにちは',
  isActive: true,
  brandColor: '#0055aa',
  allowedOrigins: ['https://www.acme.co.jp'],
  replySecret: 'secret',
  createdAt: '',
  updatedAt: '',
});

const results: string[] = [];
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  results.push(
    `${ok ? '✓' : '✗'} ${label.padEnd(46)} ${JSON.stringify(actual)}${ok ? '' : ` （期待: ${JSON.stringify(expected)}）`}`
  );
}

// ── 権限の線 ──────────────────────────────────
const clientKeys = fieldsFor('client').map((f) => f.key);
const zestKeys = fieldsFor('zest').map((f) => f.key);

check('先方はAIの振る舞いを触れない', clientKeys.includes('escalationPolicy'), false);
check('先方は口調を触れない', clientKeys.includes('persona'), false);
check('先方は許可サイトを触れない', clientKeys.includes('allowedOrigins'), false);
check('先方は契約プランを触れない', clientKeys.includes('servicePlan'), false);
check('先方は編集可否を自分で変えられない', clientKeys.includes('clientCanEdit'), false);
check('先方は会社名を変えられない', clientKeys.includes('companyName'), false);
check('先方は見た目を変えられる', clientKeys.includes('brandColor'), true);
check('先方は通知の宛先表示名を変えられる', clientKeys.includes('emailFromName'), true);
check('ZESTは全項目を触れる', zestKeys.length >= clientKeys.length, true);

// ── 権限の無い項目は黙って無視せずエラーにする ──
{
  const t = base();
  const r = applyTenantPatch(t, { escalationPolicy: '勝手に変更' }, 'client');
  check('権限外はエラーになる', r.ok, false);
  check('権限外の理由が返る', r.errors.escalationPolicy, 'この項目は変更できません');
  check('権限外のとき本体は変わらない', t.escalationPolicy, undefined);
}

// ── 1つでも駄目なら何も変えない ──
{
  const t = base();
  const r = applyTenantPatch(t, { displayName: '新しい名前', brandColor: 'あか' }, 'client');
  check('1つ不正なら全部保留', r.ok, false);
  check('正しいほうも反映されない', t.displayName, 'ACMEサポート');
}

// ── 検証 ────────────────────────────────────
{
  const t = base();
  check('色の形式が違う', applyTenantPatch(t, { brandColor: '#xyz' }, 'client').ok, false);
  check('URLの形式が違う', applyTenantPatch(t, { siteUrl: 'acme.co.jp' }, 'client').ok, false);
  check('メールの形式が違う', applyTenantPatch(t, { supportEmail: 'abc' }, 'client').ok, false);
  check('選択肢にない値', applyTenantPatch(t, { colorScheme: 'rainbow' }, 'client').ok, false);
  check('保持日数が範囲外', applyTenantPatch(t, { sessionRetentionDays: '0' }, 'zest').ok, false);
  check('不明な項目', applyTenantPatch(t, { nope: 'x' }, 'zest').ok, false);
}

// ── 正常系 ───────────────────────────────────
{
  const t = base();
  const r = applyTenantPatch(
    t,
    { brandColor: '#e04001', displayName: 'ACME', colorScheme: 'dark' },
    'client'
  );
  check('まとめて保存できる', r.ok, true);
  check('変わった項目が返る', r.changed.length, 3);
  check('値が入っている', t.brandColor, '#e04001');
  check('配色が入っている', t.colorScheme, 'dark');
}

// ── 空文字は「未設定に戻す」 ──
{
  const t = base();
  applyTenantPatch(t, { brandColor: '' }, 'client');
  check('空にすると項目ごと消える', 'brandColor' in t, false);
}

// ── 変わっていないものは触らない ──
{
  const t = base();
  const r = applyTenantPatch(t, { displayName: 'ACMEサポート' }, 'client');
  check('同じ値なら変更なし', r.changed.length, 0);
}

// ── 特殊な形の項目 ──
{
  const t = base();
  applyTenantPatch(
    t,
    { allowedOrigins: 'https://a.example.com\n\nhttps://b.example.com\nhttps://a.example.com' },
    'zest'
  );
  check('許可サイトは行で分け重複を除く', t.allowedOrigins, [
    'https://a.example.com',
    'https://b.example.com',
  ]);

  applyTenantPatch(t, { clientCanEdit: 'off' }, 'zest');
  check('編集可否は真偽値になる', t.clientCanEdit, false);
  check('画面表示に戻せる', currentValue(t, 'clientCanEdit'), 'off');

  applyTenantPatch(t, { sessionRetentionDays: '30' }, 'zest');
  check('保持日数は数値になる', t.sessionRetentionDays, 30);
}

// ── アイコンはアプリ内のパスも許す ──
{
  const t = base();
  check(
    'アイコンは内部パスも可',
    applyTenantPatch(t, { avatarUrl: '/tenants/acme/avatar.png' }, 'client').ok,
    true
  );
}

for (const line of results) console.log(line);
const failed = results.filter((r) => r.startsWith('✗')).length;
console.log(`\n失敗: ${failed}件`);
process.exit(failed > 0 ? 1 : 0);
