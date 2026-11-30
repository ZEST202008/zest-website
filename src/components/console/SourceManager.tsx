'use client';

import { useState } from 'react';
import type { KnowledgeSource } from '@/lib/knowledge/types';
import { CORRECTION_SOURCE_ID } from '@/lib/knowledge/types';
import { useManage, inputClass, buttonClass, subButtonClass } from './useManage';

const TYPES = [
  { value: 'site', label: 'サイト', help: '先方のサイトを巡回して本文を読みます' },
  { value: 'gdoc', label: 'Googleドキュメント', help: '「リンクを知っている全員が閲覧可」にしてURLを貼ってください' },
  { value: 'text', label: '手で書く', help: 'その場で書いた文章をそのまま使います' },
];

/** 知識の取り込み元の一覧と追加・削除・再取得 */
export default function SourceManager({
  endpoint,
  slug,
  sources,
  canEdit,
}: {
  endpoint: string;
  slug: string;
  sources: KnowledgeSource[];
  canEdit: boolean;
}) {
  const manage = useManage(endpoint, slug);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('site');
  const [form, setForm] = useState<Record<string, string>>({});

  // 「訂正・補足」は知識の編集画面で扱うので、ここでは並べない
  const listed = sources.filter((s) => s.id !== CORRECTION_SOURCE_ID);

  async function add() {
    const ok = await manage.run('source.add', { type, ...form }, { busyKey: 'add' });
    if (ok) {
      setOpen(false);
      setForm({});
    }
  }

  return (
    <>
      {listed.length === 0 ? (
        <p className="text-sm text-slate-500 mb-3">取り込み元がありません。</p>
      ) : (
        <ul className="divide-y divide-slate-100 mb-3">
          {listed.map((s) => (
            <li key={s.id} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm min-w-0">
                <span className="font-bold text-slate-800">{s.label}</span>
                <span className="text-xs text-slate-400 ml-2">{s.type}</span>
                <div className="text-xs text-slate-500 break-all">
                  {s.type === 'text'
                    ? '手で書いたもの（取り直しはありません）'
                    : s.syncedAt
                      ? `${s.syncedAt.slice(0, 16).replace('T', ' ')} 取得`
                      : 'まだ取得できていません'}
                  {s.text && ` / ${s.text.length.toLocaleString()}文字`}
                  {s.url && ` / ${s.url}`}
                </div>
                {s.lastError && <p className="text-xs text-red-600">⚠ {s.lastError}</p>}
              </div>
              {canEdit && (
                <button
                  onClick={() =>
                    manage.run(
                      'source.remove',
                      { id: s.id },
                      {
                        busyKey: `rm-${s.id}`,
                        confirm: `「${s.label}」を取り込み元から外します。よろしいですか？`,
                      }
                    )
                  }
                  disabled={!!manage.busy}
                  className={subButtonClass}
                >
                  {manage.busy === `rm-${s.id}` ? '削除中…' : '削除'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {canEdit && (
          <button
            onClick={() => manage.run('source.sync', {}, { busyKey: 'sync' })}
            disabled={!!manage.busy || listed.length === 0}
            className={subButtonClass}
          >
            {manage.busy === 'sync' ? '取り込み中…' : 'いますぐ取り直す'}
          </button>
        )}
        {canEdit && !open && (
          <button onClick={() => setOpen(true)} className={subButtonClass}>
            取り込み元を追加する
          </button>
        )}
      </div>

      {canEdit && open && (
        <div className="mt-3 rounded-lg border border-slate-200 p-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">種類</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1">
              {TYPES.find((t) => t.value === type)?.help}
            </p>
          </div>

          {type !== 'text' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">URL</label>
              <input
                value={form.url ?? ''}
                placeholder="https://..."
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                className={inputClass}
              />
            </div>
          )}
          {type === 'site' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                読むページ数の上限（任意）
              </label>
              <input
                type="number"
                value={form.maxPages ?? ''}
                placeholder="15"
                onChange={(e) => setForm({ ...form, maxPages: e.target.value })}
                className={inputClass}
              />
            </div>
          )}
          {type === 'text' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">内容</label>
              <textarea
                value={form.text ?? ''}
                rows={5}
                onChange={(e) => setForm({ ...form, text: e.target.value })}
                className={`${inputClass} leading-relaxed`}
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">名前</label>
            <input
              value={form.label ?? ''}
              placeholder="会社サイト"
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={add} disabled={!!manage.busy} className={buttonClass}>
              {manage.busy === 'add' ? '追加して読み込み中…' : '追加する'}
            </button>
            <button onClick={() => setOpen(false)} className="text-xs text-slate-500 hover:underline">
              やめる
            </button>
          </div>
          <p className="text-xs text-slate-400">
            サイトとドキュメントは、追加した直後に1度読み込みます。少し時間がかかります。
          </p>
        </div>
      )}

      {manage.message && <p className="text-xs text-emerald-700 mt-2 break-all">{manage.message}</p>}
      {manage.error && <p className="text-xs text-red-600 mt-2">{manage.error}</p>}
    </>
  );
}
