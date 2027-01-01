import type { Client } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import { blogImageUrl } from './image-url';
import { escapeHtml } from './render';

type Annotations = Parameters<NotionToMarkdown['annotatePlainText']>[1];

/**
 * ブログ表示用の変換。標準の変換では日本語の技術記事が崩れる箇所だけを直す。
 * （AIチャットの知識づくりは素のMarkdownが欲しいので、標準のほうを使い続ける）
 */
class BlogNotionToMarkdown extends NotionToMarkdown {
  /**
   * 装飾は ** ではなくHTMLタグで付ける。
   * Markdownの ** は、`**「型化」です。**つまり` のように記号と文字が隣り合うと
   * 太字と認識されず、記号がそのまま表示される。日本語では頻繁に起きる。
   */
  annotatePlainText(text: string, a: Annotations): string {
    if (!text.trim()) return text;
    // コードの中身は marked がエスケープするので触らない
    if (a.code) {
      const fence = text.includes('`') ? '``' : '`';
      const pad = text.includes('`') ? ' ' : '';
      text = `${fence}${pad}${text}${pad}${fence}`;
    } else {
      // 本文に書いた <script> や * を、タグや記法として解釈させない
      text = escapeHtml(text)
        .replace(/([\\*_~`[\]])/g, '\\$1')
        // 表の中で列の区切りと取り違えられないように
        .replace(/\|/g, '&#124;');
    }
    if (a.bold) text = `<strong>${text}</strong>`;
    if (a.italic) text = `<em>${text}</em>`;
    if (a.strikethrough) text = `<del>${text}</del>`;
    if (a.underline) text = `<u>${text}</u>`;
    return text;
  }
}

export function createBlogConverter(notionClient: Client): NotionToMarkdown {
  const converter = new BlogNotionToMarkdown({ notionClient });

  converter.setCustomTransformer('image', async (block: any) => {
    const src = blogImageUrl('block', block.image, block.id, block.last_edited_time);
    if (!src) return '';
    const caption = (block.image.caption ?? []).map((c: any) => c.plain_text).join('').trim();
    const alt = escapeHtml(caption).replace(/\n/g, ' ');
    const url = escapeHtml(src);
    // 押すと拡大する（ImageZoom）。JSが動かないときは画像をそのまま開く
    return (
      `<figure><a class="blog-zoom" href="${url}"><img src="${url}" alt="${alt}" loading="lazy" />` +
      `<span class="blog-zoom-hint">画像を拡大</span></a>` +
      `${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>`
    );
  });

  converter.setCustomTransformer('code', async (block: any) => {
    // 長いコードは複数に分かれて届く。標準の変換は改行でつなぐため途中で行が割れる
    const code = block.code.rich_text.map((t: any) => t.plain_text).join('');
    const language = (block.code.language ?? '').toLowerCase();
    // コード自体に ``` が含まれていても閉じないよう、それより長い囲みにする
    const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((s: string) => s.length));
    const fence = '`'.repeat(longest + 1);
    return `${fence}${language}\n${code}\n${fence}`;
  });

  return converter;
}
