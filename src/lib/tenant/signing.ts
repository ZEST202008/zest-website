/**
 * スタッフ返信リンクの署名。
 *
 * 【なぜ必要か】
 * 以前は STAFF_REPLY_TOKEN という共有の固定トークン1本をURLに載せていた。
 * これはURLのsessionIdを書き換えれば他のセッションにも返信できてしまうため、
 * 導入企業が複数になると「A社の担当者がB社のチャットに返信できる」状態になる。
 *
 * そこで「テナント＋セッションID＋期限」に対してテナント固有の鍵で署名し、
 * そのセッションでしか使えず、期限が切れたら使えないトークンにする。
 *
 * 【期限について】
 * 一般的なマジックリンクは5〜15分で失効させるが、この用途は会話1本に閉じた
 * リンクで、担当者が数時間〜数日かけて何度も開き直す。短すぎると使えないため、
 * 会話そのものの保持期間（既定7日）に合わせている。
 *
 * 形式: <失効時刻のUNIX秒>.<署名>
 */

import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

/** 既定の有効期間（日）。会話の保持期間に合わせる */
export const DEFAULT_REPLY_LINK_TTL_DAYS = 7;

function sign(secret: string, slug: string, sessionId: string, exp: number): string {
  return createHmac('sha256', secret)
    .update(`${slug}:${sessionId}:${exp}`)
    .digest('base64url');
}

/** 期限なしの旧形式（移行期のみ受け付ける） */
function signLegacy(secret: string, slug: string, sessionId: string): string {
  return createHmac('sha256', secret).update(`${slug}:${sessionId}`).digest('base64url');
}

/** テナント＋セッションに紐づく返信トークンを作る */
export function signReplyToken(
  secret: string,
  slug: string,
  sessionId: string,
  ttlDays: number = DEFAULT_REPLY_LINK_TTL_DAYS
): string {
  const exp = Math.floor(Date.now() / 1000) + Math.round(ttlDays * 86400);
  return `${exp}.${sign(secret, slug, sessionId, exp)}`;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  // 長さが違うと timingSafeEqual が例外を投げるため先に弾く
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export type VerifyResult = 'ok' | 'expired' | 'invalid';

/**
 * 返信トークンを検証する。
 * 期限切れは 'expired' として区別し、画面で「リンクの有効期限が切れました」と出せるようにする。
 */
export function verifyReplyToken(
  secret: string,
  slug: string,
  sessionId: string,
  token: string
): VerifyResult {
  if (!secret || !token) return 'invalid';

  const dot = token.indexOf('.');

  // 旧形式（期限なし）。移行期のあいだだけ受け付ける
  if (dot === -1) {
    return safeEqual(signLegacy(secret, slug, sessionId), token) ? 'ok' : 'invalid';
  }

  const exp = Number(token.slice(0, dot));
  const signature = token.slice(dot + 1);
  if (!Number.isFinite(exp)) return 'invalid';

  // 先に署名を確かめてから期限を見る（期限だけ書き換えても通らない）
  if (!safeEqual(sign(secret, slug, sessionId, exp), signature)) return 'invalid';
  if (exp * 1000 < Date.now()) return 'expired';
  return 'ok';
}

/** 新しいテナントを作るときの署名鍵を生成する */
export function generateReplySecret(): string {
  return createHmac('sha256', `${Date.now()}`).update(randomUUID()).digest('base64url');
}
