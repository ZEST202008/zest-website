import type { Metadata } from 'next';
import Link from 'next/link';
import { isLoggedIn, isAdminConfigured } from '@/lib/admin/auth';
import { listTenantSlugs, getTenant, DEFAULT_TENANT_SLUG } from '@/lib/tenant/store';
import { getNotifyStatus } from '@/lib/notify/status';
import { getSources } from '@/lib/knowledge/store';
import { needsRefresh } from '@/lib/knowledge/types';
import LoginForm from './LoginForm';
import Actions from './Actions';
import NewTenant from './NewTenant';

/**
 * テナントの運用状況を見る画面。
 *
 * 設定の書き換えはCLIに任せ、ここは「様子がおかしいテナントに気づく」ことに絞る。
 * 通知が失敗したまま・知識が古いまま、は放っておくと誰も気づかないため。
 */
export const metadata: Metadata = {
  title: 'テナント管理',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-4xl">{children}</div>
    </div>
  );
}

export default async function AdminPage() {
  if (!isAdminConfigured()) {
    return (
      <Shell>
        <p className="text-sm text-slate-600">
          管理コンソールは無効です（環境変数 <code>ADMIN_PASSWORD</code> が未設定）。
        </p>
      </Shell>
    );
  }

  if (!(await isLoggedIn())) {
    return (
      <Shell>
        <h1 className="text-lg font-black text-slate-900 mb-6">テナント管理</h1>
        <LoginForm />
      </Shell>
    );
  }

  const slugs = await listTenantSlugs();
  const rows = await Promise.all(
    slugs.map(async (slug) => {
      const tenant = await getTenant(slug);
      if (!tenant) return null;
      const [status, sources] = await Promise.all([getNotifyStatus(slug), getSources(slug)]);
      return {
        tenant,
        failing: status?.failing ?? [],
        sources,
        stale: sources.filter((s) => s.type !== 'text' && needsRefresh(s)).length,
        errored: sources.filter((s) => s.lastError).length,
      };
    })
  );

  const tenants = rows.filter((r): r is NonNullable<typeof r> => r !== null);
  const needsAttention = tenants.filter((t) => t.failing.length || t.errored);

  return (
    <Shell>
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="text-lg font-black text-slate-900">テナント管理</h1>
        <span className="text-xs text-slate-500">{tenants.length}社</span>
      </div>

      {needsAttention.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-sm font-bold text-amber-900 mb-1">確認が必要なテナント</p>
          <ul className="text-sm text-amber-900 space-y-0.5">
            {needsAttention.map((t) => (
              <li key={t.tenant.slug}>
                {t.tenant.companyName}：
                {t.failing.length > 0 && `通知が${t.failing.length}件失敗 `}
                {t.errored > 0 && `取り込みが${t.errored}件失敗`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        {tenants.map(({ tenant, failing, sources, stale, errored }) => (
          <div key={tenant.slug} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <Link
                  href={`/admin/${tenant.slug}`}
                  className="text-base font-bold text-slate-900 no-underline hover:underline"
                >
                  {tenant.companyName}
                </Link>
                <span className="ml-2 text-xs text-slate-400">{tenant.slug}</span>
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  tenant.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {tenant.isActive ? '稼働中' : '停止中'}
              </span>
            </div>

            <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mb-3">
              <div>
                <dt className="text-slate-400">会社情報</dt>
                <dd className="text-slate-800 font-bold">
                  {tenant.profile
                    ? `${tenant.profile.length}文字`
                    : tenant.slug === DEFAULT_TENANT_SLUG
                      ? 'コード側の既定'
                      : '未設定'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">取り込み元</dt>
                <dd className="text-slate-800 font-bold">
                  {sources.length}件{errored > 0 && <span className="text-red-600">／失敗{errored}</span>}
                  {stale > 0 && <span className="text-amber-600">／要更新{stale}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">通知</dt>
                <dd className="text-slate-800 font-bold">
                  {failing.length > 0 ? (
                    <span className="text-red-600">失敗{failing.length}件</span>
                  ) : (
                    '正常'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">プラン</dt>
                <dd className="text-slate-800 font-bold">{tenant.plan ?? '—'}</dd>
              </div>
            </dl>

            <Actions slug={tenant.slug} isActive={tenant.isActive} />
          </div>
        ))}
      </div>

      <div className="mt-6">
        <NewTenant />
      </div>

      <p className="mt-8 text-xs text-slate-500 leading-relaxed">
        設定の変更は各社の詳細画面から行えます。完全削除（purge）だけは、取り違えたときに
        戻せないため画面に出していません（<code>scripts/tenant.mjs</code> から行います）。
      </p>
    </Shell>
  );
}
