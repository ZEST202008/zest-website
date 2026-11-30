/**
 * AIに渡す知識の「取り込み元」。
 *
 * 1社ぶんの知識を1枚のテキストで持つのではなく、取り込み元を並べて
 * 最後に連結する形にしている。こうしておくと、
 *   - 先方のサイトを定期的に読み直す
 *   - 先方が書いたGoogleドキュメントを毎日読む
 *   - 手で書いた補足を足す
 * を同時に持てる。1つが古くなっても他に影響しない。
 */

export type KnowledgeSourceType = 'site' | 'gdoc' | 'notion' | 'text';

export interface KnowledgeSource {
  /** 取り込み元の識別子（追加時に自動採番） */
  id: string;
  type: KnowledgeSourceType;
  /** 一覧に出す名前 */
  label: string;
  /** site / gdoc の取得元URL。notion はデータベースID */
  url?: string;
  /** site のとき、最大何ページまで読むか */
  maxPages?: number;
  /** 取り込んだ本文 */
  text?: string;
  /** 最後に取り込んだ日時（ISO） */
  syncedAt?: string;
  /** 前回の失敗理由。成功したら消える */
  lastError?: string;
  /** 何日おきに取り直すか。既定7日 */
  refreshDays?: number;
}

export const DEFAULT_REFRESH_DAYS = 7;

/**
 * 「訂正・補足」の取り込み元ID。
 *
 * 会話を見て気づいたずれを、その場で足すための1枚。会社情報（profile）を
 * 書き換えるのではなく追記していく形にしているので、間違いが混ざっても
 * 本文を壊さない。会話ログからの訂正導線はここに書き込む。
 */
export const CORRECTION_SOURCE_ID = 'text-correction';
export const CORRECTION_SOURCE_LABEL = '訂正・補足';

/**
 * 取り込み元を1枚のテキストにまとめる。これがそのままプロンプトに入る。
 *
 * 「訂正・補足」はあとから足した言い直しなので必ず先頭に置く。
 * プロンプト側で最優先と宣言しているため、並び順もそれに合わせておく
 * （配列順のままだと、追加した時期によって位置が変わってしまう）。
 */
export function assembleKnowledge(sources: KnowledgeSource[]): string {
  const ordered = [
    ...sources.filter((s) => s.id === CORRECTION_SOURCE_ID),
    ...sources.filter((s) => s.id !== CORRECTION_SOURCE_ID),
  ];

  return ordered
    .filter((s) => s.text && s.text.trim())
    .map((s) => {
      const when = s.syncedAt ? `（${s.syncedAt.slice(0, 10)}時点）` : '';
      return `### ${s.label}${when}\n${s.text!.trim()}`;
    })
    .join('\n\n');
}

/** 取り直しが必要か */
export function needsRefresh(source: KnowledgeSource, now = Date.now()): boolean {
  if (!source.syncedAt) return true;
  const days = source.refreshDays ?? DEFAULT_REFRESH_DAYS;
  return now - new Date(source.syncedAt).getTime() > days * 86400_000;
}
