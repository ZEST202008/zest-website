import { NextRequest, NextResponse } from 'next/server';
import { getDailySessionIds, getSession, getJstDateKey, isKvConfigured, ChatSession } from '@/lib/kv';
import { notifyDigest } from '@/lib/notify';
import { listTenantSlugs, getTenant } from '@/lib/tenant/store';

/**
 * 前日分の全チャットログをまとめてSlackのログ専用チャンネルへ投稿する。
 *
 * Vercel Cronから1日1回（07:00 JST）呼び出され、登録済みの全テナントを処理する。
 * 投稿先はテナントごとのWebhook。1社の失敗で他社が止まらないようにしている。
 *
 * 認証: Authorization: Bearer CRON_SECRET
 * 任意: ?tenant=slug で1社だけ、?date=YYYY-MM-DD で日付指定（手動実行用）
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('[chat-digest] CRON_SECRET is not configured');
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isKvConfigured()) {
    return NextResponse.json({ error: 'KV is not configured' }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const only = searchParams.get('tenant');
  // 実行時刻(07:00 JST)から見て「前日」のJST日付をダイジェスト対象にする
  const dateKey =
    searchParams.get('date') ?? getJstDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));

  const slugs = only ? [only] : await listTenantSlugs();
  const results: { tenant: string; sent: boolean; sessionCount: number; reason?: string }[] = [];

  for (const slug of slugs) {
    try {
      const tenant = await getTenant(slug);
      if (!tenant) {
        results.push({ tenant: slug, sent: false, sessionCount: 0, reason: 'Tenant not found' });
        continue;
      }

      const sessionIds = await getDailySessionIds(slug, dateKey);
      if (sessionIds.length === 0) {
        results.push({ tenant: slug, sent: false, sessionCount: 0, reason: 'No sessions' });
        continue;
      }

      const sessions = (
        await Promise.all(sessionIds.map((id) => getSession(slug, id)))
      ).filter((s): s is ChatSession => s !== null);

      // 会話開始時刻順に並べる
      sessions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const delivered = await notifyDigest({ tenant, dateKey, sessions });
      results.push({
        tenant: slug,
        sent: delivered.some((d) => d.ok),
        sessionCount: sessions.length,
        ...(delivered.length === 0 ? { reason: 'No digest target configured' } : {}),
      });
    } catch (err) {
      console.error(`[chat-digest] ${slug} failed:`, err);
      results.push({ tenant: slug, sent: false, sessionCount: 0, reason: 'Digest failed' });
    }
  }

  return NextResponse.json({ dateKey, results });
}
