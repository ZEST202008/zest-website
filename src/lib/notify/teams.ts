/**
 * Microsoft Teams への通知。
 *
 * TeamsのWebhookには2種類あり、受け取る形式が違う。
 *  - 'adaptive'（既定）: Power Automate の「ワークフロー」。Adaptive Card を attachments に包む
 *  - 'messagecard'     : 旧来の Office 365 コネクタ。MessageCard 形式
 * 先方が発行したWebhookの種類に合わせて tenant 設定の format で切り替える。
 * Slackのblocks形式はTeamsでは表示できないため、ここで作り分けている。
 */

import { TeamsTarget } from '../tenant/types';
import {
  EscalationContext,
  DigestContext,
  KnowledgeChangeContext,
  formatTranscript,
  formatChangeSummary,
} from './types';

async function post(webhookUrl: string, payload: unknown): Promise<void> {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Teams webhook ${res.status}: ${await res.text()}`);
  }
}

function adaptiveCard(title: string, facts: { title: string; value: string }[], body: string, actions: { title: string; url: string }[]) {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        contentUrl: null,
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            { type: 'TextBlock', size: 'Medium', weight: 'Bolder', text: title, wrap: true },
            ...(facts.length ? [{ type: 'FactSet', facts }] : []),
            { type: 'TextBlock', text: body, wrap: true, fontType: 'Monospace', spacing: 'Medium' },
          ],
          ...(actions.length
            ? {
                actions: actions.map((a) => ({
                  type: 'Action.OpenUrl',
                  title: a.title,
                  url: a.url,
                })),
              }
            : {}),
        },
      },
    ],
  };
}

function messageCard(title: string, facts: { name: string; value: string }[], body: string, actions: { title: string; url: string }[]) {
  return {
    '@type': 'MessageCard',
    '@context': 'https://schema.org/extensions',
    summary: title,
    themeColor: 'E04001',
    title,
    sections: [{ facts, text: body.replace(/\n/g, '\n\n') }],
    ...(actions.length
      ? {
          potentialAction: actions.map((a) => ({
            '@type': 'OpenUri',
            name: a.title,
            targets: [{ os: 'default', uri: a.url }],
          })),
        }
      : {}),
  };
}

export async function sendTeamsEscalation(
  target: TeamsTarget,
  ctx: EscalationContext
): Promise<void> {
  const { tenant, reason, messages, replyUrl } = ctx;
  const title = '📩 ホームページ問い合わせ';
  const transcript = formatTranscript(messages);
  const actions = [
    ...(replyUrl ? [{ title: 'チャットで返信する', url: replyUrl }] : []),
    ...(tenant.siteUrl ? [{ title: 'サイトを見る', url: tenant.siteUrl }] : []),
  ];

  if (target.format === 'messagecard') {
    await post(
      target.webhookUrl,
      messageCard(
        title,
        [
          { name: 'エスカレーション理由 / 連絡先', value: reason },
          { name: 'サイト', value: tenant.displayName },
        ],
        transcript,
        actions
      )
    );
    return;
  }

  await post(
    target.webhookUrl,
    adaptiveCard(
      title,
      [
        { title: 'エスカレーション理由 / 連絡先', value: reason },
        { title: 'サイト', value: tenant.displayName },
      ],
      transcript,
      actions
    )
  );
}

export async function sendTeamsDigest(target: TeamsTarget, ctx: DigestContext): Promise<void> {
  const { tenant, dateKey, sessions } = ctx;
  if (sessions.length === 0) return;

  const escalatedCount = sessions.filter((s) => s.escalated).length;
  const title = `📋 ${dateKey} のAIチャットログ（${tenant.displayName}）`;
  const body = sessions
    .map((s) => {
      const time = new Date(s.createdAt).toLocaleTimeString('ja-JP', {
        timeZone: 'Asia/Tokyo',
        hour: '2-digit',
        minute: '2-digit',
      });
      const contact = [s.contactInfo?.company, s.contactInfo?.name, s.contactInfo?.email]
        .filter(Boolean)
        .join(' / ');
      return `${s.escalated ? '🔴' : '⚪️'} ${time}〜${contact ? ` ${contact}` : ''}`;
    })
    .join('\n');

  const facts = [
    { title: '件数', value: `${sessions.length}件` },
    { title: 'エスカレーション', value: `${escalatedCount}件` },
  ];

  if (target.format === 'messagecard') {
    await post(
      target.webhookUrl,
      messageCard(
        title,
        facts.map((f) => ({ name: f.title, value: f.value })),
        body,
        []
      )
    );
    return;
  }
  await post(target.webhookUrl, adaptiveCard(title, facts, body, []));
}

export async function sendTeamsKnowledgeChange(
  target: TeamsTarget,
  ctx: KnowledgeChangeContext
): Promise<void> {
  const { tenant, revision, consoleUrl } = ctx;
  const title = `📝 ${tenant.companyName}の情報が更新されました`;
  const who = revision.editor.kind === 'client' ? '先方' : 'ZEST';
  const body = formatChangeSummary(ctx);
  const actions = consoleUrl ? [{ title: '内容を見る', url: consoleUrl }] : [];
  const facts = [
    { title: '編集者', value: `${who}：${revision.editor.name}` },
    { title: '日時', value: revision.at.slice(0, 16).replace('T', ' ') },
  ];

  if (target.format === 'messagecard') {
    await post(
      target.webhookUrl,
      messageCard(
        title,
        facts.map((f) => ({ name: f.title, value: f.value })),
        body,
        actions
      )
    );
    return;
  }
  await post(target.webhookUrl, adaptiveCard(title, facts, body, actions));
}
