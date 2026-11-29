/**
 * Upstash Redis REST API の最小クライアント。
 *
 * kv.ts と tenant/store.ts の両方から使うため、通信部分だけを切り出したもの。
 * パッケージは使わず fetch のみで動く（Vercel × Upstash 連携で入る環境変数を読む）。
 */

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;

export function isKvConfigured(): boolean {
  return !!(KV_URL && KV_TOKEN);
}

function headers() {
  return {
    Authorization: `Bearer ${KV_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

/** GET。キーが無い場合も通信失敗時も null を返す */
export async function kvGet(key: string): Promise<string | null> {
  if (!KV_URL || !KV_TOKEN) return null;
  try {
    const res = await fetch(`${KV_URL}/get/${encodeURIComponent(key)}`, {
      headers: headers(),
      cache: 'no-store',
    });
    const data = await res.json();
    return data.result ?? null;
  } catch {
    return null;
  }
}

/** SMEMBERS。失敗時は空配列 */
export async function kvSmembers(key: string): Promise<string[]> {
  if (!KV_URL || !KV_TOKEN) return [];
  try {
    const res = await fetch(`${KV_URL}/smembers/${encodeURIComponent(key)}`, {
      headers: headers(),
      cache: 'no-store',
    });
    const data = await res.json();
    return Array.isArray(data.result) ? data.result : [];
  } catch {
    return [];
  }
}

/**
 * 複数コマンドをまとめて実行する。
 * 失敗しても例外は投げず、ログに残して false を返す（呼び出し側の処理は続行させる）。
 */
export async function kvPipeline(
  commands: (string | number)[][],
  label = 'pipeline'
): Promise<boolean> {
  if (!KV_URL || !KV_TOKEN) return false;
  try {
    const res = await fetch(`${KV_URL}/pipeline`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(commands),
    });
    if (!res.ok) {
      console.error(`[kv] ${label} failed:`, res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[kv] ${label} error:`, err);
    return false;
  }
}

/**
 * INCR + EXPIRE NX によるレート制限。
 * limit 回を超えたら true（拒否すべき）。KV未設定・エラー時は false（制限しない）。
 */
export async function kvRateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<boolean> {
  if (!KV_URL || !KV_TOKEN) return false;
  try {
    const res = await fetch(`${KV_URL}/pipeline`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, windowSec, 'NX'],
      ]),
    });
    const data = await res.json();
    const count: number = data.result?.[0] ?? 1;
    return count > limit;
  } catch {
    return false;
  }
}
