import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@notionhq/client';
import { getKnowledgeSyncedAt, saveKnowledge } from '@/lib/kv';
import { listTenantSlugs, getTenant } from '@/lib/tenant/store';
import { TenantConfig } from '@/lib/tenant/types';

// notion-to-md を使わず Client を直接生成（バンドル問題を回避）
const notion = new Client({ auth: process.env.NOTION_API_KEY });

interface SyncResult {
  tenant: string;
  synced: boolean;
  reason?: string;
  blogCount?: number;
  latestEditTime?: string;
}

/** 1テナント分の同期。notionBlogDbId を持たないテナントはスキップする */
async function syncTenant(tenant: TenantConfig): Promise<SyncResult> {
  const blogDbId = tenant.notionBlogDbId;
  if (!blogDbId) {
    return { tenant: tenant.slug, synced: false, reason: 'No notionBlogDbId configured' };
  }

  // ── 1. 最終編集時刻を取得（変更検知）────────────────────────────
  const latestRes = await notion.databases.query({
    database_id: blogDbId,
    filter: { property: 'Status', select: { equals: 'Published' } },
    sorts: [{ timestamp: 'last_edited_time', direction: 'descending' }],
    page_size: 1,
  });

  const latestEditTime =
    (latestRes.results[0] as any)?.last_edited_time ?? new Date().toISOString();

  // 前回の同期時刻と比較
  const lastSyncedAt = await getKnowledgeSyncedAt(tenant.slug);
  if (lastSyncedAt && lastSyncedAt >= latestEditTime) {
    return {
      tenant: tenant.slug,
      synced: false,
      reason: 'No changes detected',
      latestEditTime,
    };
  }

  // ── 2. 全ブログ記事を取得────────────────────────────────────────
  const allBlogRes = await notion.databases.query({
    database_id: blogDbId,
    filter: { property: 'Status', select: { equals: 'Published' } },
    sorts: [{ property: 'Date', direction: 'descending' }],
  });

  // ── 3. 知識テキストを構築────────────────────────────────────────
  const lines: string[] = ['### 最新ブログ記事'];

  for (const page of allBlogRes.results) {
    const p = page as any;
    const title = p.properties?.Title?.title?.[0]?.plain_text ?? '';
    const excerpt = p.properties?.Excerpt?.rich_text?.[0]?.plain_text ?? '';
    const date = p.properties?.Date?.date?.start ?? '';
    const category = p.properties?.Category?.select?.name ?? '';
    if (title) {
      lines.push(`- 【${date}】${title}（カテゴリ: ${category}）`);
      if (excerpt) lines.push(`  概要: ${excerpt}`);
    }
  }

  // ── 4. KVに保存（テナントごとのキー）──────────────────────────
  await saveKnowledge(tenant.slug, lines.join('\n'), latestEditTime);

  return {
    tenant: tenant.slug,
    synced: true,
    latestEditTime,
    blogCount: allBlogRes.results.length,
  };
}

/**
 * Notion → KV 知識同期エンドポイント
 *
 * Vercel Cron から1日1回呼び出される。
 * 登録済みの全テナントを順に見て、Notion連携が設定されているものだけ同期する。
 * 1社の失敗で他社の同期が止まらないように、テナントごとに例外を捕まえる。
 *
 * 認証: Authorization: Bearer CRON_SECRET
 * 任意: ?tenant=slug で1社だけ同期できる（手動実行用）
 */
export async function GET(req: NextRequest) {
  // 認証チェック（CRON_SECRET は必須。未設定の場合は設定エラーとして拒否）
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('[sync-knowledge] CRON_SECRET is not configured');
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const only = new URL(req.url).searchParams.get('tenant');
  const slugs = only ? [only] : await listTenantSlugs();

  const results: SyncResult[] = [];
  for (const slug of slugs) {
    const tenant = await getTenant(slug);
    if (!tenant) {
      results.push({ tenant: slug, synced: false, reason: 'Tenant not found' });
      continue;
    }
    try {
      results.push(await syncTenant(tenant));
    } catch (err) {
      console.error(`[sync-knowledge] ${slug} failed:`, err);
      results.push({ tenant: slug, synced: false, reason: 'Sync failed' });
    }
  }

  return NextResponse.json({
    syncedCount: results.filter((r) => r.synced).length,
    results,
  });
}
