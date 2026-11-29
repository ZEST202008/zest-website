'use client';

import { useState } from 'react';
import type { FieldSpec } from '@/lib/tenant/fields';
import { useManage, inputClass, buttonClass } from './useManage';

/**
 * 設定の編集フォーム。
 *
 * 出す項目は lib/tenant/fields から渡される。どちらの画面で開いても
 * 同じ部品が同じ検証を通るので、片方だけ緩いということが起きない。
 * 送るのは変えた項目だけにしている（触っていない欄を上書きしないため）。
 */
export default function SettingsForm({
  endpoint,
  slug,
  fields,
  values,
  readOnly,
}: {
  endpoint: string;
  slug: string;
  fields: FieldSpec[];
  values: Record<string, string>;
  readOnly?: boolean;
}) {
  const manage = useManage(endpoint, slug);
  const [draft, setDraft] = useState<Record<string, string>>(values);

  const changed = Object.keys(draft).filter((k) => (draft[k] ?? '') !== (values[k] ?? ''));

  // 保存後にサーバー側の値が変わったら、入力欄をそれに合わせる。
  // 古い値が残ったまま次の保存で巻き戻すのを防ぐ。
  const [loaded, setLoaded] = useState(values);
  if (JSON.stringify(loaded) !== JSON.stringify(values)) {
    setLoaded(values);
    setDraft(values);
  }

  const groups = [...new Set(fields.map((f) => f.group))];

  async function save() {
    const patch: Record<string, string> = {};
    for (const key of changed) patch[key] = draft[key] ?? '';
    await manage.run('settings', { patch }, { busyKey: 'settings' });
  }

  return (
    <div>
      {groups.map((group) => (
        <div key={group} className="mb-5 last:mb-3">
          <p className="text-xs font-black text-slate-400 mb-2">{group}</p>
          <div className="space-y-3">
            {fields
              .filter((f) => f.group === group)
              .map((f) => {
                const value = draft[f.key] ?? '';
                const error = manage.fieldErrors[f.key];
                return (
                  <div key={f.key}>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {f.label}
                    </label>
                    {f.help && (
                      <p className="text-xs text-slate-500 mb-1 leading-relaxed">{f.help}</p>
                    )}

                    {f.kind === 'textarea' ? (
                      <textarea
                        value={value}
                        rows={f.key === 'allowedOrigins' ? 3 : 4}
                        placeholder={f.placeholder}
                        disabled={readOnly}
                        onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                        className={`${inputClass} leading-relaxed disabled:bg-slate-50`}
                      />
                    ) : f.kind === 'select' ? (
                      <select
                        value={value}
                        disabled={readOnly}
                        onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                        className={`${inputClass} disabled:bg-slate-50`}
                      >
                        {!f.options?.some((o) => o.value === value) && <option value="">—</option>}
                        {f.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type={f.kind === 'number' ? 'number' : 'text'}
                          value={value}
                          placeholder={f.placeholder}
                          disabled={readOnly}
                          onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                          className={`${inputClass} disabled:bg-slate-50`}
                        />
                        {f.kind === 'color' && (
                          <span
                            aria-hidden
                            className="h-8 w-8 shrink-0 rounded-lg border border-slate-200"
                            style={{ background: /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#fff' }}
                          />
                        )}
                      </div>
                    )}
                    {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
                  </div>
                );
              })}
          </div>
        </div>
      ))}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <button
            onClick={save}
            disabled={!!manage.busy || changed.length === 0}
            className={buttonClass}
          >
            {manage.busy === 'settings' ? '保存中…' : '保存する'}
          </button>
          {changed.length > 0 && !manage.busy && (
            <span className="text-xs text-amber-700">{changed.length}項目が未保存です</span>
          )}
          {manage.message && <span className="text-xs text-emerald-700">{manage.message}</span>}
          {manage.error && <span className="text-xs text-red-600">{manage.error}</span>}
        </div>
      )}
    </div>
  );
}
