/**
 * 広告まわりの計測タグ（GTM・Metaピクセル・Microsoft Clarity）。
 *
 * 【IDの管理方針】
 * GA4（src/lib/analytics.ts）と同じにそろえている。
 *   - IDは配信HTMLに出る公開値なので、環境変数ではなくコードで持つ
 *   - 本番ホスト以外では読み込まない（ローカル・プレビューのアクセスが本番データに混ざらない）
 *   - 環境変数での上書きも用意する（プレビューでの検証用。通常は未設定）
 * こうしておくと「mainにマージ＝本番で計測開始」になり、デプロイのたびに
 * 管理画面を触る必要がない。
 *
 * 【IDが決まったらここに貼る】
 *   GTM        … tagmanager.google.com でコンテナを作る → GTM-XXXXXXX
 *   Metaピクセル … Meta広告マネージャ → イベントマネージャ → 数字15〜16桁
 *   Clarity    … clarity.microsoft.com → プロジェクト作成 → 英数10桁
 * 空のあいだは、そのタグを一切読み込まない（<script> すら出さない）。
 *
 * 【役割分担】
 * GA4とMetaピクセルは、このコードから直接イベントを送る。
 * GTMに通さないのは、GTMの設定ミスでコンバージョンが黙って落ちるのを避けるため。
 * GTMは、あとから足す広告タグ（Google広告のコンバージョンタグなど）の入れ物として置く。
 */

/**
 * 本番のコンテナID／ピクセルID。取得したらここに貼る。
 *
 * 【GTMコンテナについて（2026-12-07）】
 * GTM-WSHS642 は2023年に旧サイト用に作られたもので、中に3つのタグが残っていた。
 *   - Googleタグ（全ページ）… GA4 の G-XQXF53ZDP5 へ送る
 *   - カスタムHTML（フォーム送信）… 中身不明のJavaScript
 *   - GA4イベント（フォーム送信）… 同じ旧プロパティへ送る
 * このサイトのGA4は G-YVTJXSLHDD なので、1つ目をそのまま動かすと
 * 数字が2つのプロパティに割れる。2つ目は、いまの診断や資料請求のフォームで
 * 正体の分からないコードが動く。3つとも削除し、タグ0件のバージョン4を公開した
 * うえで、このIDを設定している。
 *
 * GA4・Metaピクセル・Clarityはコードから直接送っているので、GTMには入れないこと。
 * 入れると同じイベントが2回送られ、コンバージョンが倍になる。
 * このコンテナは、Google広告のコンバージョンタグなど「あとから足すもの」の入れ物。
 */
const PRODUCTION_GTM_ID = 'GTM-WSHS642';
const PRODUCTION_META_PIXEL_ID = '5607269859497662';
const PRODUCTION_CLARITY_ID = 'zov0bqce3c';

/** この host でアクセスされたときだけ計測する（analytics.ts と同じ値） */
const PRODUCTION_HOST = 'www.zest2020.com';

/** 環境変数による上書き（プレビュー環境での検証用。通常は未設定） */
const OVERRIDES = {
  gtm: process.env.NEXT_PUBLIC_GTM_ID ?? '',
  meta: process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '',
  clarity: process.env.NEXT_PUBLIC_CLARITY_ID ?? '',
};

function resolve(override: string, production: string, hostname: string): string | null {
  if (override) return override;
  if (!production) return null;
  return hostname === PRODUCTION_HOST ? production : null;
}

/** ホスト名の判定が要るため、いずれもクライアント側でのみ呼ぶこと */
export function resolveGtmId(hostname: string): string | null {
  return resolve(OVERRIDES.gtm, PRODUCTION_GTM_ID, hostname);
}
export function resolveMetaPixelId(hostname: string): string | null {
  return resolve(OVERRIDES.meta, PRODUCTION_META_PIXEL_ID, hostname);
}
export function resolveClarityId(hostname: string): string | null {
  return resolve(OVERRIDES.clarity, PRODUCTION_CLARITY_ID, hostname);
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

type MetaParams = Record<string, string | number | boolean | undefined>;

/**
 * Metaの標準イベントを送る。
 * ピクセルが読み込まれていない環境（開発・プレビュー・ID未設定）では何もしない。
 *
 * 使うのは標準イベント名だけにしている。独自名にすると、広告マネージャ側で
 * 最適化の対象に選べるようになるまで手で登録する必要があり、設定漏れが起きる。
 */
export function trackMeta(event: 'Lead' | 'CompleteRegistration' | 'Schedule', params: MetaParams = {}): void {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', event, params);
}
