import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/client-auth/guard';
import { listRecentSessions } from '@/lib/kv';
import { getSources } from '@/lib/knowledge/store';
import { needsRefresh } from '@/lib/knowledge/types';
import { getRevisions } from '@/lib/knowledge/history';
import { Shell, Card, TopBar } from '../shell';

/**
 * 先方が毎日開く画面。
 *
 * 置き方の順番にそのまま意味がある。先方がまず見たいのは会話であって、
 * 知識の編集ではない。会話を見て「ここが違う」と気づいた流れで直せるように、
 * 会話を上に、知識を下に置いている。
 */
export const metadata: Metadata = {
  title: 'AIアシスタント管理',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function jstTime(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default async function ClientDashboard({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireClient(slug);
  if (!ctx) notFound();

  const { tenant, member } = ctx;
  const [sessions, sources, revisions] = await Promise.all([
    listRecentSessions(slug, 30),
    getSources(slug),
    getRevisions(slug),
  ]);

  const escalated = sessions.filter((s) => s.escalated);
  const stale = sources.filter((s) => s.type !== 'text' && needsRefresh(s));
  const errored = sources.filter((s) => s.lastError);
  const retention = tenant.sessionRetentionDays ?? 7;

  return (
    <Shell>
      <TopBar companyName={tenant.companyName} slug={slug} email={member.email} />

      {!tenant.isActive && (
        <p className="mb-4 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
          現在チャットは停止中です。
        </p>
      )}

      <Card
        title={`会話（直近${retention}日・${sessions.length}件）`}
        action={
          escalated.length > 0 ? (
            <span className="text-xs font-bold text-orange-600">
              担当者対応 {escalated.length}件
            </span>
          ) : null
        }
      >
        {sessions.length === 0 ? (
          <p className="text-sm text-slate-500">まだ会話がありません。</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => {
              const firstAsk = s.messages.find((m) => m.role === 'user')?.content ?? '';
              const contact = [s.contactInfo?.company, s.contactInfo?.name]
                .filter(Boolean)
                .join(' / ');
              return (
                <li key={s.sessionId} className="py-2.5">
                  <Link
                    href={`/client/${slug}/conversations/${s.sessionId}`}
                    className="block no-underline group"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-slate-400 shrink-0">
                        {jstTime(s.createdAt)}
                      </span>
                      {s.escalated && (
                        <span className="text-[10px] font-bold text-orange-600 shrink-0">
                          担当者対応
                        </span>
                      )}
                      {contact && (
                        <span className="text-xs font-bold text-slate-700 truncate">{contact}</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 group-hover:underline line-clamp-2">
                      {firstAsk || '（内容なし）'}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-400">
          会話は{retention}日で自動的に消えます。残したい内容は別途保存してください。
        </p>
      </Card>

      <Card
        title="AIが見ている情報"
        action={
          <Link
            href={`/client/${slug}/knowledge`}
            className="text-xs font-bold text-slate-700 no-underline hover:underline"
          >
            {ctx.canEdit ? '編集する →' : '内容を見る →'}
          </Link>
        }
      >
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          <div>
            <dt className="text-slate-400">会社情報</dt>
            <dd className="text-slate-800 font-bold">
              {tenant.profile ? `${tenant.profile.length}文字` : '未設定'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">取り込み元</dt>
            <dd className="text-slate-800 font-bold">
              {sources.length}件
              {errored.length > 0 && <span className="text-red-600">／失敗{errored.length}</span>}
              {stale.length > 0 && <span className="text-amber-600">／要更新{stale.length}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">最後の編集</dt>
            <dd className="text-slate-800 font-bold">
              {revisions[0] ? jstTime(revisions[0].at) : '—'}
            </dd>
          </div>
        </dl>

        {errored.length > 0 && (
          <p className="mt-3 text-xs text-red-600">
            {errored.map((s) => s.label).join('・')}が読み込めていません。ZESTで確認します。
          </p>
        )}
      </Card>

      <Card
        title="設定"
        action={
          <Link
            href={`/client/${slug}/settings`}
            className="text-xs font-bold text-slate-700 no-underline hover:underline"
          >
            開く →
          </Link>
        }
      >
        <p className="text-xs text-slate-500 leading-relaxed">
          チャットの見た目・表示名、お問い合わせの通知先、知識の取り込み元、
          この画面にログインできる人を変更できます。
        </p>
      </Card>

      <p className="text-xs text-slate-400 leading-relaxed">
        {tenant.servicePlan === 'self'
          ? '会社情報の更新はお客様ご自身で行っていただく契約です。AIの振る舞い（口調・担当者への引き継ぎ条件）はZESTが設計しています。'
          : '会社情報はお客様とZESTのどちらからでも更新できます。AIの振る舞い（口調・担当者への引き継ぎ条件）はZESTが設計し、会話を定期的に確認しています。'}
      </p>
    </Shell>
  );
}
