'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * 画面からの操作をAPIへ送る共通部分。
 *
 * /admin と /client で送り先が違うだけなので、呼び出し側は endpoint を渡す。
 * 成否の出し方と再読み込みを揃えておくと、片方だけ挙動が違うことがない。
 */
export interface ManageState {
  busy: string;
  message: string;
  error: string;
  fieldErrors: Record<string, string>;
}

export function useManage(endpoint: string, slug: string) {
  const router = useRouter();
  const [state, setState] = useState<ManageState>({
    busy: '',
    message: '',
    error: '',
    fieldErrors: {},
  });

  async function run(
    action: string,
    payload: Record<string, unknown> = {},
    options: { busyKey?: string; confirm?: string } = {}
  ): Promise<boolean> {
    if (options.confirm && !window.confirm(options.confirm)) return false;

    setState({ busy: options.busyKey ?? action, message: '', error: '', fieldErrors: {} });
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState({
          busy: '',
          message: '',
          error: data.error ?? '失敗しました',
          fieldErrors: data.errors ?? {},
        });
        return false;
      }
      setState({ busy: '', message: data.message ?? '保存しました', error: '', fieldErrors: {} });
      router.refresh();
      return true;
    } catch (err) {
      setState({
        busy: '',
        message: '',
        error: err instanceof Error ? err.message : '失敗しました',
        fieldErrors: {},
      });
      return false;
    }
  }

  return { ...state, run };
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500';
export const buttonClass =
  'rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40';
export const subButtonClass =
  'rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50';
