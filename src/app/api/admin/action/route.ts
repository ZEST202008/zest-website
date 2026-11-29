import { NextRequest, NextResponse } from 'next/server';
import { isLoggedIn } from '@/lib/admin/auth';
import { getTenant, saveTenant } from '@/lib/tenant/store';
import { syncTenantKnowledge } from '@/lib/knowledge/sync';

/**
 * 管理コンソールからの操作。
 *
 * 設定の書き換え（色・通知先・プロフィール）はCLIに任せ、ここでは
 * 「日々の運用で押したくなるもの」だけに絞っている。取り違えると影響が
 * 大きい操作を画面から減らすため。完全削除（purge）も画面には出さない。
 */
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  if (!(await isLoggedIn())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { action, slug } = await req.json();
  const tenant = await getTenant(String(slug ?? ''));
  if (!tenant) {
    return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
  }

  switch (action) {
    case 'sync': {
      const results = await syncTenantKnowledge(tenant, { force: true });
      return NextResponse.json({ ok: true, results });
    }
    case 'suspend': {
      tenant.isActive = false;
      tenant.suspendedAt = tenant.suspendedAt ?? new Date().toISOString();
      await saveTenant(tenant);
      return NextResponse.json({ ok: true });
    }
    case 'resume': {
      tenant.isActive = true;
      delete tenant.suspendedAt;
      await saveTenant(tenant);
      return NextResponse.json({ ok: true });
    }
    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
}
