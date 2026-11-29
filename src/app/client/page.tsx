import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isClientAuthConfigured, currentClientEmail } from '@/lib/client-auth/session';
import { listTenantsForEmail } from '@/lib/client-auth/members';
import { getTenant } from '@/lib/tenant/store';
import LoginForm from './LoginForm';
import { Shell, Card } from './shell';

/**
 * クライアント画面の入口。
 *
 * 未ログインならメールアドレスの入力、ログイン済みなら自分が入れる会社の一覧
 * （1社だけならそこへ直行）。Cookieに会社を焼き込まず毎回引き直すので、
 * 担当者一覧から外れた瞬間に入れなくなる。
 */
export const metadata: Metadata = {
  title: 'AIアシスタント管理',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  disabled: 'この画面は現在ご利用いただけません。',
  invalid: 'リンクが正しくありません。もう一度お試しください。',
  expired: 'リンクの有効期限が切れています（発行から15分・1回限り）。お手数ですが再度お送りします。',
};

export default async function ClientHome({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  if (!isClientAuthConfigured()) {
    return (
      <Shell>
        <p className="text-sm text-slate-600">
          この画面は現在ご利用いただけません（<code>CLIENT_AUTH_SECRET</code> が未設定）。
        </p>
      </Shell>
    );
  }

  const email = await currentClientEmail();

  if (!email) {
    return (
      <Shell>
        <h1 className="text-lg font-black text-slate-900 mb-1">AIアシスタント管理</h1>
        <p className="text-xs text-slate-500 mb-6">運営: 株式会社ZEST</p>
        {error && ERRORS[error] && (
          <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            {ERRORS[error]}
          </p>
        )}
        <LoginForm />
      </Shell>
    );
  }

  const slugs = await listTenantsForEmail(email);
  if (slugs.length === 1) redirect(`/client/${slugs[0]}`);

  if (slugs.length === 0) {
    return (
      <Shell>
        <h1 className="text-lg font-black text-slate-900 mb-6">AIアシスタント管理</h1>
        <Card>
          <p className="text-sm text-slate-600 leading-relaxed">
            {email} に紐づく会社が見つかりませんでした。
            <br />
            ご担当者の登録が外れている可能性があります。ZESTへご連絡ください。
          </p>
        </Card>
      </Shell>
    );
  }

  const tenants = (await Promise.all(slugs.map((slug) => getTenant(slug)))).filter(
    (t): t is NonNullable<typeof t> => t !== null
  );

  return (
    <Shell>
      <h1 className="text-lg font-black text-slate-900 mb-1">AIアシスタント管理</h1>
      <p className="text-xs text-slate-400 mb-6">{email}</p>
      <div className="space-y-2">
        {tenants.map((t) => (
          <Link
            key={t.slug}
            href={`/client/${t.slug}`}
            className="block rounded-xl border border-slate-200 bg-white p-4 no-underline hover:border-slate-400"
          >
            <span className="text-sm font-bold text-slate-900">{t.companyName}</span>
            <span className="ml-2 text-xs text-slate-400">{t.slug}</span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
