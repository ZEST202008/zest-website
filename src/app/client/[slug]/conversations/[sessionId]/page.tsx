import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/client-auth/guard';
import { getSession } from '@/lib/kv';
import { Shell, Card, TopBar } from '../../../shell';
import CorrectionForm from './CorrectionForm';

/**
 * 会話1件。
 *
 * ここから訂正を足せることが、この画面を持つ意味の中心。
 * 「間違えた回答」と「直す場所」が同じ画面にある状態を作っている。
 */
export const metadata: Metadata = {
  title: '会話の内容',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function jst(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ slug: string; sessionId: string }>;
}) {
  const { slug, sessionId } = await params;
  const ctx = await requireClient(slug);
  if (!ctx) notFound();

  const session = await getSession(slug, sessionId);
  if (!session) notFound();

  const { tenant, member, canEdit } = ctx;
  const contact = [
    session.contactInfo?.company,
    session.contactInfo?.name,
    session.contactInfo?.email,
  ].filter(Boolean);

  return (
    <Shell>
      <TopBar
        companyName={tenant.companyName}
        slug={slug}
        email={member.email}
        back={{ href: `/client/${slug}`, label: '会話一覧へ' }}
      />

      <Card title={`${jst(session.createdAt)} の会話`}>
        {contact.length > 0 ? (
          <p className="text-sm text-slate-800 mb-2">{contact.join(' / ')}</p>
        ) : (
          <p className="text-sm text-slate-500 mb-2">連絡先の聞き取りはありません</p>
        )}
        {session.escalated && (
          <p className="text-xs font-bold text-orange-600">担当者への引き継ぎあり</p>
        )}
      </Card>

      <Card title="やり取り">
        <ul className="space-y-3">
          {session.messages.map((m, i) => (
            <li key={i}>
              <p className="text-[10px] font-bold text-slate-400 mb-0.5">
                {m.role === 'user' ? 'お問い合わせ' : 'AI'}
              </p>
              <p
                className={`whitespace-pre-wrap text-sm leading-relaxed rounded-lg px-3 py-2 ${
                  m.role === 'user' ? 'bg-slate-100 text-slate-800' : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                {m.content}
              </p>
            </li>
          ))}
        </ul>

        {(session.staffMessages.length > 0 || session.visitorMessages.length > 0) && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500 mb-2">引き継ぎ後のやり取り</p>
            <ul className="space-y-2">
              {session.staffMessages.map((m, i) => (
                <li key={`s-${i}`} className="text-sm">
                  <span className="text-xs text-slate-400">{jst(m.sentAt)} 担当者</span>
                  <p className="whitespace-pre-wrap text-slate-700">{m.content}</p>
                </li>
              ))}
              {session.visitorMessages.map((m, i) => (
                <li key={`v-${i}`} className="text-sm">
                  <span className="text-xs text-slate-400">{jst(m.sentAt)} お客様</span>
                  <p className="whitespace-pre-wrap text-slate-700">{m.content}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {canEdit && (
        <Card title="AIの答えを直す">
          <CorrectionForm slug={slug} sessionId={sessionId} />
        </Card>
      )}
    </Shell>
  );
}
