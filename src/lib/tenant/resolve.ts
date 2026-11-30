/**
 * リクエストからテナントを特定する。
 *
 * 特定方法は3つ。上から順に見る。
 *   1. 明示指定（リクエストボディ or クエリの tenant）
 *   2. 埋め込みウィジェットのパス（/embed/{slug}）由来で付く X-Tenant ヘッダー
 *   3. 既定テナント（自社サイト）
 *
 * 2社目以降が入っても「指定が無ければ自社」に落ちるため、
 * 既存のZESTサイトからのリクエストは今までどおり動く。
 */

import { NextRequest } from 'next/server';
import { getActiveTenant, DEFAULT_TENANT_SLUG } from './store';
import { TenantConfig, isValidSlug } from './types';
import { builtinOrigins } from '../app-url';

export const TENANT_HEADER = 'x-tenant';

/** リクエストから slug だけを取り出す（検証はしない） */
export function readTenantSlug(
  req: NextRequest,
  bodyTenant?: unknown
): string {
  if (typeof bodyTenant === 'string' && isValidSlug(bodyTenant)) return bodyTenant;

  const fromQuery = new URL(req.url).searchParams.get('tenant');
  if (fromQuery && isValidSlug(fromQuery)) return fromQuery;

  const fromHeader = req.headers.get(TENANT_HEADER);
  if (fromHeader && isValidSlug(fromHeader)) return fromHeader;

  return DEFAULT_TENANT_SLUG;
}

/**
 * リクエストのテナント設定を取得する。
 * 存在しない・停止中の場合は null（呼び出し側で404/503を返す）。
 */
export async function resolveTenant(
  req: NextRequest,
  bodyTenant?: unknown
): Promise<TenantConfig | null> {
  return getActiveTenant(readTenantSlug(req, bodyTenant));
}

/**
 * 埋め込み元のオリジンが許可されているか。
 *
 * 自社サイト（同一オリジン）からの利用は常に許可する。
 * それ以外は allowedOrigins に登録されたものだけ。
 * 登録が空のテナントは「まだ埋め込み先未設定」とみなし、同一オリジンのみ許可。
 */
export function isOriginAllowed(tenant: TenantConfig, origin: string | null): boolean {
  if (!origin) return true; // 同一オリジンのfetchではOriginが付かないことがある
  // 埋め込みのiframeはプロダクト側から配信されるので、そのオリジンも常に許可する
  if (builtinOrigins().includes(origin)) return true;
  return tenant.allowedOrigins.some((allowed) => {
    try {
      return new URL(allowed).origin === origin;
    } catch {
      return false;
    }
  });
}
