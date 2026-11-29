/**
 * 担当者へのメール通知。
 *
 * Slackを使っていない導入企業向けの出口。送信はResend（訪問者向け通知と同じ経路）。
 */

import { EmailTarget } from '../tenant/types';
import { sendEmail } from '../email';
import {
  EscalationContext,
  DigestContext,
  KnowledgeChangeContext,
  formatTranscript,
  formatChangeSummary,
} from './types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendEmailEscalation(
  target: EmailTarget,
  ctx: EscalationContext
): Promise<void> {
  const { tenant, reason, messages, replyUrl } = ctx;
  const brand = tenant.brandColor ?? '#e04001';
  const transcript = formatTranscript(messages);

  const html = `
<div style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:640px;">
  <p style="font-size:16px;font-weight:bold;margin:0 0 12px;">ホームページのチャットから問い合わせが届きました</p>
  <table style="border-collapse:collapse;font-size:14px;margin-bottom:16px;">
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">サイト</td><td>${escapeHtml(tenant.displayName)}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;vertical-align:top;">理由・連絡先</td><td>${escapeHtml(reason)}</td></tr>
  </table>
  <pre style="background:#f8f8f6;border-left:3px solid ${brand};padding:12px 16px;font-size:13px;line-height:1.7;white-space:pre-wrap;margin:0 0 16px;">${escapeHtml(transcript)}</pre>
  ${
    replyUrl
      ? `<p style="margin:0;"><a href="${replyUrl}" style="display:inline-block;background:${brand};color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:14px;">チャットで返信する</a></p>`
      : ''
  }
</div>`.trim();

  const text = `ホームページのチャットから問い合わせが届きました

サイト: ${tenant.displayName}
理由・連絡先: ${reason}

---
${transcript}
---
${replyUrl ? `\nチャットで返信する: ${replyUrl}` : ''}`;

  // 宛先ごとに送る（Toに複数並べると他の担当者のアドレスが見えてしまうため）
  for (const to of target.to) {
    const ok = await sendEmail({
      to,
      subject: `【${tenant.displayName}】チャットから問い合わせが届きました`,
      html,
      text,
      ...(tenant.emailFromName ? { fromName: tenant.emailFromName } : {}),
    });
    // 送れていないのに成功として記録しないよう、ここで落とす
    if (!ok) throw new Error(`メール送信に失敗しました（宛先: ${to}）`);
  }
}

export async function sendEmailDigest(target: EmailTarget, ctx: DigestContext): Promise<void> {
  const { tenant, dateKey, sessions } = ctx;
  if (sessions.length === 0) return;

  const escalatedCount = sessions.filter((s) => s.escalated).length;
  const rows = sessions
    .map((s) => {
      const time = new Date(s.createdAt).toLocaleTimeString('ja-JP', {
        timeZone: 'Asia/Tokyo',
        hour: '2-digit',
        minute: '2-digit',
      });
      const contact = [s.contactInfo?.company, s.contactInfo?.name, s.contactInfo?.email]
        .filter(Boolean)
        .join(' / ');
      const body = (s.messages ?? [])
        .map((m) => `${m.role === 'user' ? '訪問者' : 'Bot'}: ${m.content}`)
        .join('\n');
      return `<tr>
        <td style="padding:8px;border-top:1px solid #e2e8f0;white-space:nowrap;vertical-align:top;">${time}${s.escalated ? ' 🔴' : ''}</td>
        <td style="padding:8px;border-top:1px solid #e2e8f0;vertical-align:top;">${escapeHtml(contact)}</td>
        <td style="padding:8px;border-top:1px solid #e2e8f0;white-space:pre-wrap;font-size:12px;">${escapeHtml(body)}</td>
      </tr>`;
    })
    .join('');

  const html = `
<div style="font-family:'Helvetica Neue',Arial,sans-serif;">
  <p style="font-size:15px;font-weight:bold;">${dateKey} のAIチャットログ（全${sessions.length}件・エスカレーション${escalatedCount}件）</p>
  <table style="border-collapse:collapse;font-size:13px;width:100%;">${rows}</table>
</div>`.trim();

  for (const to of target.to) {
    const ok = await sendEmail({
      to,
      subject: `【${tenant.displayName}】${dateKey} のチャットログ（${sessions.length}件）`,
      html,
      ...(tenant.emailFromName ? { fromName: tenant.emailFromName } : {}),
    });
    if (!ok) throw new Error(`メール送信に失敗しました（宛先: ${to}）`);
  }
}

export async function sendEmailKnowledgeChange(
  target: EmailTarget,
  ctx: KnowledgeChangeContext
): Promise<void> {
  const { tenant, revision, consoleUrl } = ctx;
  const brand = tenant.brandColor ?? '#e04001';
  const who = revision.editor.kind === 'client' ? '先方' : 'ZEST';
  const summary = formatChangeSummary(ctx);

  const html = `
<div style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:640px;">
  <p style="font-size:16px;font-weight:bold;margin:0 0 12px;">${escapeHtml(tenant.companyName)}の情報が更新されました</p>
  <table style="border-collapse:collapse;font-size:14px;margin-bottom:16px;">
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">内容</td><td>${escapeHtml(summary)}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">編集者</td><td>${escapeHtml(`${who}：${revision.editor.name}`)}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b;">日時</td><td>${revision.at.slice(0, 16).replace('T', ' ')}</td></tr>
  </table>
  ${
    consoleUrl
      ? `<p style="margin:0;"><a href="${consoleUrl}" style="display:inline-block;background:${brand};color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:14px;">内容を見る</a></p>`
      : ''
  }
</div>`.trim();

  const text = `${tenant.companyName}の情報が更新されました

内容: ${summary}
編集者: ${who}：${revision.editor.name}
日時: ${revision.at.slice(0, 16).replace('T', ' ')}
${consoleUrl ? `\n内容を見る: ${consoleUrl}` : ''}`;

  for (const to of target.to) {
    const ok = await sendEmail({
      to,
      subject: `【${tenant.displayName}】情報が更新されました`,
      html,
      text,
      ...(tenant.emailFromName ? { fromName: tenant.emailFromName } : {}),
    });
    if (!ok) throw new Error(`メール送信に失敗しました（宛先: ${to}）`);
  }
}
