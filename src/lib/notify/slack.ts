/** Slackへの通知（Incoming Webhook） */

import { SlackTarget } from '../tenant/types';
import { ChatSession } from '../kv';
import {
  EscalationContext,
  DigestContext,
  KnowledgeChangeContext,
  formatTranscript,
  formatChangeSummary,
} from './types';

const DIGEST_TRANSCRIPT_MAX_CHARS = 2500; // Slack sectionのtext上限(3000)に安全マージンを取る
const DIGEST_SESSIONS_PER_MESSAGE = 15; // 1メッセージのブロック数がSlackの上限(50)を超えないように分割

async function post(webhookUrl: string, payload: unknown): Promise<void> {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Slack webhook ${res.status}: ${await res.text()}`);
  }
}

export async function sendSlackEscalation(
  target: SlackTarget,
  ctx: EscalationContext
): Promise<void> {
  const { tenant, reason, messages, replyUrl } = ctx;
  const mention = target.groupId ? `<!subteam^${target.groupId}> ` : '';
  const siteUrl = tenant.siteUrl;

  await post(target.webhookUrl, {
    text: `${mention}*ホームページからの問い合わせが届きました*`,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: '📩 ホームページ問い合わせ', emoji: true },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*エスカレーション理由 / 連絡先:*\n${reason}` },
          { type: 'mrkdwn', text: `*サイト:*\n${tenant.displayName}` },
        ],
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `*会話履歴:*\n\`\`\`${formatTranscript(messages)}\`\`\`` },
      },
      {
        type: 'actions',
        elements: [
          ...(replyUrl
            ? [
                {
                  type: 'button',
                  text: { type: 'plain_text', text: '💬 チャットで返信する', emoji: true },
                  style: 'primary',
                  url: replyUrl,
                },
              ]
            : []),
          ...(siteUrl
            ? [
                {
                  type: 'button',
                  text: { type: 'plain_text', text: '🌐 サイトを見る', emoji: true },
                  url: siteUrl,
                },
              ]
            : []),
        ],
      },
    ],
  });
}

function formatDigestSessionBlock(session: ChatSession) {
  const time = new Date(session.createdAt).toLocaleTimeString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
  });
  const contact = [session.contactInfo?.company, session.contactInfo?.name, session.contactInfo?.email]
    .filter(Boolean)
    .join(' / ');
  const conversationText =
    (session.messages ?? []).map((m) => `${m.role === 'user' ? '👤' : '🤖'} ${m.content}`).join('\n') ||
    '(会話ログなし)';
  const truncated =
    conversationText.length > DIGEST_TRANSCRIPT_MAX_CHARS
      ? `${conversationText.slice(0, DIGEST_TRANSCRIPT_MAX_CHARS)}\n…(以下省略)`
      : conversationText;

  return {
    type: 'section',
    text: {
      type: 'mrkdwn',
      text: `${session.escalated ? '🔴' : '⚪️'} *${time}〜*${
        session.escalated ? '（エスカレーション済み）' : ''
      }${contact ? `\n連絡先: ${contact}` : ''}\n\`\`\`${truncated}\`\`\``,
    },
  };
}

export async function sendSlackDigest(target: SlackTarget, ctx: DigestContext): Promise<void> {
  const { tenant, dateKey, sessions } = ctx;
  if (sessions.length === 0) return;

  const escalatedCount = sessions.filter((s) => s.escalated).length;
  const chunks: ChatSession[][] = [];
  for (let i = 0; i < sessions.length; i += DIGEST_SESSIONS_PER_MESSAGE) {
    chunks.push(sessions.slice(i, i + DIGEST_SESSIONS_PER_MESSAGE));
  }

  for (let i = 0; i < chunks.length; i++) {
    const blocks: Record<string, unknown>[] = [];
    if (i === 0) {
      blocks.push({
        type: 'header',
        text: {
          type: 'plain_text',
          text: `📋 ${dateKey} のAIチャットログ（${tenant.displayName}・全${sessions.length}件・エスカレーション${escalatedCount}件）`,
          emoji: true,
        },
      });
    }
    chunks[i].forEach((session) => {
      blocks.push({ type: 'divider' });
      blocks.push(formatDigestSessionBlock(session));
    });
    await post(target.webhookUrl, { text: `${dateKey} のAIチャットログ`, blocks });
  }
}

export async function sendSlackKnowledgeChange(
  target: SlackTarget,
  ctx: KnowledgeChangeContext
): Promise<void> {
  const { tenant, revision, consoleUrl } = ctx;
  const who = revision.editor.kind === 'client' ? '先方' : 'ZEST';

  await post(target.webhookUrl, {
    text: `*${tenant.companyName}の情報が更新されました*`,
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `📝 *${tenant.companyName}の情報が更新されました*\n${formatChangeSummary(ctx)}`,
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `${who}：${revision.editor.name}　${revision.at.slice(0, 16).replace('T', ' ')}`,
          },
        ],
      },
      ...(consoleUrl
        ? [
            {
              type: 'actions',
              elements: [
                {
                  type: 'button',
                  text: { type: 'plain_text', text: '内容を見る', emoji: true },
                  url: consoleUrl,
                },
              ],
            },
          ]
        : []),
    ],
  });
}
