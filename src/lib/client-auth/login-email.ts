/**
 * ログインリンクのメール。
 *
 * 営業メールとは別で、本人が自分で押して送られる業務メールなので
 * 文面は最小限にしている。リンク以外のものを入れない。
 */

import { sendEmail } from '../email';

export async function sendLoginLink(options: {
  email: string;
  url: string;
  /** そのアドレスが入れる会社名（複数の会社に関わっている人もいる） */
  companyNames: string[];
}): Promise<boolean> {
  const { email, url, companyNames } = options;
  const target = companyNames.length === 1 ? companyNames[0] : companyNames.join('・');

  const html = `
<div style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:560px;">
  <p style="font-size:15px;color:#1e293b;margin:0 0 16px;">${escapeHtml(target)}のAIアシスタント管理画面へのログインリンクです。</p>
  <p style="margin:0 0 24px;">
    <a href="${url}" style="display:inline-block;background:#e04001;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:14px;">ログインする</a>
  </p>
  <p style="font-size:12px;color:#94a3b8;margin:0;line-height:1.7;">
    このリンクは15分間・1回のみ有効です。<br />
    心当たりのない場合は、このメールを破棄してください。
  </p>
</div>`.trim();

  const text = `${target}のAIアシスタント管理画面へのログインリンクです。

${url}

このリンクは15分間・1回のみ有効です。
心当たりのない場合は、このメールを破棄してください。`;

  const sent = await sendEmail({
    to: email,
    subject: 'ログインリンク（AIアシスタント管理画面）',
    html,
    text,
    fromName: 'ZEST Inc.',
  });

  // 開発時だけ、メールが出せない環境でも動作確認できるようにリンクを出す。
  // 本番では絶対に出さない（サーバーログからログインできてしまう）。
  if (!sent && process.env.NODE_ENV !== 'production') {
    console.warn(`[client-auth] dev login link for ${email}: ${url}`);
    return true;
  }
  return sent;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
