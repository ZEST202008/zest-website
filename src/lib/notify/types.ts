/** 通知チャンネルに渡す共通の材料 */

import { Message } from '../agent/types';
import { ChatSession } from '../kv';
import { TenantConfig } from '../tenant/types';
import { Revision } from '../knowledge/history';

export interface EscalationContext {
  tenant: TenantConfig;
  /** AIが判断した引き継ぎ理由（連絡先を含むことが多い） */
  reason: string;
  /** 直近の会話 */
  messages: Message[];
  sessionId?: string;
  /** 担当者が返信するためのURL（鍵未設定なら null） */
  replyUrl: string | null;
}

export interface DigestContext {
  tenant: TenantConfig;
  dateKey: string;
  sessions: ChatSession[];
}

/**
 * 知識（事実）が編集されたときの材料。
 *
 * 先方が自分で直せるようにした代わりに、黙って変わらないようにするための通知。
 * 承認フローを挟んで先方を待たせるより、まず直してもらって、
 * 変わったことがこちらに届く形を選んでいる。
 */
export interface KnowledgeChangeContext {
  tenant: TenantConfig;
  revision: Revision;
  /** 変更を見にいくためのURL（先方の画面）。未設定なら null */
  consoleUrl: string | null;
}

/** 変更の中身を1行にする（どのツールでも同じ文面を使う） */
export function formatChangeSummary(ctx: KnowledgeChangeContext): string {
  const { revision } = ctx;
  const before = revision.before.length;
  const after = revision.afterChars;
  const delta = after - before;
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  const restored = revision.restoredFrom ? '（以前の状態に戻しました）' : '';
  return `${revision.label}を編集${restored}　${before}文字 → ${after}文字（${sign}）`;
}

/** 会話を「👤 訪問者 / 🤖 Bot」の形に整える */
export function formatTranscript(messages: Message[], limit = 10): string {
  return messages
    .slice(-limit)
    .map((m) => `${m.role === 'user' ? '👤 訪問者' : '🤖 Bot'}: ${m.content}`)
    .join('\n');
}

/** 送信結果。1チャンネルの失敗で他を止めないため、例外ではなく値で返す */
export interface DeliveryResult {
  type: string;
  ok: boolean;
  error?: string;
}
