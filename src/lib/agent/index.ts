import Anthropic from '@anthropic-ai/sdk';
import { Message, DEFAULT_CONFIG } from './types';
import { buildSystemPrompt } from './system-prompt';
import { TOOLS } from './tools';
import { notifyEscalation } from '../notify';
import { buildStaffReplyUrl } from '../tenant/reply-url';
import { getKnowledge, isKvConfigured } from '../kv';
import { TenantConfig } from '../tenant/types';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export interface SendMessageInput {
  /** どの導入企業のチャットか。プロンプト・通知先・保存先がこれで決まる */
  tenant: TenantConfig;
  messages: Message[];
  sessionId?: string;
}

/**
 * メッセージを送信してレスポンスを取得する。
 *
 * 【将来の Managed Agents への移行方法】
 * この関数の中身を Managed Agents の Session API に差し替えるだけでOK。
 * 呼び出し元（route.ts）は変更不要。
 */
export async function sendMessage(input: SendMessageInput): Promise<{
  reply: string;
  escalated: boolean;
  contactInfo?: { name?: string; email?: string; company?: string };
}> {
  const { tenant, messages, sessionId } = input;

  // コスト最適化：直近N件のみ保持
  const trimmedMessages = messages.slice(-DEFAULT_CONFIG.maxHistoryLength);

  // テナントごとの最新知識を取得してシステムプロンプトに注入
  const knowledge = isKvConfigured() ? await getKnowledge(tenant.slug) : null;
  const systemPrompt = buildSystemPrompt({ tenant, knowledge });

  const response = await client.messages.create({
    model: DEFAULT_CONFIG.model,
    max_tokens: DEFAULT_CONFIG.maxTokens,
    system: systemPrompt,
    tools: TOOLS,
    messages: trimmedMessages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });

  // ツール使用の検出
  if (response.stop_reason === 'tool_use') {
    const toolUse = response.content.find((c) => c.type === 'tool_use');

    if (toolUse && toolUse.type === 'tool_use' && toolUse.name === 'escalate_to_slack') {
      const input = toolUse.input as {
        reason: string;
        name?: string;
        email?: string;
        company?: string;
      };
      // 設定された通知先（Slack / Teams / メール / Webhook）へまとめて送る
      await notifyEscalation({
        tenant,
        reason: input.reason,
        messages: trimmedMessages,
        sessionId,
        replyUrl: sessionId ? buildStaffReplyUrl(tenant, sessionId) : null,
      });

      const contactInfo = {
        ...(input.name ? { name: input.name } : {}),
        ...(input.email ? { email: input.email } : {}),
        ...(input.company ? { company: input.company } : {}),
      };

      return {
        reply:
          'ありがとうございます。担当者よりこのチャットまたはメールにてご連絡いたします。少々お待ちください。',
        escalated: true,
        contactInfo,
      };
    }
  }

  // 通常のテキストレスポンス
  const textContent = response.content.find((c) => c.type === 'text');
  const reply = textContent && textContent.type === 'text'
    ? textContent.text
    : '申し訳ございません。うまく応答できませんでした。お問い合わせフォームよりご連絡ください。';

  return { reply, escalated: false };
}
