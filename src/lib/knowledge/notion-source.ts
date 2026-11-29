/**
 * Notionのデータベースを読んで知識にする。
 *
 * もともと /api/sync-knowledge に直接書かれていた処理を、取り込み元の1種類として
 * ここへ移した。プロパティ名（Status / Title / Excerpt / Date / Category）は
 * ZESTのブログ用スキーマに合わせたままなので、他社のNotionをそのまま繋ぐことはできない。
 * 他社向けには site / gdoc の取り込みを使う。
 */

import { Client } from '@notionhq/client';

const notion = new Client({ auth: process.env.NOTION_API_KEY });

export async function fetchNotionBlogSummary(databaseId: string): Promise<string> {
  const res = await notion.databases.query({
    database_id: databaseId,
    filter: { property: 'Status', select: { equals: 'Published' } },
    sorts: [{ property: 'Date', direction: 'descending' }],
  });

  const lines: string[] = [];
  for (const page of res.results) {
    // Notionのレスポンス型は実行時にしか定まらないため any で取り出す
    const p = page as any;
    const title = p.properties?.Title?.title?.[0]?.plain_text ?? '';
    const excerpt = p.properties?.Excerpt?.rich_text?.[0]?.plain_text ?? '';
    const date = p.properties?.Date?.date?.start ?? '';
    const category = p.properties?.Category?.select?.name ?? '';
    if (title) {
      lines.push(`- 【${date}】${title}（カテゴリ: ${category}）`);
      if (excerpt) lines.push(`  概要: ${excerpt}`);
    }
  }

  if (lines.length === 0) throw new Error('公開済みの記事が見つかりませんでした');
  return lines.join('\n');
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
