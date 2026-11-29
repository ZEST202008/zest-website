/**
 * Googleドキュメントを読んで、AIの知識にする。
 *
 * 先方に「共有リンクを知っている全員が閲覧可」にしてもらい、その公開エクスポート
 * （?format=txt）を読む。OAuthを挟まないので、先方の作業は共有設定1回だけで済み、
 * あとは普段どおりドキュメントを書き換えるだけで内容が反映される。
 *
 * 非公開のままだとGoogleがログイン画面のHTMLを返すため、そこを検出してエラーにする。
 */

const FETCH_TIMEOUT_MS = 15000;

/** 共有URLからドキュメントIDを取り出す */
export function extractDocId(url: string): string | null {
  const m = url.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

export async function fetchGoogleDoc(url: string, maxChars = 20000): Promise<string> {
  const docId = extractDocId(url);
  if (!docId) {
    throw new Error('GoogleドキュメントのURLではありません（/document/d/... の形式が必要）');
  }

  const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
  const res = await fetch(exportUrl, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`取得できませんでした（HTTP ${res.status}）。共有設定を確認してください。`);
  }

  const body = await res.text();
  const type = res.headers.get('content-type') ?? '';

  // 非公開だとログイン画面のHTMLが返ってくる
  if (type.includes('html') || /<!DOCTYPE html|accounts\.google\.com/i.test(body.slice(0, 500))) {
    throw new Error(
      'ドキュメントが公開されていません。共有設定を「リンクを知っている全員が閲覧可」にしてください。'
    );
  }

  const text = body.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error('ドキュメントが空です。');

  return text.length > maxChars ? `${text.slice(0, maxChars)}\n…(以下省略)` : text;
}
