'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { inputClass, buttonClass, subButtonClass } from '@/components/console/useManage';

/**
 * 導入先を1社増やす。
 *
 * ここで作れるのは最低限（識別子・会社名・サイト）だけ。
 * 色や通知先や会社情報は、作ったあとの詳細画面でまとめて入れる。
 * 最初の画面で全部聞くと、埋めきれずに離脱するため。
 */
export default function NewTenant() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tenant.create', ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '作成できませんでした');
      router.push(`/admin/${data.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '作成できませんでした');
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className={subButtonClass}>
        導入先を追加する
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 mb-4 space-y-3">
      <h2 className="text-sm font-black text-slate-900">導入先を追加する</h2>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">会社名</label>
        <input
          value={form.companyName ?? ''}
          placeholder="株式会社ACME"
          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">識別子（slug）</label>
        <p className="text-xs text-slate-500 mb-1">
          URLと埋め込みタグに入ります。半角英小文字・数字・ハイフン。あとから変えられません。
        </p>
        <input
          value={form.slug ?? ''}
          placeholder="acme"
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          サイトのURL（任意）
        </label>
        <p className="text-xs text-slate-500 mb-1">
          入れると、そのサイトからの埋め込みを自動で許可します。
        </p>
        <input
          value={form.origin ?? ''}
          placeholder="https://www.acme.co.jp"
          onChange={(e) => setForm({ ...form, origin: e.target.value })}
          className={inputClass}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={create}
          disabled={busy || !form.companyName || !form.slug}
          className={buttonClass}
        >
          {busy ? '作成中…' : '作成する'}
        </button>
        <button onClick={() => setOpen(false)} className="text-xs text-slate-500 hover:underline">
          やめる
        </button>
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </div>
  );
}
