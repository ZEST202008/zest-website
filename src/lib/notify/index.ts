/**
 * 通知の振り分け。
 *
 * 「どの出来事を、どのツールへ送るか」をテナント設定の配列で決める。
 * 呼び出し側（チャットAPI・日次バッチ）はこのファイルだけを見ればよく、
 * 新しいツールを足すときも呼び出し側は変更しない。
 *
 * 1つのチャンネルが失敗しても他は送る。通知の失敗で会話そのものを
 * 止めてしまわないため、例外は投げず結果の配列で返す。
 */

import { TenantConfig, NotificationTarget, NotificationEvent } from '../tenant/types';
import { EscalationContext, DigestContext, DeliveryResult } from './types';
import { sendSlackEscalation, sendSlackDigest } from './slack';
import { sendTeamsEscalation, sendTeamsDigest } from './teams';
import { sendEmailEscalation, sendEmailDigest } from './email';
import { sendWebhookEscalation, sendWebhookDigest } from './webhook';
import { recordDelivery } from './status';

export type { EscalationContext, DigestContext } from './types';

/**
 * テナントの通知先を決める。
 *
 * notifications が未設定の古いレコードは、旧形式の slack 設定から組み立てる。
 * これにより、設定を書き換えなくても今までどおりSlackへ飛ぶ。
 */
export function resolveTargets(tenant: TenantConfig): NotificationTarget[] {
  if (tenant.notifications && tenant.notifications.length > 0) {
    return tenant.notifications;
  }

  const legacy: NotificationTarget[] = [];
  if (tenant.slack?.webhookUrl) {
    legacy.push({
      type: 'slack',
      webhookUrl: tenant.slack.webhookUrl,
      ...(tenant.slack.groupId ? { groupId: tenant.slack.groupId } : {}),
      events: ['escalation'],
      label: '旧設定（エスカレーション）',
    });
  }
  if (tenant.slack?.logWebhookUrl) {
    legacy.push({
      type: 'slack',
      webhookUrl: tenant.slack.logWebhookUrl,
      events: ['digest'],
      label: '旧設定（日次ログ）',
    });
  }
  return legacy;
}

/** その宛先がこの出来事を受け取る設定か。events 未指定なら escalation のみ */
function wants(target: NotificationTarget, event: NotificationEvent): boolean {
  const events = target.events ?? ['escalation'];
  return events.includes(event);
}

async function deliver(
  target: NotificationTarget,
  run: () => Promise<void>
): Promise<DeliveryResult> {
  try {
    await run();
    return { type: target.type, ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[notify] ${target.type} failed:`, message);
    return { type: target.type, ok: false, error: message };
  }
}

/** 担当者への引き継ぎを、設定された全チャンネルへ送る */
export async function notifyEscalation(ctx: EscalationContext): Promise<DeliveryResult[]> {
  const targets = resolveTargets(ctx.tenant).filter((t) => wants(t, 'escalation'));

  if (targets.length === 0) {
    console.error(`[notify] no escalation target for tenant: ${ctx.tenant.slug}`);
    return [];
  }

  const results = await Promise.all(
    targets.map((target) =>
      deliver(target, () => {
        switch (target.type) {
          case 'slack':
            return sendSlackEscalation(target, ctx);
          case 'teams':
            return sendTeamsEscalation(target, ctx);
          case 'email':
            return sendEmailEscalation(target, ctx);
          case 'webhook':
            return sendWebhookEscalation(target, ctx);
        }
      })
    )
  );

  // 届いたかどうかを残す（Webhookの失効に気づけるように）
  await recordDelivery(ctx.tenant.slug, 'escalation', results, targets.map((t) => t.label));
  return results;
}

/** 日次ダイジェストを、設定された全チャンネルへ送る */
export async function notifyDigest(ctx: DigestContext): Promise<DeliveryResult[]> {
  const targets = resolveTargets(ctx.tenant).filter((t) => wants(t, 'digest'));
  if (targets.length === 0) return [];

  const results = await Promise.all(
    targets.map((target) =>
      deliver(target, () => {
        switch (target.type) {
          case 'slack':
            return sendSlackDigest(target, ctx);
          case 'teams':
            return sendTeamsDigest(target, ctx);
          case 'email':
            return sendEmailDigest(target, ctx);
          case 'webhook':
            return sendWebhookDigest(target, ctx);
        }
      })
    )
  );

  await recordDelivery(ctx.tenant.slug, 'digest', results, targets.map((t) => t.label));
  return results;
}
