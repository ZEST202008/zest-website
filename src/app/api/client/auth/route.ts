import { NextRequest, NextResponse } from 'next/server';
import {
  consumeLoginToken,
  createClientSession,
  isClientAuthConfigured,
  CLIENT_COOKIE,
  CLIENT_SESSION_MAX_AGE,
} from '@/lib/client-auth/session';
import { recordLogin } from '@/lib/client-auth/members';

/**
 * メールのリンクを開いたときの入口。
 * 使い捨てのトークンをセッションCookieに引き換えて画面へ送る。
 */
export async function GET(req: NextRequest) {
  const base = new URL(req.url).origin;
  if (!isClientAuthConfigured()) {
    return NextResponse.redirect(`${base}/client?error=disabled`);
  }

  const token = new URL(req.url).searchParams.get('token');
  if (!token) return NextResponse.redirect(`${base}/client?error=invalid`);

  const email = await consumeLoginToken(token);
  if (!email) return NextResponse.redirect(`${base}/client?error=expired`);

  const session = createClientSession(email);
  if (!session) return NextResponse.redirect(`${base}/client?error=disabled`);

  await recordLogin(email);

  const res = NextResponse.redirect(`${base}/client`);
  res.cookies.set(CLIENT_COOKIE, session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: CLIENT_SESSION_MAX_AGE,
  });
  return res;
}
