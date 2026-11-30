import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/client-auth/guard';
import { getSources } from '@/lib/knowledge/store';
import { getMembers } from '@/lib/client-auth/members';
import { getNotifyStatus } from '@/lib/notify/status';
import { resolveTargets } from '@/lib/notify';
import { fieldsFor, currentValue } from '@/lib/tenant/fields';
import { Shell, Card, TopBar } from '../../shell';
import SettingsForm from '@/components/console/SettingsForm';
import ChannelManager from '@/components/console/ChannelManager';
import SourceManager from '@/components/console/SourceManager';
import MemberManager from '@/components/console/MemberManager';

/**
 * 導入先が自分で設定を変える画面。
 *
 * 出している項目は lib/tenant/fields で scope に 'client' が入っているものだけ。
 * AIの振る舞い（口調・引き継ぎ条件）と契約まわりはここには出ない。
 * 先方が判断できる領域ではないので、見せても困らせるだけのため。
 */
export const metadata: Metadata = {
  title: '設定',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const ENDPOINT = '/api/client/manage';

export default async function ClientSettings({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireClient(slug);
  if (!ctx) notFound();

  const { tenant, member, canEdit, canManageMembers } = ctx;
  const [sources, members, status] = await Promise.all([
    getSources(slug),
    getMembers(slug),
    getNotifyStatus(slug),
  ]);

  const fields = fieldsFor('client');
  const values = Object.fromEntries(fields.map((f) => [f.key, currentValue(tenant, f.key)]));
  const channels = resolveTargets(tenant);
  const readOnly = member.role === 'viewer';
  const appUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

  return (
    <Shell>
      <TopBar
        companyName={tenant.companyName}
        slug={slug}
        email={member.email}
        back={{ href: `/client/${slug}`, label: '会話一覧へ' }}
      />

      {readOnly && (
        <p className="mb-4 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
          閲覧のみの権限です。変更が必要な場合は、御社の管理者またはZESTへご連絡ください。
        </p>
      )}

      <Card title="チャットの設定">
        <SettingsForm
          endpoint={ENDPOINT}
          slug={slug}
          fields={fields}
          values={values}
          readOnly={readOnly}
        />
      </Card>

      <Card title={`通知先（${channels.length}件）`}>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          お問い合わせが入ったときの連絡先です。Slack・Teams・メールなどを何件でも設定できます。
        </p>
        <ChannelManager
          endpoint={ENDPOINT}
          slug={slug}
          channels={channels}
          canEdit={!readOnly}
        />
        {status?.failing && status.failing.length > 0 && (
          <p className="mt-3 text-xs text-red-600">
            {status.failing.length}件の通知先に届いていません。設定をご確認ください。
          </p>
        )}
      </Card>

      <Card title="知識の取り込み元">
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          AIが参考として読む情報です。サイトやGoogleドキュメントを指定すると、定期的に読み直します。
          事実の正本は「情報」の会社情報欄で、食い違った場合はそちらが優先されます。
        </p>
        <SourceManager endpoint={ENDPOINT} slug={slug} sources={sources} canEdit={canEdit} />
        {!canEdit && !readOnly && (
          <p className="mt-3 text-xs text-slate-500">
            現在の契約では、取り込み元の変更はZESTが行います。
          </p>
        )}
      </Card>

      <Card title={`ログインできる人（${members.length}名）`}>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          この画面を見られる御社のメンバーです。パスワードはなく、登録したアドレスに
          ログイン用のリンクが届きます。
        </p>
        <MemberManager
          endpoint={ENDPOINT}
          slug={slug}
          members={members}
          canEdit={canManageMembers}
          appUrl={appUrl}
        />
        {!canManageMembers && (
          <p className="mt-3 text-xs text-slate-500">
            担当者の追加・削除は、管理者の権限を持つ方のみ行えます。
          </p>
        )}
      </Card>
    </Shell>
  );
}
