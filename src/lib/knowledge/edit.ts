/**
 * 事実（会社情報・訂正メモ）を書き換える唯一の経路。
 *
 * 【なぜ1か所にまとめるか】
 * 編集するたびに「履歴を残す」「ZESTへ通知する」を手で書くと、
 * どこかで書き忘れて“黙って変わる”状態が生まれる。書き換えは必ず
 * ここを通し、記録と通知を同時に行う。
 *
 * 【扱うのは事実だけ】
 * AIの振る舞い（persona / scopeNote / escalationPolicy）はここでは扱わない。
 * あれはZESTが設計して責任を持つ部分で、先方が判断できる領域ではない。
 */

import { TenantConfig } from '../tenant/types';
import { saveTenant } from '../tenant/store';
import { notifyKnowledgeChange } from '../notify';
import { Editor, Revision, recordRevision, findRevision } from './history';
import { getSources, putSources } from './store';
import {
  KnowledgeSource,
  CORRECTION_SOURCE_ID,
  CORRECTION_SOURCE_LABEL,
} from './types';

export const PROFILE_LABEL = '会社情報';

/** 変更を見にいくためのURL。先方の画面を指す */
function consoleUrl(slug: string): string | null {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  return base ? `${base}/client/${slug}/knowledge` : null;
}

/**
 * 記録して通知する。
 *
 * 通知が失敗しても編集は成立させる（先方の更新を通知の都合で止めない）。
 * notifyKnowledgeChange 自体は例外を投げないが、宛先の解決で落ちても
 * 編集が巻き戻らないようにここでも受ける。
 */
async function trackChange(
  tenant: TenantConfig,
  input: Parameters<typeof recordRevision>[1]
): Promise<Revision> {
  const revision = await recordRevision(tenant.slug, input);
  try {
    await notifyKnowledgeChange({ tenant, revision, consoleUrl: consoleUrl(tenant.slug) });
  } catch (err) {
    console.error('[knowledge] change notification failed:', err);
  }
  return revision;
}

/** 会社情報（プロンプトに入る本文）を書き換える */
export async function editProfile(options: {
  tenant: TenantConfig;
  text: string;
  editor: Editor;
}): Promise<Revision> {
  const { tenant, text, editor } = options;
  const before = tenant.profile ?? '';

  tenant.profile = text;
  await saveTenant(tenant);

  return trackChange(tenant, {
    editor,
    target: 'profile',
    label: PROFILE_LABEL,
    before,
    after: text,
  });
}

/** 「訂正・補足」の取り込み元を取り出す（無ければ空の1枚を作る） */
function correctionSource(sources: KnowledgeSource[]): KnowledgeSource {
  return (
    sources.find((s) => s.id === CORRECTION_SOURCE_ID) ?? {
      id: CORRECTION_SOURCE_ID,
      type: 'text',
      label: CORRECTION_SOURCE_LABEL,
      text: '',
    }
  );
}

async function writeCorrections(
  tenant: TenantConfig,
  text: string,
  editor: Editor,
  before: string
): Promise<Revision> {
  const sources = await getSources(tenant.slug);
  const source = correctionSource(sources);
  const next: KnowledgeSource = {
    ...source,
    text,
    syncedAt: new Date().toISOString(),
  };
  delete next.lastError;

  const others = sources.filter((s) => s.id !== CORRECTION_SOURCE_ID);
  await putSources(tenant.slug, [...others, next]);

  return trackChange(tenant, {
    editor,
    target: 'source',
    sourceId: CORRECTION_SOURCE_ID,
    label: CORRECTION_SOURCE_LABEL,
    before,
    after: text,
  });
}

/** 「訂正・補足」を丸ごと書き換える */
export async function editCorrections(options: {
  tenant: TenantConfig;
  text: string;
  editor: Editor;
}): Promise<Revision> {
  const sources = await getSources(options.tenant.slug);
  const before = correctionSource(sources).text ?? '';
  return writeCorrections(options.tenant, options.text, options.editor, before);
}

/**
 * 「訂正・補足」に1件追記する。
 *
 * 会話ログを見ていて「ここが違う」と気づいたときの導線。
 * 上書きではなく追記なので、既にある記述を壊さない。
 */
export async function appendCorrection(options: {
  tenant: TenantConfig;
  text: string;
  editor: Editor;
  /** どの会話で気づいたか（任意。あとで辿れるように残す） */
  sessionId?: string;
}): Promise<Revision> {
  const { tenant, text, editor, sessionId } = options;
  const sources = await getSources(tenant.slug);
  const before = correctionSource(sources).text ?? '';

  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const note = sessionId ? `（${date}・会話 ${sessionId} より）` : `（${date}）`;
  const entry = `${note}\n${text.trim()}`;
  const after = before.trim() ? `${before.trim()}\n\n${entry}` : entry;

  return writeCorrections(tenant, after, editor, before);
}

/**
 * 以前の状態に戻す。
 *
 * 戻す操作も1件の変更として記録する（戻したこと自体が履歴に残る）。
 * 変更前の本文が大きすぎて保存できなかった記録は戻せない。
 */
export async function restoreRevision(options: {
  tenant: TenantConfig;
  revisionId: string;
  editor: Editor;
}): Promise<Revision | null> {
  const { tenant, revisionId, editor } = options;
  const target = await findRevision(tenant.slug, revisionId);
  if (!target || !target.restorable) return null;

  if (target.target === 'profile') {
    const before = tenant.profile ?? '';
    tenant.profile = target.before;
    await saveTenant(tenant);
    return trackChange(tenant, {
      editor,
      target: 'profile',
      label: PROFILE_LABEL,
      before,
      after: target.before,
      restoredFrom: revisionId,
    });
  }

  if (target.sourceId !== CORRECTION_SOURCE_ID) return null;

  const sources = await getSources(tenant.slug);
  const before = correctionSource(sources).text ?? '';
  const source = correctionSource(sources);
  const others = sources.filter((s) => s.id !== CORRECTION_SOURCE_ID);
  await putSources(tenant.slug, [
    ...others,
    { ...source, text: target.before, syncedAt: new Date().toISOString() },
  ]);

  return trackChange(tenant, {
    editor,
    target: 'source',
    sourceId: CORRECTION_SOURCE_ID,
    label: CORRECTION_SOURCE_LABEL,
    before,
    after: target.before,
    restoredFrom: revisionId,
  });
}
