/**
 * 通知が届いたかどうかの記録。
 *
 * Webhookは先方の都合で失効することがあり、そうなると通知は黙って止まる。
 * サーバーのログに出すだけだと誰も気づけないので、最後の送信結果を
 * テナントごとに残し、CLIで確認できるようにしている。
 *
 * キー: t:{slug}:notify:status
 */

import { kvGet, kvPipeline } from '../kv-rest';
import { DeliveryResult } from './types';

const statusKey = (slug: string) => `t:${slug}:notify:status`;

export interface DeliveryRecord {
  type: string;
  label?: string;
  ok: boolean;
  error?: string;
  at: string;
}

export interface NotifyStatus {
  updatedAt: string;
  /** 直近の送信結果（出来事ごとに上書き） */
  lastByEvent: Record<string, DeliveryRecord[]>;
  /** 連続して失敗している宛先。復旧すると消える */
  failing: DeliveryRecord[];
}

export async function getNotifyStatus(slug: string): Promise<NotifyStatus | null> {
  const raw = await kvGet(statusKey(slug));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as NotifyStatus;
  } catch {
    return null;
  }
}

/** 送信結果を記録する。通知そのものを止めないよう、失敗しても例外は投げない */
export async function recordDelivery(
  slug: string,
  event: string,
  results: DeliveryResult[],
  labels: (string | undefined)[] = []
): Promise<void> {
  if (results.length === 0) return;

  const at = new Date().toISOString();
  const records: DeliveryRecord[] = results.map((r, i) => ({
    type: r.type,
    ...(labels[i] ? { label: labels[i] } : {}),
    ok: r.ok,
    ...(r.error ? { error: r.error } : {}),
    at,
  }));

  const previous = (await getNotifyStatus(slug)) ?? {
    updatedAt: at,
    lastByEvent: {},
    failing: [],
  };

  const lastByEvent = { ...previous.lastByEvent, [event]: records };

  // failing は「今回の送信ぶん」ではなく、記録されている全ての出来事をまたいで集める。
  // そうしないと、あとから成功した別の出来事（日次ダイジェストなど）に上書きされて、
  // 失敗し続けている宛先が見えなくなる。
  const next: NotifyStatus = {
    updatedAt: at,
    lastByEvent,
    failing: Object.values(lastByEvent)
      .flat()
      .filter((r) => !r.ok),
  };

  await kvPipeline([['SET', statusKey(slug), JSON.stringify(next)]], 'recordDelivery');
}
