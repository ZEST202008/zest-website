/**
 * スタッフ返信APIの認可。
 *
 * 【方式】
 * テナント固有の鍵で「テナント＋セッションID」に署名したトークンを検証する。
 * つまりトークンは1セッション専用で、URLのsessionIdを書き換えても通らない。
 *
 * 【移行期の例外】
 * 旧方式の共有トークン（STAFF_REPLY_TOKEN）は、既にSlackへ投稿済みの
 * 返信リンクを生かすため、既定テナント（自社）に限り受け付ける。
 * セッションのTTLは7日なので、切り替えから7日経ったらこの例外は削除してよい。
 */

import { NextRequest } from 'next/server';
import { getActiveTenant, DEFAULT_TENANT_SLUG } from './store';
import { verifyReplyToken } from './signing';
import { readTenantSlug } from './resolve';
import { TenantConfig } from './types';

const LEGACY_SHARED_TOKEN = process.env.STAFF_REPLY_TOKEN;

export interface StaffAuthResult {
  ok: boolean;
  tenant?: TenantConfig;
  /** 認可できなかった理由。expired は画面で案内を変えるために区別する */
  reason?: 'tenant_not_found' | 'invalid_token' | 'expired';
}

export async function authorizeStaff(
  req: NextRequest,
  sessionId: string,
  token: string | null,
  bodyTenant?: unknown
): Promise<StaffAuthResult> {
  const slug = readTenantSlug(req, bodyTenant);
  const tenant = await getActiveTenant(slug);
  if (!tenant) return { ok: false, reason: 'tenant_not_found' };

  if (!token) return { ok: false, tenant, reason: 'invalid_token' };

  // 正式方式：セッションに紐づく署名トークン
  const result = verifyReplyToken(tenant.replySecret, tenant.slug, sessionId, token);
  if (result === 'ok') return { ok: true, tenant };
  if (result === 'expired') {
    return { ok: false, tenant, reason: 'expired' };
  }

  // 移行期のみ：自社の旧共有トークン
  if (
    tenant.slug === DEFAULT_TENANT_SLUG &&
    LEGACY_SHARED_TOKEN &&
    token === LEGACY_SHARED_TOKEN
  ) {
    console.warn('[staff-auth] legacy shared token was used. Re-issue the reply link.');
    return { ok: true, tenant };
  }

  return { ok: false, tenant, reason: 'invalid_token' };
}
