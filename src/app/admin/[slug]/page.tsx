import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLoggedIn, isAdminConfigured } from '@/lib/admin/auth';
import { getTenant } from '@/lib/tenant/store';
import { getNotifyStatus } from '@/lib/notify/status';
import { getSources } from '@/lib/knowledge/store';
import { resolveTargets } from '@/lib/notify';
import { getMembers } from '@/lib/client-auth/members';
import { getRevisions } from '@/lib/knowledge/history';
import Actions from '../Actions';

export const metadata: Metadata = {
  title: 'テナント詳細',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-2 border-b border-slate-100 last:border-0">
      <dt className="w-40 flex-shrink-0 text-xs text-slate-500 pt-0.5">{label}</dt>
      <dd className="text-sm text-slate-800 break-all">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 mb-4">
      <h2 className="text-sm font-black text-slate-900 mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default async function TenantDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isAdminConfigured() || !(await isLoggedIn())) notFound();

  const tenant = await getTenant(slug);
  if (!tenant) notFound();

  const [status, sources, members, revisions] = await Promise.all([
    getNotifyStatus(slug),
    getSources(slug),
    getMembers(slug),
    getRevisions(slug),
  ]);
  const channels = resolveTargets(tenant);
  const appUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin" className="text-xs text-slate-500 no-underline hover:underline">
          ← 一覧へ
        </Link>
        <h1 className="text-lg font-black text-slate-900 mt-2 mb-1">{tenant.companyName}</h1>
        <p className="text-xs text-slate-400 mb-6">{tenant.slug}</p>

        <Section title="基本">
          <dl>
            <Row label="状態" value={tenant.isActive ? '稼働中' : `停止中（${tenant.suspendedAt ?? '—'}）`} />
            <Row label="表示名" value={tenant.displayName} />
            <Row label="挨拶" value={tenant.greeting} />
            <Row label="会社情報" value={tenant.profile ? `${tenant.profile.length}文字` : '未設定'} />
            <Row label="保持期間" value={`${tenant.sessionRetentionDays ?? 7}日`} />
            <Row
              label="埋め込みタグ"
              value={
                <code className="text-xs">{`<script src="${appUrl}/embed/${tenant.slug}/widget.js" async></script>`}</code>
              }
            />
            <Row
              label="許可サイト"
              value={tenant.allowedOrigins.length ? tenant.allowedOrigins.join(', ') : '未設定'}
            />
          </dl>
        </Section>

        <Section title="見た目">
          <dl>
            <Row label="アクセントカラー" value={tenant.brandColor ?? '（既定）'} />
            <Row label="ヘッダー色" value={tenant.headerColor ?? '（既定）'} />
            <Row label="アイコン" value={tenant.avatarUrl ?? '（なし＝丸ボタン）'} />
            <Row label="配色" value={tenant.colorScheme ?? 'light'} />
          </dl>
        </Section>

        <Section title={`通知先（${channels.length}件）`}>
          {channels.length === 0 && <p className="text-sm text-slate-500">未設定</p>}
          <ul className="space-y-1 text-sm">
            {channels.map((c, i) => (
              <li key={i} className="text-slate-800">
                <span className="font-bold">{c.type}</span>
                <span className="text-xs text-slate-500 ml-2">
                  {(c.events ?? ['escalation']).join(', ')}
                </span>
                {c.label && <span className="text-xs text-slate-400 ml-2">{c.label}</span>}
              </li>
            ))}
          </ul>

          {status && (
            <div className="mt-4 pt-3 border-t border-slate-100">
              <p className="text-xs text-slate-500 mb-1">
                直近の送信（{status.updatedAt.slice(0, 16).replace('T', ' ')}）
              </p>
              {Object.entries(status.lastByEvent).map(([event, records]) =>
                records.map((r, i) => (
                  <p key={`${event}-${i}`} className="text-xs">
                    <span className={r.ok ? 'text-emerald-600' : 'text-red-600'}>
                      {r.ok ? '✓' : '✗'}
                    </span>{' '}
                    <span className="text-slate-600">
                      {event} / {r.type}
                    </span>
                    {r.error && <span className="text-red-600 ml-1">— {r.error}</span>}
                  </p>
                ))
              )}
            </div>
          )}
        </Section>

        <Section title={`知識の取り込み元（${sources.length}件）`}>
          {sources.length === 0 && <p className="text-sm text-slate-500">未設定</p>}
          <ul className="space-y-2">
            {sources.map((s) => (
              <li key={s.id} className="text-sm">
                <span className="font-bold text-slate-800">{s.label}</span>
                <span className="text-xs text-slate-400 ml-2">{s.type}</span>
                <div className="text-xs text-slate-500">
                  {s.syncedAt ? `${s.syncedAt.slice(0, 16).replace('T', ' ')} 取得` : '未取得'}
                  {s.text && ` / ${s.text.length}文字`}
                </div>
                {s.lastError && <p className="text-xs text-red-600">⚠ {s.lastError}</p>}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={`クライアント画面の担当者（${members.length}名）`}>
          <dl className="mb-3">
            <Row
              label="運用プラン"
              value={
                tenant.servicePlan === 'self'
                  ? 'self（先方が自分で更新）'
                  : 'managed（伴走型・既定）'
              }
            />
            <Row
              label="先方の編集"
              value={
                tenant.clientCanEdit === false
                  ? 'off（ペンはZESTが持つ）'
                  : 'on（事実は先方が直せる）'
              }
            />
          </dl>

          {members.length === 0 ? (
            <p className="text-sm text-slate-500">
              まだ誰も入れません（<code>add-member</code> で登録）。
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {members.map((m) => (
                <li key={m.email} className="text-slate-800">
                  {m.email}
                  {m.name && <span className="text-slate-500 ml-1">（{m.name}）</span>}
                  <span className="text-xs text-slate-400 ml-2">
                    {m.role === 'viewer' ? '閲覧のみ' : '編集可'}
                    {m.disabled && '・無効'}
                  </span>
                  <span className="text-xs text-slate-400 ml-2">
                    {m.lastLoginAt
                      ? `最終ログイン ${m.lastLoginAt.slice(0, 16).replace('T', ' ')}`
                      : '未ログイン'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`編集の記録（${revisions.length}件）`}>
          {revisions.length === 0 ? (
            <p className="text-sm text-slate-500">まだ編集はありません。</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {revisions.slice(0, 10).map((r) => (
                <li key={r.id} className="text-slate-800">
                  <span className="text-xs text-slate-400">
                    {r.at.slice(0, 16).replace('T', ' ')}
                  </span>
                  <span className="font-bold ml-2">{r.label}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {r.editor.kind === 'zest' ? 'ZEST' : `先方：${r.editor.name}`}
                  </span>
                  <span className="text-xs text-slate-400 ml-2">
                    {r.before.length} → {r.afterChars}文字
                    {r.restoredFrom && '・戻した記録'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Actions slug={tenant.slug} isActive={tenant.isActive} />
      </div>
    </div>
  );
}
