/**
 * クライアント画面のログイン（メールのリンク方式）。
 *
 * 【流れ】
 *  1. メールアドレスを入れる → 有効15分・1回限りのリンクをメールで送る
 *  2. リンクを開く → 12時間有効のセッションCookieを置く
 *  3. 画面を開くたびに、担当者一覧で権限を確かめる
 *
 * リンクを1回限りにするため、発行時に使い捨ての文字列（nonce）をKVに置き、
 * 使った瞬間に取り出して消す（GETDEL）。取り出せなければ、使用済みか期限切れ。
 *
 * CLIENT_AUTH_SECRET が未設定のときはクライアント画面ごと閉じる。
 * 鍵が無い状態で推測しやすいリンクを配ってしまわないため。
 */

import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { kvPipeline, kvCommand } from '../kv-rest';

export const CLIENT_COOKIE = 'zest_client';

/** リンクの有効時間。短いほど安全だが、メールの遅延を考えて15分 */
const LINK_TTL_SECONDS = 15 * 60;
/** ログイン後のセッション。業務時間内に入れ直しが起きない程度 */
const SESSION_HOURS = 12;

export const CLIENT_SESSION_MAX_AGE = SESSION_HOURS * 3600;

function secret(): string | null {
  return process.env.CLIENT_AUTH_SECRET || null;
}

export function isClientAuthConfigured(): boolean {
  return !!secret();
}

function sign(payload: string, key: string): string {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

const encode = (value: string) => Buffer.from(value, 'utf8').toString('base64url');
const decode = (value: string) => Buffer.from(value, 'base64url').toString('utf8');

const nonceKey = (nonce: string) => `client:login:${nonce}`;

// ── ログインリンク ──────────────────────────────────

/**
 * ログイン用のトークンを作る。
 * 1回限りにするため、使い捨ての文字列をKVに置く（15分で自然に消える）。
 */
export async function createLoginToken(email: string): Promise<string | null> {
  const key = secret();
  if (!key) return null;

  const nonce = randomBytes(16).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS;
  const payload = `${exp}.${nonce}.${encode(email)}`;

  const stored = await kvPipeline(
    [['SET', nonceKey(nonce), email, 'EX', LINK_TTL_SECONDS]],
    'createLoginToken'
  );
  // 使い捨ての印を置けないと「1回限り」が守れないので、リンクは出さない
  if (!stored) return null;

  return `${payload}.${sign(payload, key)}`;
}

/**
 * ログイン用トークンを使う。成功したらメールアドレスを返す。
 * 一度使うと同じリンクでは入れない。
 */
export async function consumeLoginToken(token: string): Promise<string | null> {
  const key = secret();
  if (!key) return null;

  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [expStr, nonce, emailPart, signature] = parts;

  const exp = Number(expStr);
  if (!Number.isFinite(exp)) return null;
  if (!safeEqual(sign(`${expStr}.${nonce}.${emailPart}`, key), signature)) return null;
  if (exp * 1000 < Date.now()) return null;

  // 使い捨ての印を取り出して消す。取り出せなければ使用済み
  const stored = await kvCommand<string>(['GETDEL', nonceKey(nonce)], 'consumeLoginToken');
  if (!stored) return null;

  const email = decode(emailPart);
  if (stored !== email) return null;
  return email;
}

// ── セッション ────────────────────────────────────

export function createClientSession(email: string): string | null {
  const key = secret();
  if (!key) return null;
  const exp = Math.floor(Date.now() / 1000) + CLIENT_SESSION_MAX_AGE;
  const payload = `${exp}.${encode(email)}`;
  return `${payload}.${sign(`client:${payload}`, key)}`;
}

/** セッションCookieからメールアドレスを取り出す。不正・期限切れは null */
export function verifyClientSession(value: string | undefined): string | null {
  const key = secret();
  if (!key || !value) return null;

  const parts = value.split('.');
  if (parts.length !== 3) return null;
  const [expStr, emailPart, signature] = parts;

  const exp = Number(expStr);
  if (!Number.isFinite(exp)) return null;
  if (!safeEqual(sign(`client:${expStr}.${emailPart}`, key), signature)) return null;
  if (exp * 1000 < Date.now()) return null;

  return decode(emailPart);
}

/** サーバーコンポーネントから、いま誰としてログインしているかを見る */
export async function currentClientEmail(): Promise<string | null> {
  const store = await cookies();
  return verifyClientSession(store.get(CLIENT_COOKIE)?.value);
}
