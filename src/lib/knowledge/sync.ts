/**
 * 取り込み元を実際に読みに行く処理。
 *
 * Cron（1日1回）とCLIの両方から呼ぶ。1つの取り込み元が失敗しても
 * 他は続け、理由を lastError に残す（黙って古い知識のまま動くのを避ける）。
 */

import { TenantConfig } from '../tenant/types';
import { KnowledgeSource, needsRefresh } from './types';
import { getSources, putSources, nextSourceId } from './store';
import { crawlSite } from './crawl';
import { fetchGoogleDoc } from './gdoc';
import { fetchNotionBlogKnowledge } from './notion-source';

export interface SyncSourceResult {
  id: string;
  type: string;
  status: 'updated' | 'skipped' | 'failed';
  detail?: string;
  chars?: number;
}

/** 1件を取り直す。例外は投げず、結果として返す */
async function refreshSource(source: KnowledgeSource): Promise<SyncSourceResult> {
  try {
    let text = '';
    let detail = '';

    switch (source.type) {
      case 'site': {
        if (!source.url) throw new Error('URLが未設定です');
        const result = await crawlSite(source.url, { maxPages: source.maxPages ?? 15 });
        if (result.pages.length === 0) {
          throw new Error(`読めるページがありませんでした（${result.skipped.length}件スキップ）`);
        }
        text = result.text;
        detail = `${result.pages.length}ページ`;
        break;
      }
      case 'gdoc': {
        if (!source.url) throw new Error('URLが未設定です');
        text = await fetchGoogleDoc(source.url);
        break;
      }
      case 'notion': {
        if (!source.url) throw new Error('データベースIDが未設定です');
        text = await fetchNotionBlogKnowledge(source.url);
        break;
      }
      case 'text':
        // 手入力なので取り直す必要がない
        return { id: source.id, type: source.type, status: 'skipped', detail: '手入力' };
    }

    source.text = text;
    source.syncedAt = new Date().toISOString();
    delete source.lastError;

    return {
      id: source.id,
      type: source.type,
      status: 'updated',
      chars: text.length,
      ...(detail ? { detail } : {}),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    source.lastError = message;
    // 失敗しても前回の本文は残す（空になるとAIが何も答えられなくなるため）
    return { id: source.id, type: source.type, status: 'failed', detail: message };
  }
}

/**
 * テナントの取り込み元をまとめて更新する。
 * force が false のときは、更新間隔（既定7日）を過ぎたものだけ取り直す。
 */
export async function syncTenantKnowledge(
  tenant: TenantConfig,
  options: { force?: boolean; onlyId?: string } = {}
): Promise<SyncSourceResult[]> {
  const sources = await getSources(tenant.slug);

  // 旧設定（tenant.notionBlogDbId）しか無い場合は取り込み元として登録しておく
  if (tenant.notionBlogDbId && !sources.some((s) => s.type === 'notion')) {
    sources.push({
      id: nextSourceId(sources, 'notion'),
      type: 'notion',
      label: 'Notion（ブログ）',
      url: tenant.notionBlogDbId,
    });
  }

  if (sources.length === 0) return [];

  const results: SyncSourceResult[] = [];
  for (const source of sources) {
    if (options.onlyId && source.id !== options.onlyId) continue;
    if (!options.force && !options.onlyId && !needsRefresh(source)) {
      results.push({ id: source.id, type: source.type, status: 'skipped', detail: '更新時期ではない' });
      continue;
    }
    results.push(await refreshSource(source));
  }

  // 連結済みテキストを作り直して保存する
  await putSources(tenant.slug, sources);
  return results;
}
