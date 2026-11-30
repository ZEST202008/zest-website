'use client';

import { useState } from 'react';
import type { NotificationTarget, NotificationEvent } from '@/lib/tenant/types';
import { useManage, inputClass, buttonClass, subButtonClass } from './useManage';

const EVENTS: { value: NotificationEvent; label: string; help: string }[] = [
  { value: 'escalation', label: '問い合わせ', help: '担当者への引き継ぎが起きたとき' },
  { value: 'digest', label: '日次まとめ', help: '1日ぶんの会話を翌朝に' },
  { value: 'knowledge_changed', label: '情報の変更', help: '会社情報や訂正が編集されたとき' },
];

const TYPES = [
  { value: 'slack', label: 'Slack' },
  { value: 'teams', label: 'Microsoft Teams' },
  { value: 'email', label: 'メール' },
  { value: 'webhook', label: 'その他（Webhook）' },
];

/** 通知先の一覧と追加・削除 */
export default function ChannelManager({
  endpoint,
  slug,
  channels,
  canEdit,
}: {
  endpoint: string;
  slug: string;
  channels: NotificationTarget[];
  canEdit: boolean;
}) {
  const manage = useManage(endpoint, slug);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('slack');
  const [events, setEvents] = useState<NotificationEvent[]>(['escalation']);
  const [form, setForm] = useState<Record<string, string>>({});

  function describe(c: NotificationTarget): string {
    switch (c.type) {
      case 'slack':
      case 'teams':
        return new URL(c.webhookUrl).host;
      case 'email':
        return c.to.join(', ');
      case 'webhook':
        return new URL(c.url).host;
    }
  }

  async function add() {
    const ok = await manage.run('channel.add', { type, events, ...form }, { busyKey: 'add' });
    if (ok) {
      setOpen(false);
      setForm({});
      setEvents(['escalation']);
    }
  }

  const field = (key: string, label: string, placeholder?: string) => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
      <input
        value={form[key] ?? ''}
        placeholder={placeholder}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className={inputClass}
      />
    </div>
  );

  return (
    <>
      {channels.length === 0 ? (
        <p className="text-sm text-slate-500 mb-3">
          通知先が設定されていません。問い合わせがあっても誰にも届きません。
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 mb-3">
          {channels.map((c, i) => (
            <li key={i} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm">
                <span className="font-bold text-slate-800">
                  {TYPES.find((t) => t.value === c.type)?.label ?? c.type}
                </span>
                <span className="text-xs text-slate-500 ml-2">{describe(c)}</span>
                <div className="text-xs text-slate-400">
                  {(c.events ?? ['escalation'])
                    .map((e) => EVENTS.find((x) => x.value === e)?.label ?? e)
                    .join('・')}
                  {c.label && ` / ${c.label}`}
                </div>
              </div>
              {canEdit && (
                <button
                  onClick={() =>
                    manage.run(
                      'channel.remove',
                      { index: i },
                      { busyKey: `rm-${i}`, confirm: 'この通知先を削除します。よろしいですか？' }
                    )
                  }
                  disabled={!!manage.busy}
                  className={subButtonClass}
                >
                  {manage.busy === `rm-${i}` ? '削除中…' : '削除'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !open && (
        <button onClick={() => setOpen(true)} className={subButtonClass}>
          通知先を追加する
        </button>
      )}

      {canEdit && open && (
        <div className="rounded-lg border border-slate-200 p-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">種類</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {(type === 'slack' || type === 'teams') &&
            field('webhookUrl', 'Webhook URL', 'https://...')}
          {type === 'slack' && field('groupId', 'メンションするグループID（任意）', 'S12345ABC')}
          {type === 'teams' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">形式</label>
              <select
                value={form.format ?? 'adaptive'}
                onChange={(e) => setForm({ ...form, format: e.target.value })}
                className={inputClass}
              >
                <option value="adaptive">Power Automate のワークフロー（既定）</option>
                <option value="messagecard">旧 Office 365 コネクタ</option>
              </select>
            </div>
          )}
          {type === 'email' && field('to', '宛先（カンマ区切り）', 'sales@example.co.jp')}
          {type === 'webhook' && field('url', '送信先URL', 'https://...')}
          {type === 'webhook' && field('secret', '署名鍵（任意）')}
          {field('label', 'メモ（任意）', '営業チーム')}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">受け取る内容</label>
            <div className="space-y-1">
              {EVENTS.map((e) => (
                <label key={e.value} className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={events.includes(e.value)}
                    onChange={(ev) =>
                      setEvents(
                        ev.target.checked
                          ? [...events, e.value]
                          : events.filter((x) => x !== e.value)
                      )
                    }
                    className="mt-1"
                  />
                  <span>
                    {e.label}
                    <span className="block text-xs text-slate-400">{e.help}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={add} disabled={!!manage.busy} className={buttonClass}>
              {manage.busy === 'add' ? '追加中…' : '追加する'}
            </button>
            <button onClick={() => setOpen(false)} className="text-xs text-slate-500 hover:underline">
              やめる
            </button>
            {manage.error && <span className="text-xs text-red-600">{manage.error}</span>}
          </div>
        </div>
      )}

      {!open && manage.message && (
        <p className="text-xs text-emerald-700 mt-2">{manage.message}</p>
      )}
      {!open && manage.error && <p className="text-xs text-red-600 mt-2">{manage.error}</p>}
    </>
  );
}
