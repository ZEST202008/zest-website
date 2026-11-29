/**
 * 事実（会社情報・訂正メモ）の変更履歴とロールバック。
 *
 * 【なぜ履歴なのか】
 * 先方に知識を編集してもらうなら、「間違えさせない」よりも
 * 「間違えても戻せる」ほうが運用として強い。編集を禁じると
 * 情報の更新が全部ZESTの作業になり、増えた社数ぶん人手が必要になる。
 *
 * 記録するのは人が編集したときだけ。サイトやGoogleドキュメントの
 * 自動取り込みは毎回差分が出るため、ここに混ぜると人の編集が埋もれる。
 * 自動取り込みの状況は取り込み元の syncedAt / lastError 側で見る。
 *
 * キー: t:{slug}:knowledge:history（新しい順の配列）
 */

import { kvGet, kvPipeline } from '../kv-rest';

/** 誰が変えたか。履歴の価値はほぼここにある */
export type EditorKind = 'client' | 'zest';

export interface Editor {
  kind: EditorKind;
  /** クライアント担当者ならメールアドレス、ZESTなら 'zest' か担当者名 */
  id: string;
  /** 画面に出す名前 */
  name: string;
}

export interface Revision {
  id: string;
  /** 変更した日時（ISO） */
  at: string;
  editor: Editor;
  /** 何を変えたか */
  target: 'profile' | 'source';
  /** target が source のときの取り込み元ID */
  sourceId?: string;
  /** 画面に出す対象名（例: 会社情報 / 訂正・補足） */
  label: string;
  /** 変更前の本文。これを書き戻せば元に戻る */
  before: string;
  /** 変更後の文字数。一覧で増減を見せるために持つ */
  afterChars: number;
  /** 大きすぎて変更前を保存できなかった場合は戻せない */
  restorable: boolean;
  /** ロールバックで作られた記録なら、戻し元のリビジョンID */
  restoredFrom?: string;
}

/** 残す件数。1社あたりの編集頻度は月数回を想定している */
const MAX_REVISIONS = 30;
/** 変更前の本文を保存する上限。これを超えるとロールバックできない記録になる */
const MAX_BEFORE_CHARS = 40_000;

const historyKey = (slug: string) => `t:${slug}:knowledge:history`;

export async function getRevisions(slug: string): Promise<Revision[]> {
  const raw = await kvGet(historyKey(slug));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Revision[]) : [];
  } catch {
    console.error(`[history] failed to parse: ${slug}`);
    return [];
  }
}

export async function findRevision(slug: string, id: string): Promise<Revision | null> {
  const revisions = await getRevisions(slug);
  return revisions.find((r) => r.id === id) ?? null;
}

export interface RecordInput {
  editor: Editor;
  target: Revision['target'];
  sourceId?: string;
  label: string;
  /** 変更前の本文（無かった場合は空文字） */
  before: string;
  /** 変更後の本文 */
  after: string;
  restoredFrom?: string;
}

/**
 * 変更を1件記録する。
 *
 * 履歴の書き込みに失敗しても編集そのものは成立させる（戻せないだけで、
 * 先方の更新を止めるほどの理由にはならない）。
 */
export async function recordRevision(slug: string, input: RecordInput): Promise<Revision> {
  const oversize = input.before.length > MAX_BEFORE_CHARS;
  const revision: Revision = {
    id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    editor: input.editor,
    target: input.target,
    ...(input.sourceId ? { sourceId: input.sourceId } : {}),
    label: input.label,
    before: oversize ? '' : input.before,
    afterChars: input.after.length,
    restorable: !oversize,
    ...(input.restoredFrom ? { restoredFrom: input.restoredFrom } : {}),
  };

  const previous = await getRevisions(slug);
  const next = [revision, ...previous].slice(0, MAX_REVISIONS);
  await kvPipeline([['SET', historyKey(slug), JSON.stringify(next)]], 'recordRevision');
  return revision;
}
