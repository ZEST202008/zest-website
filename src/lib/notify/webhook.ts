/**
 * 任意のWebhookへの通知。
 *
 * kintone・HubSpot・Chatwork・社内システムなど、専用の対応を書いていない
 * ツールへ繋ぐための出口。JSONをPOSTするだけなので、受け側で自由に処理できる。
 *
 * secret を設定すると X-Zest-Signature に HMAC-SHA256（16進）が付く。
 * 受け取る側は同じ鍵で本文を検証すれば、確かにこちらから来たことを確認できる。
 */

import { createHmac } from 'node:crypto';
import { WebhookTarget } from '../tenant/types';
import { EscalationContext, DigestContext, KnowledgeChangeContext } from './types';

async function post(target: WebhookTarget, body: unknown): Promise<void> {
  const payload = JSON.stringify(body);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (target.secret) {
    headers['X-Zest-Signature'] = createHmac('sha256', target.secret).update(payload).digest('hex');
  }

  const res = await fetch(target.url, { method: 'POST', headers, body: payload });
  if (!res.ok) {
    throw new Error(`Webhook ${res.status}: ${await res.text()}`);
  }
}

export async function sendWebhookEscalation(
  target: WebhookTarget,
  ctx: EscalationContext
): Promise<void> {
  await post(target, {
    event: 'escalation',
    tenant: ctx.tenant.slug,
    occurredAt: new Date().toISOString(),
    sessionId: ctx.sessionId ?? null,
    reason: ctx.reason,
    replyUrl: ctx.replyUrl,
    messages: ctx.messages.map((m) => ({ role: m.role, content: m.content })),
  });
}

export async function sendWebhookDigest(
  target: WebhookTarget,
  ctx: DigestContext
): Promise<void> {
  await post(target, {
    event: 'digest',
    tenant: ctx.tenant.slug,
    date: ctx.dateKey,
    sessionCount: ctx.sessions.length,
    escalatedCount: ctx.sessions.filter((s) => s.escalated).length,
    sessions: ctx.sessions.map((s) => ({
      sessionId: s.sessionId,
      escalated: s.escalated,
      contactInfo: s.contactInfo,
      createdAt: s.createdAt,
      messages: s.messages,
    })),
  });
}

export async function sendWebhookKnowledgeChange(
  target: WebhookTarget,
  ctx: KnowledgeChangeContext
): Promise<void> {
  const { revision } = ctx;
  await post(target, {
    event: 'knowledge_changed',
    tenant: ctx.tenant.slug,
    occurredAt: revision.at,
    revisionId: revision.id,
    editor: revision.editor,
    target: revision.target,
    sourceId: revision.sourceId ?? null,
    label: revision.label,
    beforeChars: revision.before.length,
    afterChars: revision.afterChars,
    restoredFrom: revision.restoredFrom ?? null,
    consoleUrl: ctx.consoleUrl,
  });
}
