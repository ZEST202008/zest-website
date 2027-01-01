import { NextRequest, NextResponse } from 'next/server';
import { notion } from '@/lib/notion';
import { isLivePage } from '@/lib/blog/schedule';

/**
 * Notionに貼った画像を、期限の切れないURLで配る。
 *
 * ブロックIDを渡せば何でも返す作りにすると、同じNotionにある社内資料の画像まで
 * 外から取れてしまう。公開中のブログ記事に属する画像だけを返す。
 */
export const dynamic = 'force-dynamic';

const plainId = (id: string) => id.replace(/-/g, '');

const notFound = () =>
  new NextResponse('Not Found', { status: 404, headers: { 'Cache-Control': 'public, s-maxage=60' } });

/** ブロックから親をたどり、置かれているページを返す */
async function findOwnerPage(block: any): Promise<any | null> {
  let parent = block.parent;
  // 段組みやトグルの中でも数段。循環や異常なデータで回り続けないよう上限を置く
  for (let i = 0; i < 8 && parent; i += 1) {
    if (parent.type === 'page_id') return notion.pages.retrieve({ page_id: parent.page_id });
    if (parent.type !== 'block_id') return null;
    parent = ((await notion.blocks.retrieve({ block_id: parent.block_id })) as any).parent;
  }
  return null;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ kind: string; id: string; version: string }> }
) {
  const { kind, id, version } = await params;
  const databaseId = process.env.NOTION_BLOG_DB_ID;
  if (!databaseId || !/^[0-9a-f]{32}$/.test(id) || !['cover', 'block'].includes(kind)) return notFound();

  try {
    let page: any;
    let url: string | undefined;
    let lastEdited: string;

    if (kind === 'cover') {
      page = await notion.pages.retrieve({ page_id: id });
      url = page.cover?.file?.url;
      lastEdited = page.last_edited_time;
    } else {
      const block = (await notion.blocks.retrieve({ block_id: id })) as any;
      url = block.image?.file?.url;
      lastEdited = block.last_edited_time;
      page = url ? await findOwnerPage(block) : null;
    }

    const isBlogPage =
      page?.parent?.type === 'database_id' && plainId(page.parent.database_id) === plainId(databaseId);
    if (!url || !isBlogPage || !isLivePage(page)) return notFound();

    const image = await fetch(url, { cache: 'no-store' });
    const type = image.headers.get('content-type') ?? '';
    if (!image.ok || !type.startsWith('image/')) return notFound();

    // 更新時刻がURLと同じなら中身は変わらない。違うときは短くして取り直させる
    const isCurrent = String(Date.parse(lastEdited)) === version;
    return new NextResponse(image.body, {
      headers: {
        'Content-Type': type,
        'Cache-Control': isCurrent
          ? 'public, max-age=86400, s-maxage=2592000'
          : 'public, max-age=60, s-maxage=60',
        // SVGを直接開かれてもスクリプトを動かさない
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    console.error('[blog-image] 画像の取得に失敗しました', kind, id, e);
    return notFound();
  }
}
