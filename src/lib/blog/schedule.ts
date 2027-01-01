/**
 * 記事を出してよいかどうかの判定。
 *
 * Status が Published で、かつ Date が来ているものだけを出す。未来の日付を
 * 入れて Published にしておけば、その日に自動で公開される。
 * 一覧・記事ページ・サイトマップ・画像・AIチャットの知識が同じ判定を使う。
 */

/** JSTでの日付（YYYY-MM-DD） */
export function toJstDate(at: Date): string {
  return new Date(at.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Notionの日付の値（日付だけ、または時刻つき）が過ぎているか */
export function hasArrived(start: string, now: Date = new Date()): boolean {
  // 日付が空の既存記事は、これまでどおり公開扱いにする
  if (!start) return true;
  if (start.length <= 10) return start <= toJstDate(now);
  return Date.parse(start) <= now.getTime();
}

/** NotionのページがいまWebに出てよい状態か */
export function isLivePage(page: any, now: Date = new Date()): boolean {
  if (page?.archived || page?.in_trash) return false;
  if (page?.properties?.Status?.select?.name !== 'Published') return false;
  return hasArrived(page.properties?.Date?.date?.start ?? '', now);
}
