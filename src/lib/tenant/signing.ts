/**
 * スタッフ返信リンクの署名。
 *
 * 【なぜ必要か】
 * 以前は STAFF_REPLY_TOKEN という共有の固定トークン1本をURLに載せていた。
 * これはURLのsessionIdを書き換えれば他のセッションにも返信できてしまうため、
 * 導入企業が複数になると「A社の担当者がB社のチャットに返信できる」状態になる。
 *
 * そこで「テナント＋セッションIDの組み合わせ」に対してテナント固有の鍵で
 * 署名し、そのセッションでしか使えないトークンにする。
 */

import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

/** テナント＋セッションに紐づく返信トークンを作る */
export function signReplyToken(secret: string, slug: string, sessionId: string): string {
  return createHmac('sha256', secret)
    .update(`${slug}:${sessionId}`)
    .digest('base64url');
}

/** 返信トークンを検証する。鍵・slug・sessionIdのどれかが違えば false */
export function verifyReplyToken(
  secret: string,
  slug: string,
  sessionId: string,
  token: string
): boolean {
  if (!secret || !token) return false;
  const expected = signReplyToken(secret, slug, sessionId);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  // 長さが違うと timingSafeEqual が例外を投げるため先に弾く
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** 新しいテナントを作るときの署名鍵を生成する */
export function generateReplySecret(): string {
  return createHmac('sha256', `${Date.now()}`)
    .update(randomUUID())
    .digest('base64url');
}
