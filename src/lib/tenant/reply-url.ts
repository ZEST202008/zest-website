/**
 * 担当者がチャットに返信するためのURLを作る。
 *
 * トークンはテナントの鍵で「テナント＋セッションID」に署名したもの。
 * URLのsessionIdを書き換えても他のセッションは開けない。
 */

import { TenantConfig } from './types';
import { signReplyToken } from './signing';

/** このアプリ（返信ページを置いている側）のURL */
const APP_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

export function buildStaffReplyUrl(tenant: TenantConfig, sessionId: string): string | null {
  if (!tenant.replySecret) return null;
  const token = signReplyToken(tenant.replySecret, tenant.slug, sessionId);
  const params = new URLSearchParams({ tenant: tenant.slug, token });
  return `${APP_URL}/staff/reply/${sessionId}?${params.toString()}`;
}
