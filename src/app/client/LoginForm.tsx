'use client';

import { useState } from 'react';

/**
 * メールアドレスを入れてリンクを受け取る画面。
 * 登録済みかどうかで文面を変えない（誰が導入しているかを外から調べられないように）。
 */
export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/client/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '送信できませんでした');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '送信できませんでした');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm font-bold text-slate-900 mb-2">メールを送信しました</p>
        <p className="text-sm text-slate-600 leading-relaxed">
          {email} 宛にログイン用のリンクをお送りしました。
          <br />
          リンクは15分間・1回のみ有効です。届かない場合は迷惑メールフォルダもご確認ください。
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-5">
      <label className="block text-sm font-bold text-slate-700 mb-2">メールアドレス</label>
      <p className="text-xs text-slate-500 mb-3 leading-relaxed">
        ご登録のアドレスを入れてください。パスワードは使いません。
        ログイン用のリンクをメールでお送りします。
      </p>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
        autoComplete="email"
        placeholder="you@example.com"
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
      />
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      <button
        type="submit"
        disabled={busy || !email}
        className="mt-4 w-full rounded-lg bg-slate-900 text-white py-2.5 text-sm font-bold disabled:opacity-40"
      >
        {busy ? '送信中…' : 'ログインリンクを受け取る'}
      </button>
    </form>
  );
}
