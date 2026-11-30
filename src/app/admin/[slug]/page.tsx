import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLoggedIn, isAdminConfigured } from '@/lib/admin/auth';
import { getTenant, DEFAULT_TENANT_SLUG } from '@/lib/tenant/store';
import { getNotifyStatus } from '@/lib/notify/status';
import { getSources } from '@/lib/knowledge/store';
import { getRevisions } from '@/lib/knowledge/history';
import { resolveTargets } from '@/lib/notify';
import { getMembers } from '@/lib/client-auth/members';
import { fieldsFor, currentValue } from '@/lib/tenant/fields';
import { CORRECTION_SOURCE_ID, CORRECTION_SOURCE_LABEL } from '@/lib/knowledge/types';
import SettingsForm from '@/components/console/SettingsForm';
import ChannelManager from '@/components/console/ChannelManager';
import SourceManager from '@/components/console/SourceManager';
import MemberManager from '@/components/console/MemberManager';
import FactEditor from '@/components/console/FactEditor';
import History from '@/components/console/History';
import Actions from '../Actions';

/**
 * テナント1社の詳細と編集。
 *
 * 設定の変更はすべてこの画面から行える。CLIは残してあるが、
 * 本番KVの認証情報を手元に落とさないと使えないので、日常の運用はこちら。
 * 完全削除（purge）だけは取り違えたときに戻せないため、画面には出さない。
 */
export const metadata: Metadata = {
  title: 'テナント詳細',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const ENDPOINT = '/api/admin/action';
const KNOWLEDGE_ENDPOINT = '/api/admin/knowledge';

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 mb-4">
      <h2 className="text-sm font-black text-slate-900 mb-1">{title}</h2>
      {note && <p className="text-xs text-slate-500 mb-3 leading-relaxed">{note}</p>}
      <div className={note ? '' : 'mt-3'}>{children}</div>
    </section>
  );
}

export default async function TenantDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isAdminConfigured() || !(await isLoggedIn())) notFound();

  // 直後の再読み込みで自分の保存が見えるよう、キャッシュを使わず読み直す
  const tenant = await getTenant(slug, { fresh: true });
  if (!tenant) notFound();

  const [status, sources, members, revisions] = await Promise.all([
    getNotifyStatus(slug),
    getSources(slug),
    getMembers(slug),
    getRevisions(slug),
  ]);

  const channels = resolveTargets(tenant);
  const appUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';
  const fields = fieldsFor('zest');
  const values = Object.fromEntries(fields.map((f) => [f.key, currentValue(tenant, f.key)]));
  const corrections = sources.find((s) => s.id === CORRECTION_SOURCE_ID)?.text ?? '';
  const isSelf = tenant.slug === DEFAULT_TENANT_SLUG;

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin" className="text-xs text-slate-500 no-underline hover:underline">
          ← 一覧へ
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2 mb-6">
          <div>
            <h1 className="text-lg font-black text-slate-900">{tenant.companyName}</h1>
            <p className="text-xs text-slate-400">{tenant.slug}</p>
          </div>
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded-full ${
              tenant.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {tenant.isActive ? '稼働中' : '停止中'}
          </span>
        </div>

        <Section
          title="埋め込みタグ"
          note="導入企業のサイトの </body> 直前に貼ってもらう1行です。"
        >
          <code className="block break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            {`<script src="${appUrl}/embed/${tenant.slug}/widget.js" async></script>`}
          </code>
        </Section>

        <Section title="設定">
          <SettingsForm endpoint={ENDPOINT} slug={slug} fields={fields} values={values} />
        </Section>

        <Section
          title="会社情報"
          note={
            isSelf && !tenant.profile
              ? 'ZEST自身の会社情報はコード側（zest-profile.ts）に書かれていて、AIはそれを使って答えています。ここに入力すると、以降はこちらが優先されます。'
              : 'AIが答えるときの土台で、事実の正本。取り込み元と食い違ったらこちらが優先される。'
          }
        >
          <FactEditor
            endpoint={KNOWLEDGE_ENDPOINT}
            slug={slug}
            action="profile"
            initial={tenant.profile ?? ''}
            label="会社情報"
            hint=""
            canEdit
            rows={16}
          />
        </Section>

        <Section
          title={CORRECTION_SOURCE_LABEL}
          note="会社情報に入れにくい細かい訂正や補足。あとからの言い直しとして、会社情報より強く効く。"
        >
          <FactEditor
            endpoint={KNOWLEDGE_ENDPOINT}
            slug={slug}
            action="corrections"
            initial={corrections}
            label={CORRECTION_SOURCE_LABEL}
            hint=""
            canEdit
            rows={8}
          />
        </Section>

        <Section title={`通知先（${channels.length}件）`}>
          <ChannelManager endpoint={ENDPOINT} slug={slug} channels={channels} canEdit />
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

        <Section
          title="知識の取り込み元"
          note="参考として読む情報。正本は上の会社情報で、食い違ったらそちらが優先される。"
        >
          <SourceManager endpoint={ENDPOINT} slug={slug} sources={sources} canEdit />
        </Section>

        <Section
          title={`クライアント画面の担当者（${members.length}名）`}
          note={`この人たちが ${appUrl}/client にログインできます。`}
        >
          <MemberManager
            endpoint={ENDPOINT}
            slug={slug}
            members={members}
            canEdit
            appUrl={appUrl}
          />
        </Section>

        <Section title={`編集の記録（${revisions.length}件）`}>
          <History endpoint={KNOWLEDGE_ENDPOINT} slug={slug} revisions={revisions} canEdit />
        </Section>

        <Section
          title="停止・再開"
          note="停止するとチャットが応答しなくなり、埋め込み先でもウィジェットが出なくなります。データは残ります。完全削除は画面に出していません（CLIから行います）。"
        >
          <Actions slug={tenant.slug} isActive={tenant.isActive} showSync={false} />
        </Section>
      </div>
    </div>
  );
}
