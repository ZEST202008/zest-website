/**
 * テナントのアイコン画像の置き場。
 *
 * 置き方は2通りあり、環境に応じて使い分ける。
 *   1. Vercel Blob（BLOB_READ_WRITE_TOKEN がある場合）
 *      CLIから直接アップロードでき、デプロイが要らない。社数が増えたらこちら。
 *   2. public/tenants/<slug>/ に置く
 *      追加のサービスが要らない代わりに、画像を足すたびにデプロイが必要。
 *
 * SDKは入れず、Blob の REST API を fetch で叩いている。
 * 画像1枚を置くだけに依存を増やす必要がないため。
 */

const BLOB_API = 'https://blob.vercel-storage.com';

export interface UploadResult {
  url: string;
  /** どちらの方法で置いたか */
  via: 'blob' | 'public';
}

export function isBlobConfigured(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

/**
 * Vercel Blob に画像を置く。
 * 同じ名前で上書きできるよう addRandomSuffix は使わない（差し替え時にURLが変わらない）。
 */
export async function uploadTenantAssetToBlob(
  slug: string,
  filename: string,
  body: Buffer | Uint8Array,
  contentType: string
): Promise<UploadResult> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error('BLOB_READ_WRITE_TOKEN が未設定です');

  const pathname = `tenants/${slug}/${filename}`;
  const res = await fetch(`${BLOB_API}/${pathname}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-api-version': '7',
      'x-content-type': contentType,
      'x-add-random-suffix': '0',
      'x-allow-overwrite': '1',
      'cache-control': 'public, max-age=31536000',
    },
    body: body as BodyInit,
  });

  if (!res.ok) {
    throw new Error(`アップロードに失敗しました（HTTP ${res.status}）: ${await res.text()}`);
  }

  const json = (await res.json()) as { url?: string };
  if (!json.url) throw new Error('アップロードの応答にURLが含まれていません');
  return { url: json.url, via: 'blob' };
}

/** 拡張子からContent-Typeを決める（画像だけ受け付ける） */
export function imageContentType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  const types: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    gif: 'image/gif',
  };
  const type = types[ext];
  if (!type) throw new Error(`対応していない画像形式です: .${ext}`);
  return type;
}
