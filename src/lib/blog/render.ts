import { Marked, type Tokens } from 'marked';
import hljs from 'highlight.js/lib/common';

export type TocItem = { id: string; text: string; depth: 2 | 3 };

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 見出しのHTMLから、目次に使う文字だけを取り出す */
function toPlainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#124;/g, '|')
    .replace(/&amp;/g, '&')
    .trim();
}

/**
 * 記事のMarkdownをHTMLにし、目次も一緒に返す。
 *
 * - 見出しは h2 から始まるようにそろえる（h1 は記事タイトルが使う。
 *   Notionでは「見出し1」から書く人が多く、そのままだと h1 が並ぶ）
 * - コードは公開前に色付けまで済ませ、ブラウザへJSを送らない
 */
export function renderArticle(markdown: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  let shift = 0;
  let count = 0;

  const marked = new Marked({
    // Notionの段落内改行（Shift+Enter）を、そのまま改行として出す
    breaks: true,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const level = Math.min(depth + shift, 6);
        const inner = this.parser.parseInline(tokens);
        count += 1;
        const id = `section-${count}`;
        if (level === 2 || level === 3) toc.push({ id, text: toPlainText(inner), depth: level });
        return `<h${level} id="${id}">${inner}</h${level}>\n`;
      },
      code({ text, lang }: Tokens.Code) {
        const name = (lang ?? '').trim();
        const body = hljs.getLanguage(name)
          ? hljs.highlight(text, { language: name }).value
          : escapeHtml(text);
        return `<pre><code class="hljs">${body}</code></pre>\n`;
      },
    },
  });

  const tokens = marked.lexer(markdown);
  const depths = tokens.filter((t) => t.type === 'heading').map((t) => (t as Tokens.Heading).depth);
  shift = depths.length > 0 ? 2 - Math.min(...depths) : 0;

  const html = marked
    .parser(tokens)
    // 幅の広い表は、ページではなく表だけを横に動かす
    .replace(/<table>/g, '<div class="blog-table"><table>')
    .replace(/<\/table>/g, '</table></div>');

  return { html, toc };
}
