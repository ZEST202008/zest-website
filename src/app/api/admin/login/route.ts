import { NextRequest, NextResponse } from 'next/server';
import { createSession, isAdminConfigured, ADMIN_COOKIE, SESSION_MAX_AGE } from '@/lib/admin/auth';
import { kvRateLimit } from '@/lib/kv-rest';

/**
 * 管理コンソールのログイン。
 * 総当たりを避けるため、IPごとに回数を絞る。
 */
export async function POST(req: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: '管理コンソールは無効です' }, { status: 404 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  if (await kvRateLimit(`rl:admin-login:${ip}`, 5, 300)) {
    return NextResponse.json(
      { error: '試行回数が多すぎます。5分ほど待ってからお試しください。' },
      { status: 429 }
    );
  }

  const { password } = await req.json();
  const session = createSession(String(password ?? ''));
  if (!session) {
    return NextResponse.json({ error: 'パスワードが違います' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

/** ログアウト */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
