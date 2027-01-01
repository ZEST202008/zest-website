/**
 * Notionに直接貼った画像のURLは約1時間で期限が切れる。そのままHTMLに書くと、
 * しばらく誰も開かなかった記事で画像が表示されなくなるため、
 * 自社の /blog-image/ を経由させ、開かれたときに最新のURLを取り直す。
 */
type NotionFile = { type?: string; external?: { url?: string }; file?: { url?: string } } | null | undefined;

export function blogImageUrl(
  kind: 'cover' | 'block',
  file: NotionFile,
  id: string,
  lastEdited: string
): string | null {
  if (!file) return null;
  // 外部URLの画像は期限が無いので、そのまま使う
  if (file.external?.url) return file.external.url;
  if (!file.file?.url) return null;
  // 差し替えたときに古いキャッシュを見せないよう、更新時刻をURLに入れる
  return `/blog-image/${kind}/${id.replace(/-/g, '')}/${Date.parse(lastEdited) || 0}`;
}
