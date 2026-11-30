'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * 事実の編集欄。
 *
 * 保存前に「AIに渡る形」を見せるのではなく、保存後に履歴から戻せる作りにしている。
 * 承認を待たずに直せるほうが、料金改定のような急ぎの更新に合う。
 */
export default function FactEditor({
  endpoint,
  slug,
  action,
  initial,
  label,
  hint,
  canEdit,
  rows = 14,
}: {
  endpoint: string;
  slug: string;
  action: 'profile' | 'corrections';
  initial: string;
  label: string;
  hint: string;
  canEdit: boolean;
  rows?: number;
}) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [loaded, setLoaded] = useState(initial);
  // 最後に保存が通った内容。「未保存」の判定はサーバーの値ではなくこれと比べる。
  // 保存直後に router.refresh() がまだ古い本文を返すこと（テナント設定は
  // 60秒メモリにキャッシュされ、別インスタンスには消去が伝わらない）があり、
  // サーバーの値と比べると保存したのに「未保存の変更があります」が残る。
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const dirty = text !== saved;

  // 戻す操作や他の担当者の編集でサーバー側の本文が変わったら、入力欄をそれに合わせる。
  // これをしないと古い本文が残ったままになり、そのまま保存して
  // 戻したはずの内容を上書きしてしまう（戻せることが意味を失う）。
  // ただし入力中の変更までは捨てない。書いている途中に他の人が保存したとき、
  // 目の前の文章が消えるほうが損が大きい。
  if (loaded !== initial) {
    // 自分の保存で変わったのか、戻す操作や他の人の編集で変わったのか
    const external = initial !== saved;
    setLoaded(initial);
    setSaved(initial);
    if (!dirty) setText(initial);
    // 戻したあとに「保存しました」が残ると、何が起きたのか読み取れない。
    // 自分の保存のときは消さない（消すと成功の手応えが無くなる）
    if (external && message) setMessage('');
  }

  async function save() {
    // 送信中に入力が変わることがあるので、送った内容を控えておく
    const sent = text;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, action, text: sent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '保存できませんでした');
      setSaved(sent);
      setMessage('保存しました。AIの回答にすぐ反映されます。');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存できませんでした');
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) {
    return (
      <>
        <p className="text-xs text-slate-500 mb-2 leading-relaxed">{hint}</p>
        <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 font-sans">
          {text || '（未設定）'}
        </pre>
      </>
    );
  }

  return (
    <>
      <p className="text-xs text-slate-500 mb-2 leading-relaxed">{hint}</p>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (message) setMessage('');
        }}
        rows={rows}
        aria-label={label}
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-slate-500 font-sans"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          onClick={save}
          disabled={busy || !dirty}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
        >
          {busy ? '保存中…' : '保存する'}
        </button>
        {dirty && !busy && <span className="text-xs text-amber-700">未保存の変更があります</span>}
        <span className="text-xs text-slate-400">{text.length.toLocaleString()}文字</span>
        {message && <span className="text-xs text-emerald-700">{message}</span>}
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </>
  );
}
