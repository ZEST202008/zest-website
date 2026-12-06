/**
 * テナント設定の読み書き（保存先は KV）。
 *
 * 【ZESTサイトを壊さないための約束】
 * KVに `tenant:zest` が1件も無い状態でも、既定テナント（ZEST自身）は
 * 環境変数から組み立てた設定で動く。つまりこの機能を入れただけでは
 * 既存サイトの挙動は変わらない。テナントレコードを作った時点で
 * そちらが優先される。
 */

import { kvGet, kvPipeline, kvSmembers, isKvConfigured } from '../kv-rest';
import { TenantConfig, isValidSlug } from './types';

/** 自社（ZEST）のテナントslug。環境変数で変更可能 */
export const DEFAULT_TENANT_SLUG = process.env.DEFAULT_TENANT_SLUG ?? 'zest';

const TENANT_INDEX_KEY = 'tenants';
const tenantKey = (slug: string) => `tenant:${slug}`;

// ── 1リクエスト内で何度も読むため、短時間だけメモリにキャッシュする ──
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { value: TenantConfig | null; at: number }>();

export function clearTenantCache(slug?: string): void {
  if (slug) cache.delete(slug);
  else cache.clear();
}

/**
 * 環境変数から組み立てた既定テナント（移行期の後方互換用）。
 *
 * KVにレコードが無いときだけ使われる。ここに値を足すより、
 * テナントレコードを作って運用するほうが本来の形。
 */
function builtinDefaultTenant(): TenantConfig {
  const now = new Date().toISOString();
  return {
    slug: DEFAULT_TENANT_SLUG,
    companyName: '株式会社ZEST',
    displayName: 'ZEST AIアシスタント',
    greeting:
      'こんにちは！株式会社ZESTのAIアシスタントです。サービスや料金、導入事例など、お気軽にご質問ください。',
    isActive: true,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com',
    brandColor: '#e04001',
    // 問い合わせ者へ送る通知メールの本文に出る。個人のアドレスは置かない。
    supportEmail: 'contact@zest2020.com',
    emailFromName: 'ZEST Inc.',
    emailFooter: '株式会社ZEST　〒107-0061 東京都港区北青山3-6-7',
    slack: {
      ...(process.env.SLACK_WEBHOOK_URL ? { webhookUrl: process.env.SLACK_WEBHOOK_URL } : {}),
      ...(process.env.SLACK_GROUP_ID ? { groupId: process.env.SLACK_GROUP_ID } : {}),
      ...(process.env.SLACK_LOG_WEBHOOK_URL
        ? { logWebhookUrl: process.env.SLACK_LOG_WEBHOOK_URL }
        : {}),
    },
    ...(process.env.NOTION_BLOG_DB_ID ? { notionBlogDbId: process.env.NOTION_BLOG_DB_ID } : {}),
    allowedOrigins: [process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com'],
    // 署名鍵が無いと返信リンクを発行できないため、移行期は既存トークンを流用する
    replySecret: process.env.STAFF_REPLY_TOKEN ?? '',
    createdAt: now,
    updatedAt: now,
  };
}

export interface GetTenantOptions {
  /**
   * キャッシュを使わずKVから読み直す。
   *
   * middleware と通常のリクエスト処理は別の実行環境で動くため、
   * 片方で設定を書き換えてももう片方のメモリキャッシュには伝わらない。
   * 停止がすぐ効かないと困る場所（埋め込みの入口）ではこれを使う。
   */
  fresh?: boolean;
}

/** テナント設定を取得する。存在しない場合は null（既定テナントのみ環境変数で補う） */
export async function getTenant(
  slug: string,
  options: GetTenantOptions = {}
): Promise<TenantConfig | null> {
  if (!isValidSlug(slug)) return null;

  const cached = cache.get(slug);
  if (!options.fresh && cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;

  let value: TenantConfig | null = null;
  if (isKvConfigured()) {
    const raw = await kvGet(tenantKey(slug));
    if (raw) {
      try {
        value = JSON.parse(raw) as TenantConfig;
        // 古いレコードに allowedOrigins が無い場合の保険
        if (!Array.isArray(value.allowedOrigins)) value.allowedOrigins = [];
      } catch (err) {
        console.error('[tenant] failed to parse config:', slug, err);
        value = null;
      }
    }
  }

  if (!value && slug === DEFAULT_TENANT_SLUG) {
    value = builtinDefaultTenant();
  }

  cache.set(slug, { value, at: Date.now() });
  return value;
}

/** 稼働中のテナントのみ返す（停止中は null） */
export async function getActiveTenant(
  slug: string,
  options: GetTenantOptions = {}
): Promise<TenantConfig | null> {
  const tenant = await getTenant(slug, options);
  if (!tenant || !tenant.isActive) return null;
  return tenant;
}

/**
 * 登録済みテナントのslug一覧。
 *
 * 自社（既定テナント）は必ず含める。レコードを持たず環境変数だけで
 * 動いているため索引に入っておらず、そのままだと導入先を1社作った瞬間に
 * 一覧から自社が消えてしまう（自社の設定を画面から開けなくなる）。
 */
export async function listTenantSlugs(): Promise<string[]> {
  if (!isKvConfigured()) return [DEFAULT_TENANT_SLUG];
  const slugs = await kvSmembers(TENANT_INDEX_KEY);
  return [...new Set([DEFAULT_TENANT_SLUG, ...slugs])].sort();
}

/** テナント設定を保存する（新規・更新の両方） */
export async function saveTenant(tenant: TenantConfig): Promise<boolean> {
  if (!isValidSlug(tenant.slug)) {
    throw new Error(`invalid slug: ${tenant.slug}`);
  }
  const ok = await kvPipeline(
    [
      ['SET', tenantKey(tenant.slug), JSON.stringify({ ...tenant, updatedAt: new Date().toISOString() })],
      ['SADD', TENANT_INDEX_KEY, tenant.slug],
    ],
    'saveTenant'
  );
  clearTenantCache(tenant.slug);
  return ok;
}
