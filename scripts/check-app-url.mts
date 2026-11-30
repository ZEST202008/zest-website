/**
 * 会社サイトとプロダクトのホストを分けたときの確認（検証専用）。
 *   npx tsx scripts/check-app-url.mts
 *
 * 環境変数を立ててから読み込む必要があるので、import は動的に行う。
 */

process.env.NEXT_PUBLIC_SITE_URL = 'https://www.example.com';
process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.com';

const { APP_URL, SITE_URL, builtinOrigins } = await import('../src/lib/app-url');
const { isOriginAllowed } = await import('../src/lib/tenant/resolve');
const { buildStaffReplyUrl } = await import('../src/lib/tenant/reply-url');

let failed = 0;
function check(label: string, ok: boolean, detail = '') {
  if (!ok) failed += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? `  ${detail}` : ''}`);
}

const tenant = {
  slug: 'acme',
  companyName: '株式会社ACME',
  displayName: 'ACME',
  greeting: 'こんにちは',
  isActive: true,
  allowedOrigins: ['https://www.acme.co.jp'],
  replySecret: 'secret',
  createdAt: '',
  updatedAt: '',
} as Parameters<typeof isOriginAllowed>[0];

console.log('\n── ホストの割り当て');
check('APP_URL はプロダクト側', APP_URL === 'https://app.example.com', APP_URL);
check('SITE_URL は会社サイト', SITE_URL === 'https://www.example.com', SITE_URL);
check('常に許可するオリジンは2つ', builtinOrigins().length === 2, builtinOrigins().join(' '));

console.log('\n── 埋め込みの許可判定');
check('プロダクト本体は許可（iframeの出どころ）', isOriginAllowed(tenant, 'https://app.example.com'));
check('会社サイトは許可', isOriginAllowed(tenant, 'https://www.example.com'));
check('導入先の許可サイトは許可', isOriginAllowed(tenant, 'https://www.acme.co.jp'));
check('無関係なサイトは拒否', !isOriginAllowed(tenant, 'https://evil.example.org'));
check('Originが無いときは許可（同一オリジン）', isOriginAllowed(tenant, null));

console.log('\n── リンクの土台');
const replyUrl = buildStaffReplyUrl(tenant, 'session-1') ?? '';
check('担当者返信はプロダクト側', replyUrl.startsWith('https://app.example.com/staff/reply/'), replyUrl.slice(0, 48));

console.log(`\n失敗: ${failed}件`);
if (failed > 0) process.exit(1);
