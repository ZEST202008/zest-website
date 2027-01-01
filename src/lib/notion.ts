import { Client } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import { marked } from 'marked';
import { findAuthor, type Author } from './blog/authors';
import { blogImageUrl } from './blog/image-url';
import { createBlogConverter } from './blog/notion-markdown';
import { renderArticle, type TocItem } from './blog/render';
import { isLivePage, toJstDate } from './blog/schedule';

// Notion クライアント初期化
export const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

export const n2m = new NotionToMarkdown({ notionClient: notion });

// ── サービス一覧を取得 ──────────────────────────────
export async function getServices() {
  const dbId = process.env.NOTION_SERVICES_DB_ID!;
  const response = await notion.databases.query({
    database_id: dbId,
    filter: { property: 'Published', checkbox: { equals: true } },
    sorts: [{ property: 'Order', direction: 'ascending' }],
  });

  return response.results.map((page: any) => ({
    id: page.id,
    slug: page.properties.Slug?.rich_text?.[0]?.plain_text ?? '',
    name: page.properties.Name?.title?.[0]?.plain_text ?? '',
    tagline: page.properties.Tagline?.rich_text?.[0]?.plain_text ?? '',
    description: page.properties.Description?.rich_text?.[0]?.plain_text ?? '',
    color: page.properties.Color?.select?.name ?? 'orange',
    icon: page.properties.Icon?.rich_text?.[0]?.plain_text ?? '',
  }));
}

const blogConverter = createBlogConverter(notion);

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** 公開日（JST・YYYY-MM-DD） */
  date: string;
  category: string;
  /** 記事の最後に出す案内の名前。空ならカテゴリごとの既定 */
  cta: string;
  /** 個人の著者。null なら会社名義 */
  author: Author | null;
  coverUrl: string | null;
};

// ── ブログ記事一覧を取得 ────────────────────────────
// 公開日が来ていない記事は含めない（予約公開）
export async function getBlogPosts(): Promise<BlogPost[]> {
  const pages: any[] = [];
  let cursor: string | undefined;

  // Notionは1回に100件までしか返さない
  do {
    const response = await notion.databases.query({
      database_id: process.env.NOTION_BLOG_DB_ID!,
      filter: { property: 'Status', select: { equals: 'Published' } },
      sorts: [{ property: 'Date', direction: 'descending' }],
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    pages.push(...response.results);
    cursor = response.next_cursor ?? undefined;
  } while (cursor);

  return pages.filter((page) => isLivePage(page)).map((page) => {
    const start: string = page.properties.Date?.date?.start ?? '';
    return {
      id: page.id,
      slug: page.properties.Slug?.rich_text?.[0]?.plain_text || page.id,
      title: page.properties.Title?.title?.map((t: any) => t.plain_text).join('') ?? '',
      excerpt: page.properties.Excerpt?.rich_text?.map((t: any) => t.plain_text).join('') ?? '',
      date: start.length > 10 ? toJstDate(new Date(start)) : start,
      category: page.properties.Category?.select?.name ?? '',
      cta: page.properties.CTA?.select?.name ?? '',
      author: findAuthor(page.properties.Author?.select?.name ?? ''),
      coverUrl: blogImageUrl('cover', page.cover, page.id, page.last_edited_time),
    };
  });
}

// ── ブログ記事の本文と目次を取得 ────────────────────
export async function getBlogPostContent(pageId: string): Promise<{ html: string; toc: TocItem[] }> {
  const mdBlocks = await blogConverter.pageToMarkdown(pageId);
  return renderArticle(blogConverter.toMarkdownString(mdBlocks).parent ?? '');
}

// ── ページIDからNotion本文を取得 ───────────────────
export async function getPageContent(pageId: string) {
  const mdBlocks = await n2m.pageToMarkdown(pageId);
  const mdString = n2m.toMarkdownString(mdBlocks);
  return marked(mdString.parent) as string;
}
