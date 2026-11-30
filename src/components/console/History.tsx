'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Revision } from '@/lib/knowledge/history';

/**
 * 変更履歴。
 *
 * ここが「編集を開く」ための支え。間違いを防ぐ代わりに、戻せるようにしている。
 */
export default function History({
  endpoint,
  slug,
  revisions,
  canEdit,
}: {
  endpoint: string;
  slug: string;
  revisions: Revision[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');

  async function restore(revision: Revision) {
    if (
      !window.confirm(
        `${revision.label}を、この変更の前（${revision.at.slice(0, 16).replace('T', ' ')}時点）の状態に戻します。よろしいですか？`
      )
    ) {
      return;
    }
    setBusy(revision.id);
    setError('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, action: 'restore', revisionId: revision.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '戻せませんでした');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '戻せませんでした');
    } finally {
      setBusy('');
    }
  }

  if (revisions.length === 0) {
    return <p className="text-sm text-slate-500">まだ編集の記録はありません。</p>;
  }

  return (
    <>
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {revisions.map((r) => {
          const delta = r.afterChars - r.before.length;
          return (
            <li key={r.id} className="py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-xs">
                  <span className="text-slate-400">
                    {new Date(r.at).toLocaleString('ja-JP', {
                      timeZone: 'Asia/Tokyo',
                      month: 'numeric',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span className="ml-2 font-bold text-slate-800">{r.label}</span>
                  <span className="ml-2 text-slate-500">
                    {r.editor.kind === 'zest' ? 'ZEST' : r.editor.name}
                  </span>
                  {r.restoredFrom && <span className="ml-2 text-slate-400">戻した記録</span>}
                  {r.restorable && (
                    <span className="ml-2 text-slate-400">
                      {delta >= 0 ? `+${delta}` : delta}文字
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {r.restorable && r.before && (
                    <button
                      onClick={() => setOpen(open === r.id ? '' : r.id)}
                      className="text-xs text-slate-500 hover:underline"
                    >
                      {open === r.id ? '閉じる' : '変更前を見る'}
                    </button>
                  )}
                  {canEdit && r.restorable && (
                    <button
                      onClick={() => restore(r)}
                      disabled={!!busy}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
                    >
                      {busy === r.id ? '戻し中…' : 'この前に戻す'}
                    </button>
                  )}
                </div>
              </div>
              {!r.restorable && (
                <p className="mt-1 text-xs text-slate-400">
                  本文が大きいため、この変更は戻せません。
                </p>
              )}
              {open === r.id && (
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 font-sans">
                  {r.before || '（空）'}
                </pre>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
