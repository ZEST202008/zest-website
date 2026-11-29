import { NextRequest, NextResponse } from 'next/server';
import { isLoggedIn } from '@/lib/admin/auth';
import { getTenant } from '@/lib/tenant/store';
import { runManageAction, createTenant } from '@/lib/tenant/manage';

/**
 * 管理コンソールからの操作。
 *
 * 判断は lib/tenant/manage に寄せ、ここは「ログイン済みか」と
 * 「どのテナントか」だけを見る。クライアント画面側と同じ経路を通るので、
 * 片方だけ直して食い違うことがない。
 *
 * 完全削除（purge）だけは画面に出していない。取り違えたときに
 * 取り返しがつかないため、CLIで slug の再入力を求める形のままにしている。
 */
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  if (!(await isLoggedIn())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? '');

  // 新規作成だけはテナントがまだ無い
  if (action === 'tenant.create') {
    const result = await createTenant(body);
    return result.ok
      ? NextResponse.json({ ok: true, message: result.message, ...(result.data as object) })
      : NextResponse.json({ error: result.error }, { status: result.status });
  }

  const tenant = await getTenant(String(body.slug ?? ''));
  if (!tenant) {
    return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
  }

  // 旧い画面からの呼び出し（action: 'sync'）も受ける
  const normalized = action === 'sync' ? 'source.sync' : action;

  const result = await runManageAction(normalized, body, {
    tenant,
    scope: 'zest',
    canManageMembers: true,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, ...(result.errors ? { errors: result.errors } : {}) },
      { status: result.status }
    );
  }
  return NextResponse.json({ ok: true, message: result.message, results: result.data });
}
