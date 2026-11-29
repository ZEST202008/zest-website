/** 通知チャンネルに渡す共通の材料 */

import { Message } from '../agent/types';
import { ChatSession } from '../kv';
import { TenantConfig } from '../tenant/types';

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
