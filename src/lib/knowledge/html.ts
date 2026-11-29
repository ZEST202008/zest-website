/**
 * HTMLから本文テキストを取り出す。
 *
 * 解析ライブラリは入れていない。チャットの知識として使うだけなので、
 * 構造を正確に復元する必要がなく、スクリプト・スタイル・ナビゲーションを
 * 落として文字を拾えれば足りるため。
 */

const BLOCK_TAGS = /<\/(p|div|section|article|li|tr|h[1-6]|br)>/gi;

/** HTMLエンティティのうち、日本語のページで実際に出てくるものだけ戻す */
function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

export function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).trim() : '';
}

export function extractText(html: string, maxChars = 6000): string {
  const text = html
    // 中身ごと落とすもの
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // 段落の切れ目を改行に
    .replace(BLOCK_TAGS, '\n')
    .replace(/<[^>]+>/g, ' ');

  const cleaned = decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/[ \t　]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

  return cleaned.length > maxChars ? `${cleaned.slice(0, maxChars)}\n…(以下省略)` : cleaned;
}

/** 同じサイト内のリンクを集める */
export function extractLinks(html: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const found = new Set<string>();

  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["']/gi)) {
    try {
      const url = new URL(m[1], baseUrl);
      if (url.host !== base.host) continue;
      if (!/^https?:$/.test(url.protocol)) continue;
      // 資料ファイルは本文として扱えないので除く
      if (/\.(pdf|jpe?g|png|gif|svg|zip|docx?|xlsx?|pptx?)$/i.test(url.pathname)) continue;
      url.hash = '';
      found.add(url.toString());
    } catch {
      // 壊れたhrefは無視
    }
  }
  return [...found];
}
