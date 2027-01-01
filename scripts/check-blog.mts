/**
 * ブログの変換と予約公開の確認用（検証専用）。
 *   npx tsx scripts/check-blog.mts
 */
import { hasArrived, isLivePage } from '../src/lib/blog/schedule';
import { renderArticle } from '../src/lib/blog/render';
import { createBlogConverter } from '../src/lib/blog/notion-markdown';
import { blogImageUrl } from '../src/lib/blog/image-url';
import { findAuthor } from '../src/lib/blog/authors';
import { resolveCta } from '../src/lib/blog/cta';
import { blogPostingJsonLd } from '../src/lib/seo/structured-data';

let failed = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${label}${ok ? '' : `\n    実際: ${JSON.stringify(actual)}\n    期待: ${JSON.stringify(expected)}`}`);
}

// ── 予約公開 ──
const at = (s: string) => new Date(s);
check('前日の23:59(JST)にはまだ出ない', hasArrived('2027-01-20', at('2027-01-19T23:59:00+09:00')), false);
check('当日の0:00(JST)に出る', hasArrived('2027-01-20', at('2027-01-20T00:00:00+09:00')), true);
check('時刻つきは、その時刻まで出ない', hasArrived('2027-01-20T10:00:00.000+09:00', at('2027-01-20T09:59:00+09:00')), false);
check('時刻つきは、その時刻に出る', hasArrived('2027-01-20T10:00:00.000+09:00', at('2027-01-20T10:00:00+09:00')), true);
check('日付なしは従来どおり公開', hasArrived(''), true);
const page = (status: string, start: string) => ({ properties: { Status: { select: { name: status } }, Date: { date: { start } } } });
check('Draftは日付が過ぎていても出ない', isLivePage(page('Draft', '2020-01-01')), false);
check('ゴミ箱の記事は出ない', isLivePage({ ...page('Published', '2020-01-01'), in_trash: true }), false);

// ── 本文の変換 ──
const plain = { bold: false, italic: false, strikethrough: false, underline: false, code: false, color: 'default' };
const t = (plain_text: string, a = {}) => ({ type: 'text', plain_text, href: null, annotations: { ...plain, ...a } });
const block = (type: string, rich_text: unknown[], extra = {}) => ({ id: 'b', type, has_children: false, last_edited_time: '2027-01-01T00:00:00.000Z', [type]: { rich_text, ...extra } });
const converter = createBlogConverter({} as never);
async function toHtml(blocks: unknown[]) {
  const md = converter.toMarkdownString(await converter.blocksToMarkdown(blocks as never)).parent ?? '';
  return renderArticle(md);
}

check('記号と文字が隣り合う日本語の太字', (await toHtml([block('paragraph', [t('これは'), t('「型化」の問題です。', { bold: true }), t('つまり')])])).html.trim(),
  '<p>これは<strong>「型化」の問題です。</strong>つまり</p>');
check('本文に書いたタグは文字として出る', (await toHtml([block('paragraph', [t('<script>alert(1)</script> と 2*3*4')])])).html.trim(),
  '<p>&lt;script&gt;alert(1)&lt;/script&gt; と 2*3*4</p>');
check('インラインコードは二重にエスケープしない', (await toHtml([block('paragraph', [t('a < b && `c`', { code: true })])])).html.trim(),
  '<p><code>a &lt; b &amp;&amp; `c`</code></p>');
check('分割されたコードが途中で改行されない', (await toHtml([block('code', [t('const a'), t(' = 1;')], { language: 'plain text' })])).html.trim(),
  '<pre><code class="hljs">const a = 1;</code></pre>');
const fenced = (await toHtml([block('code', [t('```js\nx\n```\n<b>')], { language: 'markdown' })])).html;
check('コード内の ``` と <b> で崩れない', [fenced.match(/<pre>/g)?.length, fenced.includes('<b>')], [1, false]);
check('コードに色が付く', (await toHtml([block('code', [t('const a = 1;')], { language: 'typescript' })])).html.includes('hljs-keyword'), true);
const h = await toHtml([block('heading_1', [t('はじめに')]), block('heading_2', [t('A & B')]), block('heading_1', [t('まとめ', { bold: true })])]);
check('見出し1から書いてもh2から始まる', h.html.match(/<h\d/g), ['<h2', '<h3', '<h2']);
check('目次は装飾を落とした文字になる', h.toc, [
  { id: 'section-1', text: 'はじめに', depth: 2 },
  { id: 'section-2', text: 'A & B', depth: 3 },
  { id: 'section-3', text: 'まとめ', depth: 2 },
]);

// ── 画像 ──
const uuid = '35567aa4-07d6-8070-b018-d69a2f18142d';
check('貼り付け画像は自社URLを経由する', blogImageUrl('block', { type: 'file', file: { url: 'https://s3/x?X-Amz-Expires=3600' } }, uuid, '2027-01-01T00:00:00.000Z'),
  '/blog-image/block/35567aa407d68070b018d69a2f18142d/1798761600000');
const zoom = (await toHtml([{ id: uuid, type: 'image', has_children: false, last_edited_time: '2027-01-01T00:00:00.000Z', image: { type: 'file', file: { url: 'https://s3/x' }, caption: [t('図 "A" <b>')] } }])).html;
check('画像は拡大できるリンクになり、説明文のタグは文字として出る',
  [/<a class="blog-zoom" href="\/blog-image\/block\/[^"]+"><img /.test(zoom), zoom.includes('alt="図 &quot;A&quot; &lt;b&gt;"'), zoom.includes('<b>')], [true, true, false]);
check('外部URLの画像はそのまま', blogImageUrl('cover', { type: 'external', external: { url: 'https://images.unsplash.com/a' } }, uuid, ''), 'https://images.unsplash.com/a');

// ── 著者 ──
check('登録のない著者は会社名義', findAuthor('誰か'), null);
const ld = blogPostingJsonLd({ title: 'x', excerpt: '', slug: 'x', date: '', coverUrl: '/blog-image/a', author: findAuthor('丹澤俊平') }) as any;
check('構造化データの著者と画像URL', [ld.author['@type'], ld.author.name, ld.image.startsWith('https://')], ['Person', '丹澤 俊平', true]);

// ── 記事の最後の案内 ──
check('Notionで選んだ案内が優先される', resolveCta('AIチャット', '技術')?.href, '/services/ai-chat-assistant');
check('空欄ならカテゴリごとの既定', [resolveCta('', '技術')?.id, resolveCta('', '営業')?.id], ['contact', 'is_diagnosis']);
check('登録のない値でも既定の案内が出る', resolveCta('constructor', '技術')?.id, 'contact');
check('お知らせは選んだときだけ出る', [resolveCta('', 'お知らせ'), resolveCta('SheetViz', 'お知らせ')?.id], [null, 'sheetviz']);

console.log(failed === 0 ? '\nすべて通りました' : `\n${failed}件失敗`);
process.exit(failed === 0 ? 0 : 1);
