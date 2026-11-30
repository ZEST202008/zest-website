'use client';

import { useState } from 'react';
import type { Member } from '@/lib/client-auth/types';
import { ROLE_LABELS } from '@/lib/client-auth/types';
import { useManage, inputClass, buttonClass, subButtonClass } from './useManage';

const ROLES = [
  { value: 'admin', label: '管理者（編集＋担当者の追加・削除）' },
  { value: 'editor', label: '編集可（内容と設定を変更できる）' },
  { value: 'viewer', label: '閲覧のみ' },
];

/** クライアント画面に入れる担当者の一覧と追加・削除 */
export default function MemberManager({
  endpoint,
  slug,
  members,
  canEdit,
  appUrl,
}: {
  endpoint: string;
  slug: string;
  members: Member[];
  canEdit: boolean;
  appUrl: string;
}) {
  const manage = useManage(endpoint, slug);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ role: 'editor' });

  async function add() {
    const ok = await manage.run('member.add', form, { busyKey: 'add' });
    if (ok) {
      setOpen(false);
      setForm({ role: 'editor' });
    }
  }

  return (
    <>
      {members.length === 0 ? (
        <p className="text-sm text-slate-500 mb-3">
          まだ誰も入れません。追加すると、その人は {appUrl}/client から
          メールのリンクでログインできるようになります。
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 mb-3">
          {members.map((m) => (
            <li key={m.email} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm min-w-0">
                <span className="font-bold text-slate-800 break-all">{m.email}</span>
                {m.name && <span className="text-slate-500 ml-1">（{m.name}）</span>}
                <div className="text-xs text-slate-400">
                  {ROLE_LABELS[m.role]}
                  {m.disabled && '・無効'}
                  {' / '}
                  {m.lastLoginAt
                    ? `最終ログイン ${m.lastLoginAt.slice(0, 16).replace('T', ' ')}`
                    : '未ログイン'}
                </div>
              </div>
              {canEdit && (
                <button
                  onClick={() =>
                    manage.run(
                      'member.remove',
                      { email: m.email },
                      {
                        busyKey: `rm-${m.email}`,
                        confirm: `${m.email} を外します。この人はログインできなくなります。よろしいですか？`,
                      }
                    )
                  }
                  disabled={!!manage.busy}
                  className={subButtonClass}
                >
                  {manage.busy === `rm-${m.email}` ? '削除中…' : '外す'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !open && (
        <button onClick={() => setOpen(true)} className={subButtonClass}>
          担当者を追加する
        </button>
      )}

      {canEdit && open && (
        <div className="rounded-lg border border-slate-200 p-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">メールアドレス</label>
            <input
              value={form.email ?? ''}
              placeholder="tanaka@example.co.jp"
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">お名前（任意）</label>
            <input
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">権限</label>
            <select
              value={form.role ?? 'editor'}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={inputClass}
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={add} disabled={!!manage.busy} className={buttonClass}>
              {manage.busy === 'add' ? '追加中…' : '追加する'}
            </button>
            <button onClick={() => setOpen(false)} className="text-xs text-slate-500 hover:underline">
              やめる
            </button>
          </div>
          <p className="text-xs text-slate-400">
            招待メールは自動では送りません。本人が {appUrl}/client で
            メールアドレスを入れると、ログイン用のリンクが届きます。
          </p>
        </div>
      )}

      {manage.message && <p className="text-xs text-emerald-700 mt-2">{manage.message}</p>}
      {manage.error && <p className="text-xs text-red-600 mt-2">{manage.error}</p>}
    </>
  );
}
