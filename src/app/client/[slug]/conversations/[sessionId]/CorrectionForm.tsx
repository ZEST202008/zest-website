'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * この会話で気づいたずれを、その場で足す欄。
 *
 * Googleドキュメントではできないのがこれ。「どの回答が間違っていたか」という
 * 文脈が目の前にある状態で直せることが、画面を持つ一番の理由。
 */
export default function CorrectionForm({
  slug,
  sessionId,
}: {
  slug: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/client/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, action: 'append', text, sessionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '追加できませんでした');
      setText('');
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '追加できませんでした');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="text-xs text-slate-500 mb-2 leading-relaxed">
        この会話でAIの答えが違っていた場合、正しい内容をここに書いてください。
        「訂正・補足」に追記され、次の会話から反映されます。既にある記述は消えません。
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder="例：工事の保証期間は5年ではなく10年です。"
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-slate-500"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
        >
          {busy ? '追加中…' : '訂正として追加する'}
        </button>
        {done && <span className="text-xs text-emerald-700">追加しました。</span>}
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </form>
  );
}
