/**
 * 管理コンソールのログイン。
 *
 * ZEST社内の数人が使うだけの画面なので、アカウント管理は作らず
 * 共通のパスワード（ADMIN_PASSWORD）1つで入る形にしている。
 * ただし、パスワードそのものをCookieに置くことはしない。
 * 有効期限つきの署名文字列を HttpOnly Cookie に入れる。
 *
 * ADMIN_PASSWORD が未設定のときは、画面ごと閉じる（誰も入れない）。
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const ADMIN_COOKIE = 'zest_admin';
const SESSION_HOURS = 12;

function secret(): string | null {
  return process.env.ADMIN_PASSWORD || null;
}

export function isAdminConfigured(): boolean {
  return !!secret();
}

function sign(exp: number, key: string): string {
  return createHmac('sha256', key).update(`admin:${exp}`).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** パスワードが合っていればセッション文字列を返す */
export function createSession(password: string): string | null {
  const key = secret();
  if (!key) return null;
  if (!safeEqual(password, key)) return null;

  const exp = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  return `${exp}.${sign(exp, key)}`;
}

export function verifySession(value: string | undefined): boolean {
  const key = secret();
  if (!key || !value) return false;

  const dot = value.indexOf('.');
  if (dot === -1) return false;

  const exp = Number(value.slice(0, dot));
  if (!Number.isFinite(exp)) return false;
  if (!safeEqual(sign(exp, key), value.slice(dot + 1))) return false;
  return exp * 1000 >= Date.now();
}

/** サーバーコンポーネントから、いまログイン済みかを見る */
export async function isLoggedIn(): Promise<boolean> {
  const store = await cookies();
  return verifySession(store.get(ADMIN_COOKIE)?.value);
}

export const SESSION_MAX_AGE = SESSION_HOURS * 3600;
