/**
 * 会社サイトのホストと、プロダクトのホストを分ける。
 *
 * もともと両方とも NEXT_PUBLIC_SITE_URL ひとつで動いていた（www.zest2020.com）。
 * 管理画面・クライアント画面・埋め込みスクリプトを別ホスト（app.zest2020.com など）
 * へ移せるように、用途で2つに割っている。
 *
 *   SITE_URL … 会社サイト。SEOのメタデータと、「自社サイトからの埋め込みは
 *               常に許可する」判定に使う
 *   APP_URL  … プロダクト。埋め込みスクリプトの配布元、管理画面・クライアント画面・
 *               担当者返信ページのURL、メールに入れるリンク
 *
 * NEXT_PUBLIC_APP_URL が未設定なら APP_URL は SITE_URL と同じになる。
 * つまり環境変数を足すまで、いまの動きは何も変わらない。
 *
 * 【移すときの注意】
 * 埋め込みのiframeはAPP側から配信されるので、チャットAPIへのリクエストには
 * APP のオリジンが付く。許可オリジンの判定で APP を落とすと、全テナントの
 * チャットが403になる。そのため builtinOrigins は APP と SITE の両方を返す。
 */

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.zest2020.com';
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || SITE_URL;

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** テナント設定が無くても常に許可するオリジン（プロダクト本体と会社サイト） */
export function builtinOrigins(): string[] {
  const origins = [originOf(APP_URL), originOf(SITE_URL)].filter((o): o is string => !!o);
  return [...new Set(origins)];
}
