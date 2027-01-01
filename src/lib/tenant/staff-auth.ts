/**
 * スタッフ返信APIの認可。
 *
 * 【方式】
 * テナント固有の鍵で「テナント＋セッションID」に署名したトークンを検証する。
 * つまりトークンは1セッション専用で、URLのsessionIdを書き換えても通らない。
 * 例外は設けない。以前は自社に限り旧共有トークンも受け付けていたが、
 * 移行期間が終わったので外した。
 */

import { NextRequest } from 'next/server';
import { getActiveTenant } from './store';
import { verifyReplyToken } from './signing';
import { readTenantSlug } from './resolve';
import { TenantConfig } from './types';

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

  const result = verifyReplyToken(tenant.replySecret, tenant.slug, sessionId, token);
  if (result === 'ok') return { ok: true, tenant };
  if (result === 'expired') {
    return { ok: false, tenant, reason: 'expired' };
  }

  return { ok: false, tenant, reason: 'invalid_token' };
}
