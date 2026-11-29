/**
 * 知識の取り込み元の保存と、プロンプトに渡す1枚のテキストの組み立て。
 *
 * KVのキー:
 *   t:{slug}:knowledge:sources   取り込み元の配列（本文を含む）
 *   t:{slug}:knowledge           連結済みのテキスト（チャット応答のたびに読む）
 *   t:{slug}:knowledge:synced_at 最後に組み立てた日時
 *
 * 連結済みを別に持つのは、応答のたびに組み立て直さなくていいようにするため。
 */

import { kvGet, kvPipeline } from '../kv-rest';
import { saveKnowledge } from '../kv';
import { KnowledgeSource, assembleKnowledge } from './types';

const sourcesKey = (slug: string) => `t:${slug}:knowledge:sources`;

export async function getSources(slug: string): Promise<KnowledgeSource[]> {
  const raw = await kvGet(sourcesKey(slug));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.error(`[knowledge] failed to parse sources: ${slug}`);
    return [];
  }
}

/** 取り込み元を保存し、連結済みテキストを作り直す */
export async function putSources(slug: string, sources: KnowledgeSource[]): Promise<void> {
  await kvPipeline([['SET', sourcesKey(slug), JSON.stringify(sources)]], 'putSources');
  await saveKnowledge(slug, assembleKnowledge(sources), new Date().toISOString());
}

/** 1件だけ追加・差し替えする */
export async function upsertSource(slug: string, source: KnowledgeSource): Promise<void> {
  const sources = await getSources(slug);
  const i = sources.findIndex((s) => s.id === source.id);
  if (i >= 0) sources[i] = source;
  else sources.push(source);
  await putSources(slug, sources);
}

export async function removeSource(slug: string, id: string): Promise<boolean> {
  const sources = await getSources(slug);
  const next = sources.filter((s) => s.id !== id);
  if (next.length === sources.length) return false;
  await putSources(slug, next);
  return true;
}

/** 取り込み元のIDを作る（種別＋連番で読みやすくする） */
export function nextSourceId(sources: KnowledgeSource[], type: string): string {
  const used = sources.filter((s) => s.id.startsWith(`${type}-`)).length;
  return `${type}-${used + 1}`;
}
