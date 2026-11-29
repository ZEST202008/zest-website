/**
 * 導入企業のサイトを読んで、AIの知識にする。
 *
 * オンボーディングで一番時間がかかるのは会社・サービス情報を書き起こす作業なので、
 * まず先方のサイトを読んで下地を作る。他社のAIチャットも同じ発想で
 * 「公開URLを指定してクロール」を標準機能として持っている。
 *
 * 守っていること:
 *   - robots.txt の Disallow を見る
 *   - 同じホストの中だけ、指定ページ数まで
 *   - 1ページずつ順に取りに行く（相手サーバーに並列で当てない）
 */

import { extractText, extractTitle, extractLinks } from './html';

const USER_AGENT = 'ZestChatAssistant/1.0 (+https://www.zest2020.com)';
const FETCH_TIMEOUT_MS = 15000;
const POLITE_DELAY_MS = 500;

export interface CrawlOptions {
  maxPages?: number;
  maxDepth?: number;
  /** 1ページあたりに残す最大文字数 */
  maxCharsPerPage?: number;
}

export interface CrawlPage {
  url: string;
  title: string;
  text: string;
}

export interface CrawlResult {
  pages: CrawlPage[];
  skipped: { url: string; reason: string }[];
  text: string;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('html')) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/**
 * robots.txt を読んで、禁止されているパスの一覧を作る。
 * ワイルドカードまでは解釈せず、前方一致だけ見る（足りない場合は読まない側に倒す）。
 */
async function loadDisallowedPaths(origin: string): Promise<string[]> {
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const body = await res.text();

    const disallowed: string[] = [];
    let applies = false;
    for (const rawLine of body.split('\n')) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const [rawKey, ...rest] = line.split(':');
      const key = rawKey.trim().toLowerCase();
      const value = rest.join(':').trim();

      if (key === 'user-agent') {
        applies = value === '*' || USER_AGENT.toLowerCase().startsWith(value.toLowerCase());
      } else if (key === 'disallow' && applies && value) {
        disallowed.push(value.replace(/\*$/, ''));
      }
    }
    return disallowed;
  } catch {
    return [];
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function crawlSite(startUrl: string, options: CrawlOptions = {}): Promise<CrawlResult> {
  const maxPages = options.maxPages ?? 15;
  const maxDepth = options.maxDepth ?? 2;
  const maxCharsPerPage = options.maxCharsPerPage ?? 4000;

  const start = new URL(startUrl);
  const disallowed = await loadDisallowedPaths(start.origin);

  const pages: CrawlPage[] = [];
  const skipped: { url: string; reason: string }[] = [];
  const seen = new Set<string>();
  let queue: { url: string; depth: number }[] = [{ url: start.toString(), depth: 0 }];

  while (queue.length > 0 && pages.length < maxPages) {
    const { url, depth } = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);

    const path = new URL(url).pathname;
    if (disallowed.some((d) => path.startsWith(d))) {
      skipped.push({ url, reason: 'robots.txt で禁止' });
      continue;
    }

    const html = await fetchText(url);
    if (!html) {
      skipped.push({ url, reason: '取得できない（HTML以外・エラー・タイムアウト）' });
      continue;
    }

    const text = extractText(html, maxCharsPerPage);
    if (text.length > 200) {
      pages.push({ url, title: extractTitle(html) || url, text });
    } else {
      skipped.push({ url, reason: '本文が短い' });
    }

    if (depth < maxDepth) {
      for (const link of extractLinks(html, url)) {
        if (!seen.has(link)) queue.push({ url: link, depth: depth + 1 });
      }
      // 浅いページを先に読む
      queue = queue.sort((a, b) => a.depth - b.depth);
    }

    await sleep(POLITE_DELAY_MS);
  }

  const text = pages
    .map((p) => `【${p.title}】\n${p.url}\n${p.text}`)
    .join('\n\n---\n\n');

  return { pages, skipped, text };
}
