import { NextRequest, NextResponse } from 'next/server';
import { listTenantSlugs, getTenant } from '@/lib/tenant/store';
import { syncTenantKnowledge } from '@/lib/knowledge/sync';

/**
 * 知識の同期エンドポイント（Vercel Cron から1日1回）。
 *
 * テナントごとに取り込み元（サイト・Googleドキュメント・Notion）を見て、
 * 更新間隔を過ぎたものだけ取り直す。1社・1取り込み元の失敗で全体を止めない。
 *
 * 認証: Authorization: Bearer CRON_SECRET
 * 任意: ?tenant=slug で1社だけ、?source=id で1つだけ、?force=1 で間隔を無視して取り直す
 *
 * クロールは相手サーバーへの外部アクセスを伴うため、実行時間を長めに取る。
 */
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('[sync-knowledge] CRON_SECRET is not configured');
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }
  if (req.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const only = searchParams.get('tenant');
  const force = searchParams.get('force') === '1';
  const onlyId = searchParams.get('source') ?? undefined;

  const slugs = only ? [only] : await listTenantSlugs();
  const results: Record<string, unknown>[] = [];

  for (const slug of slugs) {
    const tenant = await getTenant(slug);
    if (!tenant) {
      results.push({ tenant: slug, error: 'Tenant not found' });
      continue;
    }
    try {
      const sources = await syncTenantKnowledge(tenant, {
        force,
        ...(onlyId ? { onlyId } : {}),
      });
      results.push({ tenant: slug, sources });
    } catch (err) {
      console.error(`[sync-knowledge] ${slug} failed:`, err);
      results.push({ tenant: slug, error: 'Sync failed' });
    }
  }

  const updated = results.reduce(
    (n, r) =>
      n + ((r.sources as { status: string }[] | undefined)?.filter((s) => s.status === 'updated').length ?? 0),
    0
  );

  return NextResponse.json({ updatedSourceCount: updated, results });
}
