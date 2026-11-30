import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/client-auth/guard';
import { getSources } from '@/lib/knowledge/store';
import { getRevisions } from '@/lib/knowledge/history';
import {
  assembleKnowledge,
  CORRECTION_SOURCE_ID,
  CORRECTION_SOURCE_LABEL,
} from '@/lib/knowledge/types';
import { Shell, Card, TopBar, PlainText } from '../../shell';
import FactEditor from '@/components/console/FactEditor';
import History from '@/components/console/History';

/**
 * 知識の編集画面。
 *
 * 【扱える範囲】
 * 事実（会社情報・訂正メモ）だけ。口調や担当者への引き継ぎ条件は出さない。
 * あれはZESTが設計して責任を持つ部分で、ここに混ぜると責任の所在が曖昧になる。
 *
 * 【なぜ2枚に分けているか】
 * 会社情報は「正本」で、訂正・補足は「あとから足す1枚」。会話を見て気づいた
 * ずれを本文に直接書き込むと、既にある記述を壊しやすい。足すほうが安全。
 */
export const metadata: Metadata = {
  title: 'AIが見ている情報',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function KnowledgePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireClient(slug);
  if (!ctx) notFound();

  const { tenant, member, canEdit } = ctx;
  const [sources, revisions] = await Promise.all([getSources(slug), getRevisions(slug)]);

  const corrections = sources.find((s) => s.id === CORRECTION_SOURCE_ID)?.text ?? '';
  const synced = sources.filter((s) => s.id !== CORRECTION_SOURCE_ID);
  const assembled = [tenant.profile ?? '', assembleKnowledge(sources)]
    .filter((t) => t.trim())
    .join('\n\n');

  return (
    <Shell>
      <TopBar
        companyName={tenant.companyName}
        slug={slug}
        email={member.email}
        back={{ href: `/client/${slug}`, label: '会話一覧へ' }}
      />

      {!canEdit && (
        <p className="mb-4 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
          {member.role === 'viewer'
            ? '閲覧のみの権限です。変更が必要な場合はご担当者またはZESTへご連絡ください。'
            : '現在の契約では、情報の更新はZESTが行います。変更のご依頼はZESTへご連絡ください。'}
        </p>
      )}

      <Card title="会社情報">
        <FactEditor
          endpoint="/api/client/knowledge"
          slug={slug}
          action="profile"
          initial={tenant.profile ?? ''}
          label="会社情報"
          hint="AIが答えるときの土台で、事実の正本です。サイトやドキュメントから自動で読み取った内容と食い違った場合は、こちらが優先されます。サービス内容・料金・営業時間など、お客様から聞かれることをそのまま書いてください。見出しや箇条書きの形式は問いません。"
          canEdit={canEdit}
          rows={16}
        />
      </Card>

      <Card title={CORRECTION_SOURCE_LABEL}>
        <FactEditor
          endpoint="/api/client/knowledge"
          slug={slug}
          action="corrections"
          initial={corrections}
          label={CORRECTION_SOURCE_LABEL}
          hint="会社情報の本文には入れにくい、細かい訂正やその時々の補足を足す場所です。ここに書いたことは会社情報よりも強く効きます（あとからの言い直しとして扱われます）。会話を見ていて「ここが違う」と気づいたときは、会話の画面からも足せます。"
          canEdit={canEdit}
          rows={10}
        />
      </Card>

      {synced.length > 0 && (
        <Card title="自動で読み込んでいるもの（参考）">
          <ul className="space-y-2">
            {synced.map((s) => (
              <li key={s.id} className="text-sm">
                <span className="font-bold text-slate-800">{s.label}</span>
                <span className="ml-2 text-xs text-slate-400">
                  {s.type === 'site' ? 'サイト' : s.type === 'gdoc' ? 'Googleドキュメント' : '手で書いたもの'}
                </span>
                <div className="text-xs text-slate-500">
                  {s.type === 'text'
                    ? '手で書いたもの（読み直しはありません）'
                    : s.syncedAt
                      ? `${s.syncedAt.slice(0, 16).replace('T', ' ')} 時点`
                      : 'まだ読み込めていません'}
                  {s.text && ` / ${s.text.length.toLocaleString()}文字`}
                </div>
                {s.lastError && (
                  <p className="text-xs text-red-600">読み込めていません。ZESTで確認します。</p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-400 leading-relaxed">
            これらは元の場所を直すと次の読み込みで反映されます。読み込む対象を増やしたい場合はZESTへご連絡ください。
          </p>
        </Card>
      )}

      <Card title="いまAIに渡している内容">
        <p className="text-xs text-slate-500 mb-2 leading-relaxed">
          上記をまとめたものが、そのままAIに渡っています（{assembled.length.toLocaleString()}文字）。
          ここに無いことは、AIは答えられません。
        </p>
        <PlainText text={assembled || '（まだ何も設定されていません）'} max={4000} />
      </Card>

      <Card title="編集の記録">
        <History endpoint="/api/client/knowledge" slug={slug} revisions={revisions} canEdit={canEdit} />
      </Card>
    </Shell>
  );
}
