/**
 * Notionのデータベースを読んで知識にする。
 *
 * プロパティ名（Status / Title / Excerpt / Date / Category）はZESTのブログ用
 * スキーマに合わせたままなので、他社のNotionをそのまま繋ぐことはできない。
 * 他社向けには site / gdoc の取り込みを使う。
 *
 * 【本文まで読む】
 * 以前はタイトル・日付・カテゴリ・概要だけを並べていた。これだと
 * 「その記事がある」ことしかAIが知らず、中身を聞かれても答えられなかったので、
 * 記事本文も読んで続けて入れる。1記事ぶんと全体の両方に上限を置き、
 * 記事が増えてもプロンプトが膨らみ続けないようにしている。
 */

import { notion, n2m } from '../notion';
import { isLivePage } from '../blog/schedule';

/**
 * AIチャットに読ませないカテゴリ。
 * 技術記事は開発の裏側の話で、サービスの案内ではない。毎週増えるので、
 * 混ぜると文字数の枠を使い切り、本来の案内が押し出される。
 */
const EXCLUDED_CATEGORIES = ['技術'];

/** 本文まで読みに行く記事数の上限（1記事につきAPIを複数回叩くため） */
const MAX_ARTICLES = 20;
/** 1記事の本文に残す文字数 */
const MAX_CHARS_PER_ARTICLE = 4000;
/** この取り込み元ぜんたいの文字数 */
const MAX_TOTAL_CHARS = 30000;

/** Notionの本文をMarkdownで取り出し、読み上げに不要な記法を落とす */
async function fetchArticleBody(pageId: string): Promise<string> {
  const mdBlocks = await n2m.pageToMarkdown(pageId);
  const md = n2m.toMarkdownString(mdBlocks).parent ?? '';

  return md
    // 画像は読めないので落とす（代替テキストだけ残す）
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // リンクはテキストだけ残す
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function fetchNotionBlogKnowledge(databaseId: string): Promise<string> {
  const res = await notion.databases.query({
    database_id: databaseId,
    filter: { property: 'Status', select: { equals: 'Published' } },
    sorts: [{ property: 'Date', direction: 'descending' }],
  });

  const chunks: string[] = [];
  let total = 0;
  let omitted = 0;

  for (const page of res.results) {
    // Notionのレスポンス型は実行時にしか定まらないため any で取り出す
    const p = page as any;
    // 予約公開の記事を、公開日より先にAIが話してしまわないようにする
    if (!isLivePage(p)) continue;
    const title = p.properties?.Title?.title?.[0]?.plain_text ?? '';
    if (!title) continue;

    const excerpt = p.properties?.Excerpt?.rich_text?.[0]?.plain_text ?? '';
    const date = p.properties?.Date?.date?.start ?? '';
    const category = p.properties?.Category?.select?.name ?? '';
    if (EXCLUDED_CATEGORIES.includes(category)) continue;

    const lines = [`【${date}】${title}（カテゴリ: ${category}）`];
    if (excerpt) lines.push(excerpt);

    if (chunks.length < MAX_ARTICLES && total < MAX_TOTAL_CHARS) {
      try {
        const body = await fetchArticleBody(p.id);
        if (body) {
          const room = Math.min(MAX_CHARS_PER_ARTICLE, MAX_TOTAL_CHARS - total);
          lines.push(body.length > room ? `${body.slice(0, room)}\n…(以下省略)` : body);
        }
      } catch (err) {
        // 1記事が読めなくても他は入れる。黙って欠けるよりは理由を残す
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[notion] failed to read body: ${p.id}: ${message}`);
        lines.push('（本文を読み込めませんでした）');
      }
    } else {
      omitted += 1;
    }

    const chunk = lines.join('\n');
    total += chunk.length;
    chunks.push(chunk);
  }

  if (chunks.length === 0) throw new Error('公開済みの記事が見つかりませんでした');
  if (omitted > 0) chunks.push(`（他${omitted}件は見出しのみ。上限に達したため本文は省略）`);

  return chunks.join('\n\n');
}

/** 最終更新時刻（変更が無いときに取り直しを省くため） */
export async function fetchNotionLastEdited(databaseId: string): Promise<string | null> {
  const res = await notion.databases.query({
    database_id: databaseId,
    filter: { property: 'Status', select: { equals: 'Published' } },
    sorts: [{ timestamp: 'last_edited_time', direction: 'descending' }],
    page_size: 1,
  });
  return (res.results[0] as any)?.last_edited_time ?? null;
}
