'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** テナント1件に対する操作ボタン。設定の書き換えはCLI側に置いている */
export default function Actions({
  slug,
  isActive,
  showSync = true,
}: {
  slug: string;
  isActive: boolean;
  /** 詳細画面では取り込み元の欄に同じボタンがあるので隠す */
  showSync?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  async function run(action: 'sync' | 'suspend' | 'resume', confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setMessage('');
    try {
      const res = await fetch('/api/admin/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '失敗しました');

      if (action === 'sync') {
        const results = (data.results ?? []) as { id: string; status: string; detail?: string }[];
        setMessage(
          results.length === 0
            ? '取り込み元がありません'
            : results.map((r) => `${r.id}: ${r.status}${r.detail ? `（${r.detail}）` : ''}`).join(' / ')
        );
      }
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '失敗しました');
    } finally {
      setBusy('');
    }
  }

  const button = 'rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold disabled:opacity-40 hover:bg-slate-50';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showSync && (
        <button onClick={() => run('sync')} disabled={!!busy} className={button}>
          {busy === 'sync' ? '取り込み中…' : '知識を取り直す'}
        </button>
      )}
      {isActive ? (
        <button
          onClick={() => run('suspend', `${slug} のチャットを停止します。よろしいですか？`)}
          disabled={!!busy}
          className={button}
        >
          停止する
        </button>
      ) : (
        <button onClick={() => run('resume')} disabled={!!busy} className={button}>
          再開する
        </button>
      )}
      {message && <span className="text-xs text-slate-500">{message}</span>}
    </div>
  );
}
