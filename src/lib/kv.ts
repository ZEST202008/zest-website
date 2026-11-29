/**
 * チャットの状態（セッション・知識・日次ログ）の保存。保存先は Upstash Redis。
 *
 * 【キーの構成】
 * すべてのキーに `t:{tenantSlug}:` を付け、テナント同士が混ざらないようにしている。
 *   t:{slug}:session:{sessionId}     会話1本（TTL 7日）
 *   t:{slug}:knowledge               AIに渡す知識
 *   t:{slug}:knowledge:synced_at     知識の最終同期日時
 *   t:{slug}:chatlog:{YYYY-MM-DD}    その日のセッションID一覧（TTL 2日）
 *   t:{slug}:sessions:index          新しい順のセッションID（クライアント画面の一覧用）
 *
 * 【既存ZESTデータの扱い】
 * 以前は接頭辞なし（`session:xxx` / `ai:knowledge` / `chatlog:xxx`）だった。
 * 既定テナントの読み取りだけ、新キーに無ければ旧キーも見る。
 * セッションのTTLは7日なので、7日経てば旧キーは自然に消える。
 * 知識は次回の同期で新キーに入る。
 */

import { kvGet, kvPipeline, kvSmembers, kvRateLimit, kvCommand, isKvConfigured } from './kv-rest';
import { DEFAULT_TENANT_SLUG } from './tenant/store';

export { isKvConfigured };

export interface StaffMessage {
  content: string;
  sentAt: string;
}

export interface VisitorMessage {
  content: string;
  sentAt: string;
}

export interface TranscriptMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatSession {
  sessionId: string;
  /** このセッションがどのテナントのものか。混線を防ぐため必ず保存する */
  tenantSlug: string;
  escalated: boolean;
  contactInfo: {
    name?: string;
    company?: string;
    email?: string;
  };
  staffMessages: StaffMessage[];
  visitorMessages: VisitorMessage[]; // エスカレーション後の訪問者メッセージ
  messages: TranscriptMessage[]; // AIとのやり取り全文（エスカレーション有無に関わらず記録）
  createdAt: string;
  lastActivityAt: string;
}

// ── キー ────────────────────────────────────────────
const sessionKey = (slug: string, id: string) => `t:${slug}:session:${id}`;
const knowledgeKey = (slug: string) => `t:${slug}:knowledge`;
const knowledgeSyncedAtKey = (slug: string) => `t:${slug}:knowledge:synced_at`;
const chatlogKey = (slug: string, dateKey: string) => `t:${slug}:chatlog:${dateKey}`;
const sessionIndexKey = (slug: string) => `t:${slug}:sessions:index`;

/** 既定テナントのみ、旧キー（接頭辞なし）も読む */
function legacyKeys(slug: string, kind: 'session' | 'knowledge' | 'synced_at' | 'chatlog', arg = ''): string | null {
  if (slug !== DEFAULT_TENANT_SLUG) return null;
  switch (kind) {
    case 'session':
      return `session:${arg}`;
    case 'knowledge':
      return 'ai:knowledge';
    case 'synced_at':
      return 'ai:knowledge:synced_at';
    case 'chatlog':
      return `chatlog:${arg}`;
  }
}

// ── セッション ──────────────────────────────────────

/** セッションを取得する */
export async function getSession(
  tenantSlug: string,
  sessionId: string
): Promise<ChatSession | null> {
  if (!isKvConfigured()) return null;

  let raw = await kvGet(sessionKey(tenantSlug, sessionId));
  if (!raw) {
    const legacy = legacyKeys(tenantSlug, 'session', sessionId);
    if (legacy) raw = await kvGet(legacy);
  }
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as ChatSession;
    // 旧セッションに無い項目の互換対応
    if (!session.visitorMessages) session.visitorMessages = [];
    if (!session.messages) session.messages = [];
    if (!session.tenantSlug) session.tenantSlug = tenantSlug;

    // 別テナントのセッションIDを渡された場合は無いものとして扱う
    if (session.tenantSlug !== tenantSlug) return null;

    return session;
  } catch {
    return null;
  }
}

/** 会話の既定の保持日数。テナント設定で上書きできる */
export const DEFAULT_SESSION_RETENTION_DAYS = 7;

/**
 * セッションを作成 or 更新する。
 * 保持期間はテナントごとに変えられる（契約で保持日数を決めている場合に使う）。
 */
export async function saveSession(
  session: ChatSession,
  retentionDays: number = DEFAULT_SESSION_RETENTION_DAYS
): Promise<void> {
  const ttlSeconds = Math.max(1, Math.round(retentionDays * 86400));
  await kvPipeline(
    [
      [
        'SET',
        sessionKey(session.tenantSlug, session.sessionId),
        JSON.stringify(session),
        'EX',
        ttlSeconds,
      ],
    ],
    'saveSession'
  );
}

/** スタッフメッセージを追加する */
export async function addStaffMessage(
  tenantSlug: string,
  sessionId: string,
  content: string,
  retentionDays?: number
): Promise<boolean> {
  const session = await getSession(tenantSlug, sessionId);
  if (!session) return false;

  session.staffMessages.push({ content, sentAt: new Date().toISOString() });
  session.lastActivityAt = new Date().toISOString();
  await saveSession(session, retentionDays);
  return true;
}

/** エスカレーション後の訪問者メッセージを追加する */
export async function addVisitorMessage(
  tenantSlug: string,
  sessionId: string,
  content: string,
  retentionDays?: number
): Promise<boolean> {
  const session = await getSession(tenantSlug, sessionId);
  if (!session) return false;

  session.visitorMessages.push({ content, sentAt: new Date().toISOString() });
  session.lastActivityAt = new Date().toISOString();
  await saveSession(session, retentionDays);
  return true;
}

// ── レート制限 ────────────────────────────────────────

/**
 * レート制限。テナントごとに別カウントにする（他社の利用で巻き添えにならないように）。
 *
 * @returns true = 制限超過（リクエストを拒否すべき）
 */
export async function checkRateLimit(
  ip: string,
  prefix = 'rl:chat',
  limit = 10,
  windowSec = 10,
  tenantSlug: string = DEFAULT_TENANT_SLUG
): Promise<boolean> {
  return kvRateLimit(`t:${tenantSlug}:${prefix}:${ip}`, limit, windowSec);
}

// ── AI 知識ベース ────────────────────────────────────

/** AIの知識文字列を取得する */
export async function getKnowledge(tenantSlug: string): Promise<string | null> {
  if (!isKvConfigured()) return null;
  const value = await kvGet(knowledgeKey(tenantSlug));
  if (value) return value;
  const legacy = legacyKeys(tenantSlug, 'knowledge');
  return legacy ? await kvGet(legacy) : null;
}

/** 最後に同期した日時を取得する */
export async function getKnowledgeSyncedAt(tenantSlug: string): Promise<string | null> {
  if (!isKvConfigured()) return null;
  const value = await kvGet(knowledgeSyncedAtKey(tenantSlug));
  if (value) return value;
  const legacy = legacyKeys(tenantSlug, 'synced_at');
  return legacy ? await kvGet(legacy) : null;
}

/** AIの知識文字列と同期日時をまとめて保存する */
export async function saveKnowledge(
  tenantSlug: string,
  knowledge: string,
  syncedAt: string
): Promise<void> {
  await kvPipeline(
    [
      ['SET', knowledgeKey(tenantSlug), knowledge],
      ['SET', knowledgeSyncedAtKey(tenantSlug), syncedAt],
    ],
    'saveKnowledge'
  );
}

// ── 会話ログ（日次Slackダイジェスト用） ────────────────────────

/** 日本時間（JST）基準の日付キー（YYYY-MM-DD）を返す */
export function getJstDateKey(date: Date = new Date()): string {
  return date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

/** その日にやり取りがあったセッションIDの一覧に追加する（TTL 2日） */
export async function addSessionToDailyIndex(
  tenantSlug: string,
  sessionId: string,
  dateKey: string
): Promise<void> {
  await kvPipeline(
    [
      ['SADD', chatlogKey(tenantSlug, dateKey), sessionId],
      ['EXPIRE', chatlogKey(tenantSlug, dateKey), 172800, 'NX'],
    ],
    'addSessionToDailyIndex'
  );
}

/** 指定日にやり取りがあったセッションIDの一覧を取得する */
export async function getDailySessionIds(
  tenantSlug: string,
  dateKey: string
): Promise<string[]> {
  const ids = await kvSmembers(chatlogKey(tenantSlug, dateKey));
  if (ids.length > 0) return ids;
  const legacy = legacyKeys(tenantSlug, 'chatlog', dateKey);
  return legacy ? await kvSmembers(legacy) : [];
}

// ── 会話の一覧（クライアント画面用） ──────────────────────

/**
 * 新しい順の索引にセッションを登録する。
 *
 * 日次ダイジェスト用の chatlog は2日で消える設計なので、
 * 「先方が画面で会話を振り返る」用途には別の索引を持つ。
 * セッション本体のTTLより長く持っても意味がないため、保持日数に合わせる。
 * 件数は新しい500件までに抑える（古いものはセッション自体が消えている）。
 */
export async function addSessionToIndex(
  tenantSlug: string,
  sessionId: string,
  retentionDays: number = DEFAULT_SESSION_RETENTION_DAYS
): Promise<void> {
  const key = sessionIndexKey(tenantSlug);
  const ttlSeconds = Math.max(1, Math.round(retentionDays * 86400)) + 86400;
  await kvPipeline(
    [
      ['ZADD', key, Date.now(), sessionId],
      ['ZREMRANGEBYRANK', key, 0, -501],
      ['EXPIRE', key, ttlSeconds],
    ],
    'addSessionToIndex'
  );
}

/** 新しい順のセッションID。本体が期限切れのIDも混じるため、読む側で除く */
export async function listRecentSessionIds(
  tenantSlug: string,
  limit = 50
): Promise<string[]> {
  if (!isKvConfigured()) return [];
  const ids = await kvCommand<string[]>(
    ['ZRANGE', sessionIndexKey(tenantSlug), 0, Math.max(0, limit - 1), 'REV'],
    'listRecentSessionIds'
  );
  return Array.isArray(ids) ? ids : [];
}

/** 新しい順の会話。すでに期限切れのものは落とす */
export async function listRecentSessions(
  tenantSlug: string,
  limit = 50
): Promise<ChatSession[]> {
  const ids = await listRecentSessionIds(tenantSlug, limit);
  if (ids.length === 0) return [];
  const sessions = await Promise.all(ids.map((id) => getSession(tenantSlug, id)));
  return sessions.filter((s): s is ChatSession => s !== null);
}
