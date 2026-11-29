/**
 * 通知の振り分け確認用（検証専用）。
 *   node scripts/sink.mjs を別ターミナルで起動してから
 *   npx tsx scripts/check-notify.mts
 */
import { notifyEscalation, notifyDigest, resolveTargets } from '../src/lib/notify';
import { DEFAULT_TENANT_SLUG } from '../src/lib/tenant/store';
import type { TenantConfig } from '../src/lib/tenant/types';
import type { ChatSession } from '../src/lib/kv';

const SINK = 'http://localhost:7799';

const tenant: TenantConfig = {
  slug: 'acme',
  companyName: '株式会社ACME',
  displayName: 'ACMEサポート',
  greeting: 'こんにちは',
  isActive: true,
  brandColor: '#0055aa',
  siteUrl: 'https://www.acme.co.jp',
  allowedOrigins: ['https://www.acme.co.jp'],
  replySecret: 'test-secret',
  notifications: [
    { type: 'slack', webhookUrl: `${SINK}/slack`, groupId: 'S123', events: ['escalation'] },
    { type: 'teams', webhookUrl: `${SINK}/teams-adaptive`, events: ['escalation'] },
    { type: 'teams', webhookUrl: `${SINK}/teams-messagecard`, format: 'messagecard', events: ['escalation'] },
    { type: 'webhook', url: `${SINK}/hook`, secret: 'shared-key', events: ['escalation', 'digest'] },
    { type: 'email', to: ['sales@acme.co.jp'], events: ['escalation'] },
  ],
  createdAt: '',
  updatedAt: '',
};

// 旧形式しか持たないテナント（後方互換の確認）
const legacyTenant: TenantConfig = {
  ...tenant,
  slug: 'legacy',
  notifications: undefined,
  slack: { webhookUrl: `${SINK}/legacy-slack`, groupId: 'S999', logWebhookUrl: `${SINK}/legacy-digest` },
};

const session: ChatSession = {
  sessionId: 'sess-1',
  tenantSlug: 'acme',
  escalated: true,
  contactInfo: { company: '株式会社テスト', name: '田中', email: 'tanaka@test.co.jp' },
  staffMessages: [],
  visitorMessages: [],
  messages: [
    { role: 'user', content: 'コーヒーマシンの料金を知りたいです' },
    { role: 'assistant', content: '月額12,000円です' },
  ],
  createdAt: new Date().toISOString(),
  lastActivityAt: new Date().toISOString(),
};

// 自社（既定テナント）。KVにレコードが無く環境変数だけで動いている状態を模す
const defaultTenant: TenantConfig = {
  ...legacyTenant,
  slug: DEFAULT_TENANT_SLUG,
  companyName: '株式会社ZEST',
};

async function main() {
  console.log('── 旧形式テナントの宛先解決 ──');
  for (const t of resolveTargets(legacyTenant)) {
    console.log(`  ${t.type} / ${(t.events ?? ['escalation']).join(',')} / ${t.label ?? ''}`);
  }

  console.log('\n── 自社（既定テナント）の宛先解決 ──');
  const defaults = resolveTargets(defaultTenant);
  for (const t of defaults) {
    console.log(`  ${t.type} / ${(t.events ?? ['escalation']).join(',')} / ${t.label ?? ''}`);
  }

  // 導入先の編集を自社が受け取れること。レコードを作るまでの経路なので、
  // ここが落ちると「黙って変わる」状態に戻る
  const watches = defaults.some((t) => (t.events ?? []).includes('knowledge_changed'));
  console.log(`  ${watches ? '✓' : '✗'} 自社は knowledge_changed を受け取る`);

  const clientWatches = resolveTargets(legacyTenant).some((t) =>
    (t.events ?? []).includes('knowledge_changed')
  );
  console.log(`  ${!clientWatches ? '✓' : '✗'} 導入先の旧設定は巻き込まれない`);

  console.log('\n── エスカレーション送信 ──');
  for (const r of await notifyEscalation({
    tenant,
    reason: '会社名：株式会社テスト、担当：田中様、email: tanaka@test.co.jp — 料金の詳細を希望',
    messages: session.messages,
    sessionId: 'sess-1',
    replyUrl: 'https://www.zest2020.com/staff/reply/sess-1?tenant=acme&token=xxx',
  })) {
    console.log(`  ${r.ok ? '✓' : '✗'} ${r.type}${r.error ? ` — ${r.error}` : ''}`);
  }

  console.log('\n── 日次ダイジェスト送信 ──');
  for (const r of await notifyDigest({ tenant, dateKey: '2026-11-29', sessions: [session] })) {
    console.log(`  ${r.ok ? '✓' : '✗'} ${r.type}${r.error ? ` — ${r.error}` : ''}`);
  }
}

main();
