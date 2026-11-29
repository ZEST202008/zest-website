import { NextRequest, NextResponse } from 'next/server';
import { kvRateLimit } from '@/lib/kv-rest';
import { getTenant } from '@/lib/tenant/store';
import {
  createLoginToken,
  isClientAuthConfigured,
} from '@/lib/client-auth/session';
import { listTenantsForEmail } from '@/lib/client-auth/members';
import { sendLoginLink } from '@/lib/client-auth/login-email';
import { looksLikeEmail, normalizeEmail } from '@/lib/client-auth/types';

/**
 * ログインリンクの送信。
 *
 * 登録の有無で応答を変えない。「そのアドレスは登録されていません」と返すと、
 * どの会社の誰が導入しているかを外から調べられてしまうため。
 */
export async function POST(req: NextRequest) {
  if (!isClientAuthConfigured()) {
    return NextResponse.json({ error: 'この画面は現在ご利用いただけません' }, { status: 404 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  if (await kvRateLimit(`rl:client-login:${ip}`, 5, 300)) {
    return NextResponse.json(
      { error: '試行回数が多すぎます。5分ほど待ってからお試しください。' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(body.email ?? ''));
  if (!looksLikeEmail(email)) {
    return NextResponse.json({ error: 'メールアドレスの形式が正しくありません' }, { status: 400 });
  }

  // 同じアドレスへの連投も抑える（メールボックスを埋めないため）
  if (await kvRateLimit(`rl:client-login-email:${email}`, 3, 300)) {
    return NextResponse.json({ ok: true });
  }

  const slugs = await listTenantsForEmail(email);
  if (slugs.length === 0) {
    return NextResponse.json({ ok: true });
  }

  const token = await createLoginToken(email);
  if (!token) {
    return NextResponse.json({ error: 'ログインリンクを発行できませんでした' }, { status: 500 });
  }

  const base = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const tenants = await Promise.all(slugs.map((slug) => getTenant(slug)));
  await sendLoginLink({
    email,
    url: `${base}/api/client/auth?token=${encodeURIComponent(token)}`,
    companyNames: tenants
      .map((t) => t?.companyName)
      .filter((n): n is string => !!n),
  });

  return NextResponse.json({ ok: true });
}
