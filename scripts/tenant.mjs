#!/usr/bin/env node
/**
 * AIチャットアシスタントの導入企業（テナント）を管理するCLI。
 *
 * 新しい導入先を増やすときに、コードの変更とデプロイをしないで済むようにするためのもの。
 * 保存先は Upstash Redis（アプリ本体と同じKV）。
 *
 * 使い方:
 *   node scripts/tenant.mjs list
 *   node scripts/tenant.mjs show --slug acme
 *   node scripts/tenant.mjs create --slug acme --company "株式会社ACME" \
 *     --display "ACMEサポート" --origin https://www.acme.co.jp \
 *     --slack-webhook https://hooks.slack.com/services/xxx
 *   node scripts/tenant.mjs set --slug acme --color "#0055aa" --avatar https://acme.co.jp/icon.png
 *   node scripts/tenant.mjs set-profile --slug acme --file ./acme-profile.md
 *   node scripts/tenant.mjs add-channel --slug acme --type teams --webhook https://...
 *   node scripts/tenant.mjs add-channel --slug acme --type email --to sales@acme.co.jp --events escalation,digest
 *   node scripts/tenant.mjs add-channel --slug zest --type slack --webhook https://... --events knowledge_changed
 *   node scripts/tenant.mjs channels --slug acme
 *   node scripts/tenant.mjs members --slug acme
 *   node scripts/tenant.mjs add-member --slug acme --email tanaka@acme.co.jp --name 田中 --role editor
 *     （--role は admin / editor / viewer。admin は先方側で席の管理もできる）
 *   node scripts/tenant.mjs remove-member --slug acme --email tanaka@acme.co.jp
 *   node scripts/tenant.mjs history --slug acme
 *   node scripts/tenant.mjs set --slug acme --service-plan self --client-edit on
 *   node scripts/tenant.mjs add-source --slug acme --type site --url https://www.acme.co.jp
 *   node scripts/tenant.mjs add-source --slug acme --type gdoc --url https://docs.google.com/document/d/xxx/edit
 *   node scripts/tenant.mjs sources --slug acme
 *   node scripts/tenant.mjs sync --slug acme
 *   node scripts/tenant.mjs remove-channel --slug acme --index 1
 *   node scripts/tenant.mjs suspend --slug acme          # 解約: 即停止（データは残す）
 *   node scripts/tenant.mjs resume  --slug acme          # 再開
 *   node scripts/tenant.mjs purge   --slug acme --confirm acme   # 完全削除
 *
 * 環境変数は .env.local から読む（KV_REST_API_URL / KV_REST_API_TOKEN）。
 */

import { readFileSync, existsSync } from 'node:fs';
import { randomUUID, createHmac } from 'node:crypto';
import { resolve } from 'node:path';

// ── .env.local の読み込み（依存パッケージなし）──────────────────
function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const [, key, rawValue] = m;
      if (process.env[key]) continue;
      process.env[key] = rawValue.replace(/^["']|["']$/g, '');
    }
  }
}
loadEnv();

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;
const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

if (!KV_URL || !KV_TOKEN) {
  console.error('KV_REST_API_URL / KV_REST_API_TOKEN が未設定です。`vercel env pull .env.local` を実行してください。');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${KV_TOKEN}`,
  'Content-Type': 'application/json',
};

async function kv(commands) {
  const res = await fetch(`${KV_URL}/pipeline`, {
    method: 'POST',
    headers,
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`KV error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function kvGet(key) {
  const [{ result }] = await kv([['GET', key]]);
  return result ?? null;
}

// ── 引数パース ──────────────────────────────────────────
function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

const VALID_SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

/**
 * 停止から完全削除までの既定の猶予日数。
 *
 * 解約直後に消すと「やはり戻したい」に応えられず、復旧できない問い合わせになる。
 * 一般的なSaaSも解約と削除を分けており（解約してもすぐには消さず、
 * 明示的な依頼か一定期間の経過で削除する）、それに合わせている。
 */
const DEFAULT_GRACE_DAYS = 30;

function daysSince(iso) {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

function tenantKey(slug) {
  return `tenant:${slug}`;
}

async function getTenant(slug) {
  const raw = await kvGet(tenantKey(slug));
  return raw ? JSON.parse(raw) : null;
}

async function putTenant(tenant) {
  tenant.updatedAt = new Date().toISOString();
  await kv([
    ['SET', tenantKey(tenant.slug), JSON.stringify(tenant)],
    ['SADD', 'tenants', tenant.slug],
  ]);
}

const sourcesKey = (slug) => `t:${slug}:knowledge:sources`;

async function getSources(slug) {
  const raw = await kvGet(sourcesKey(slug));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function putSources(slug, sources) {
  await kv([['SET', sourcesKey(slug), JSON.stringify(sources)]]);
}

function nextSourceId(sources, type) {
  return `${type}-${sources.filter((s) => s.id.startsWith(`${type}-`)).length + 1}`;
}

function describeSource(src) {
  const synced = src.syncedAt ? src.syncedAt.slice(0, 16).replace('T', ' ') : '未取得';
  const size = src.text ? `${src.text.length}文字` : '—';
  const state = src.lastError ? `⚠ ${src.lastError}` : '';
  return `  [${src.id.padEnd(10)}] ${src.type.padEnd(6)} ${synced.padEnd(17)} ${size.padEnd(9)} ${src.label}${state ? `\n               ${state}` : ''}`;
}

/** 同期は本体（サーバー）に実行させる。クロールの処理を二重に持たないため */
async function triggerSync(slug, id) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? APP_URL;
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('CRON_SECRET が未設定です。同期はサーバー側で実行するため必要です。');
    return;
  }
  const url = new URL('/api/sync-knowledge', base);
  url.searchParams.set('tenant', slug);
  url.searchParams.set('force', '1');
  if (id) url.searchParams.set('source', id);

  console.log(`同期を実行します: ${url.origin}${url.pathname}?tenant=${slug}`);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${secret}` } });
  const body = await res.text();
  if (!res.ok) {
    console.error(`失敗しました（HTTP ${res.status}）: ${body.slice(0, 300)}`);
    return;
  }
  try {
    const json = JSON.parse(body);
    for (const r of json.results ?? []) {
      for (const src of r.sources ?? []) {
        const mark = src.status === 'updated' ? '✓' : src.status === 'failed' ? '✗' : '-';
        console.log(`  ${mark} ${src.id} ${src.status}${src.detail ? ` — ${src.detail}` : ''}${src.chars ? ` (${src.chars}文字)` : ''}`);
      }
    }
  } catch {
    console.log(body.slice(0, 300));
  }
}

function embedSnippet(slug) {
  return `<script src="${APP_URL}/embed/${slug}/widget.js" async></script>`;
}

/**
 * 通知先の一覧。新形式（notifications）が無ければ旧形式のSlack設定から組み立てる。
 * アプリ本体の resolveTargets と同じ考え方。
 */
function effectiveChannels(t) {
  if (t.notifications?.length) return t.notifications;
  const legacy = [];
  if (t.slack?.webhookUrl) {
    legacy.push({ type: 'slack', webhookUrl: t.slack.webhookUrl, groupId: t.slack.groupId, events: ['escalation'], label: '旧設定（エスカレーション）' });
  }
  if (t.slack?.logWebhookUrl) {
    legacy.push({ type: 'slack', webhookUrl: t.slack.logWebhookUrl, events: ['digest'], label: '旧設定（日次ログ）' });
  }
  return legacy;
}

/** 宛先を読みやすい1行にする（URLやアドレスは伏せる） */
function describeChannel(c, i) {
  const events = (c.events ?? ['escalation']).join(',');
  const dest =
    c.type === 'email'
      ? `${c.to?.length ?? 0}件の宛先`
      : c.type === 'webhook'
        ? `${new URL(c.url).host}${c.secret ? '（署名あり）' : ''}`
        : `${new URL(c.webhookUrl).host}${c.groupId ? ` / mention:${c.groupId}` : ''}${c.format ? ` / ${c.format}` : ''}`;
  return `  [${i}] ${c.type.padEnd(7)} ${events.padEnd(20)} ${dest}${c.label ? `  — ${c.label}` : ''}`;
}

/** 設定から見て足りないもの（運用開始前の確認用） */
function missingItems(t) {
  const missing = [];
  if (!t.profile || !t.profile.trim()) missing.push('profile（会社・サービス情報。未設定だとAIが何も答えられない）');
  if (!effectiveChannels(t).some((c) => (c.events ?? ['escalation']).includes('escalation'))) {
    missing.push('通知先（add-channel で Slack / Teams / メール / Webhook を1つ以上）');
  }
  if (!t.allowedOrigins?.length) missing.push('allowedOrigins（埋め込みを許可するサイト）');
  if (!t.replySecret) missing.push('replySecret（返信リンクの署名鍵）');
  return missing;
}

function printTenant(t, status = null, sources = []) {
  const shown = {
    ...t,
    replySecret: t.replySecret ? `（設定済み・${t.replySecret.length}文字）` : '（未設定）',
    profile: t.profile ? `（${t.profile.length}文字）` : '（未設定）',
    notifications: `（${effectiveChannels(t).length}件・下に一覧）`,
    profileSources: `（${sources.length}件・下に一覧）`,
    slack: t.slack ? '（旧形式。下の一覧に反映済み）' : undefined,
  };
  console.log(JSON.stringify(shown, null, 2));

  console.log('\n責任分界:');
  console.log(`  運用プラン      : ${t.servicePlan === 'self' ? 'self（先方が自分で更新）' : 'managed（伴走型・既定）'}`);
  console.log(`  先方の編集      : ${t.clientCanEdit === false ? 'off（ペンはZESTが持つ）' : 'on（既定）'}`);

  console.log('\n見た目:');
  console.log(`  アクセントカラー: ${t.brandColor ?? '（既定）'}`);
  console.log(`  ヘッダー色      : ${t.headerColor ?? '（既定の紺）'}`);
  console.log(`  アイコン画像    : ${t.avatarUrl ?? '（なし＝アクセントカラーの丸ボタン）'}`);
  console.log(`  吹き出し        : ${t.bubbleTitle ?? '（既定）'} / ${t.bubbleSubtitle ?? '（既定）'}`);
  console.log(`  配色            : ${t.colorScheme ?? 'light（既定）'}`);

  const channels = effectiveChannels(t);
  console.log(`\n通知先（${channels.length}件）:`);
  if (channels.length === 0) console.log('  （なし）');
  channels.forEach((c, i) => console.log(describeChannel(c, i)));

  if (status) {
    console.log(`\n直近の通知（${status.updatedAt?.slice(0, 16).replace('T', ' ')}）:`);
    for (const [event, records] of Object.entries(status.lastByEvent ?? {})) {
      for (const r of records) {
        console.log(`  ${r.ok ? '✓' : '✗'} ${event.padEnd(11)} ${r.type}${r.error ? ` — ${r.error}` : ''}`);
      }
    }
    if (status.failing?.length) {
      console.log(`  ⚠ 失敗したままの宛先が${status.failing.length}件あります（Webhookの失効を確認してください）`);
    }
  }

  if (sources.length) {
    console.log(`\n知識の取り込み元（${sources.length}件）:`);
    sources.forEach((src) => console.log(describeSource(src)));
  }

  console.log(`\n埋め込みタグ:\n  ${embedSnippet(t.slug)}`);
  const missing = missingItems(t);
  if (missing.length) {
    console.log('\n未設定の項目:');
    for (const m of missing) console.log(`  - ${m}`);
  } else {
    console.log('\n必要な項目はすべて設定済みです。');
  }
}

/** --key で渡された項目を設定に反映する */

// ── 担当者（クライアント画面に入る人）────────────────────────
const membersKey = (slug) => `t:${slug}:members`;
const emailIndexKey = (email) => `member:${email.trim().toLowerCase()}`;

async function getMembers(slug) {
  const raw = await kvGet(membersKey(slug));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function getEmailIndex(email) {
  const raw = await kvGet(emailIndexKey(email));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** 担当者一覧と、アドレスごとの逆引きを同時に書く（片方だけ残らないように） */
async function putMembers(slug, members, indexUpdates = []) {
  const commands = [['SET', membersKey(slug), JSON.stringify(members)]];
  for (const { email, slugs } of indexUpdates) {
    commands.push(
      slugs.length
        ? ['SET', emailIndexKey(email), JSON.stringify([...new Set(slugs)].sort())]
        : ['DEL', emailIndexKey(email)]
    );
  }
  await kv(commands);
}

/** 画面側（lib/client-auth/types.ts の ROLE_LABELS）と同じ呼び方にそろえる */
const ROLE_LABELS = { admin: '管理者', editor: '編集可', viewer: '閲覧のみ' };

function describeMember(m) {
  const flags = [ROLE_LABELS[m.role] ?? m.role, m.disabled ? '無効' : null]
    .filter(Boolean)
    .join('・');
  const last = m.lastLoginAt ? `最終ログイン ${m.lastLoginAt.slice(0, 16).replace('T', ' ')}` : '未ログイン';
  return `  ${m.email}${m.name ? `（${m.name}）` : ''}  ${flags}  ${last}`;
}

function applyFields(t, args) {
  if (args.company) t.companyName = args.company;
  if (args.display) t.displayName = args.display;
  if (args.greeting) t.greeting = args.greeting;
  if (args.persona) t.persona = args.persona;
  if (args.scope) t.scopeNote = args.scope;
  if (args.escalation) t.escalationPolicy = args.escalation;
  if (args.site) t.siteUrl = args.site;
  if (args.color) t.brandColor = args.color;
  if (args['header-color']) t.headerColor = args['header-color'];
  if (args.avatar) t.avatarUrl = args.avatar;
  if (args['bubble-title']) t.bubbleTitle = args['bubble-title'];
  if (args['bubble-subtitle']) t.bubbleSubtitle = args['bubble-subtitle'];
  if (args.scheme) {
    if (!['light', 'dark', 'auto'].includes(args.scheme)) {
      throw new Error('--scheme は light / dark / auto のいずれかです。');
    }
    t.colorScheme = args.scheme;
  }
  if (args['support-email']) t.supportEmail = args['support-email'];
  if (args['from-name']) t.emailFromName = args['from-name'];
  if (args['email-footer']) t.emailFooter = args['email-footer'];
  if (args.plan) t.plan = args.plan;
  if (args['service-plan']) {
    if (!['managed', 'self'].includes(args['service-plan'])) {
      throw new Error('--service-plan は managed / self のいずれかです。');
    }
    t.servicePlan = args['service-plan'];
  }
  if (args['client-edit']) {
    if (!['on', 'off'].includes(args['client-edit'])) {
      throw new Error('--client-edit は on / off のいずれかです。');
    }
    t.clientCanEdit = args['client-edit'] === 'on';
  }
  if (args['notion-db']) t.notionBlogDbId = args['notion-db'];

  if (args['slack-webhook']) t.slack = { ...t.slack, webhookUrl: args['slack-webhook'] };
  if (args['group-id']) t.slack = { ...t.slack, groupId: args['group-id'] };
  if (args['log-webhook']) t.slack = { ...t.slack, logWebhookUrl: args['log-webhook'] };

  // --origin は複数回またはカンマ区切りで指定できる
  if (args.origin) {
    const list = Array.isArray(args.origin) ? args.origin : String(args.origin).split(',');
    t.allowedOrigins = [
      ...new Set([...(t.allowedOrigins ?? []), ...list.map((o) => o.trim()).filter(Boolean)]),
    ];
  }
  if (args['profile-file']) {
    t.profile = readFileSync(resolve(args['profile-file']), 'utf8');
  }
  return t;
}

// ── コマンド ────────────────────────────────────────────
const args = parseArgs(process.argv.slice(2));
const command = args._[0];

async function main() {
  switch (command) {
    case 'list': {
      const [{ result: slugs }] = await kv([['SMEMBERS', 'tenants']]);
      if (!slugs || slugs.length === 0) {
        console.log('登録済みテナントはありません（自社は環境変数の既定値で動作中）。');
        return;
      }
      for (const slug of slugs.sort()) {
        const t = await getTenant(slug);
        if (!t) continue;
        const suspended = daysSince(t.suspendedAt);
        const state = t.isActive
          ? '稼働中'
          : suspended !== null
            ? `停止中(${suspended}日経過)`
            : '停止中';
        const flags = [state, t.plan ?? '-'].join(' / ');
        const missing = missingItems(t).length;
        console.log(
          `${slug.padEnd(16)} ${String(t.companyName).padEnd(20)} ${flags}` +
            (missing ? `  ⚠ 未設定${missing}件` : '')
        );
      }
      return;
    }

    case 'show': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      const rawStatus = await kvGet(`t:${args.slug}:notify:status`);
      printTenant(t, rawStatus ? JSON.parse(rawStatus) : null, await getSources(args.slug));
      return;
    }

    case 'sources': {
      const sources = await getSources(args.slug);
      console.log(`知識の取り込み元（${sources.length}件）:`);
      if (sources.length === 0) {
        console.log('  （なし）add-source で追加してください。');
      }
      sources.forEach((src) => console.log(describeSource(src)));
      return;
    }

    case 'add-source': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);

      const type = args.type;
      if (!['site', 'gdoc', 'notion', 'text'].includes(type)) {
        return console.error('--type は site / gdoc / notion / text のいずれかです。');
      }

      const sources = await getSources(args.slug);
      const source = { id: nextSourceId(sources, type), type, label: args.label ?? '' };

      if (type === 'text') {
        if (!args.file) return console.error('--file でテキストファイルを指定してください。');
        source.text = readFileSync(resolve(args.file), 'utf8');
        source.syncedAt = new Date().toISOString();
        source.label ||= `手入力（${args.file}）`;
      } else {
        if (!args.url) return console.error('--url は必須です。');
        source.url = args.url;
        source.label ||=
          type === 'site' ? `サイト（${args.url}）` : type === 'gdoc' ? 'Googleドキュメント' : 'Notion';
        if (type === 'site') source.maxPages = Number(args['max-pages'] ?? 15);
      }
      if (args['refresh-days']) source.refreshDays = Number(args['refresh-days']);

      sources.push(source);
      await putSources(args.slug, sources);
      console.log(`取り込み元を追加しました: ${source.id}（${source.label}）`);

      if (type === 'gdoc') {
        console.log('※ 先方に共有設定を「リンクを知っている全員が閲覧可」にしてもらってください。');
      }
      if (type !== 'text') {
        console.log(`いますぐ読み込むには: node scripts/tenant.mjs sync --slug ${args.slug}`);
      }
      return;
    }

    case 'remove-source': {
      const sources = await getSources(args.slug);
      const next = sources.filter((s) => s.id !== args.id);
      if (next.length === sources.length) {
        console.error(`見つかりません: ${args.id}`);
        sources.forEach((src) => console.log(describeSource(src)));
        return;
      }
      await putSources(args.slug, next);
      console.log(`取り込み元を削除しました: ${args.id}`);
      console.log('※ 連結済みの知識は次回の同期で作り直されます。');
      return;
    }

    case 'sync': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      await triggerSync(args.slug, args.id);
      return;
    }

    case 'create': {
      const slug = args.slug;
      if (!slug || !VALID_SLUG.test(slug)) {
        return console.error('--slug は半角英小文字・数字・ハイフンで3文字以上にしてください。');
      }
      if (await getTenant(slug)) {
        return console.error(`既に存在します: ${slug}（変更は set を使ってください）`);
      }
      if (!args.company) return console.error('--company は必須です。');

      const now = new Date().toISOString();
      let tenant = {
        slug,
        companyName: args.company,
        displayName: args.display ?? `${args.company} AIアシスタント`,
        greeting:
          args.greeting ??
          `こんにちは！${args.company}のAIアシスタントです。サービスについてお気軽にご質問ください。`,
        isActive: true,
        allowedOrigins: [],
        // 返信リンクの署名鍵。テナントごとに別の値を自動生成する
        replySecret: createHmac('sha256', randomUUID()).update(randomUUID()).digest('base64url'),
        createdAt: now,
        updatedAt: now,
      };
      tenant = applyFields(tenant, args);
      await putTenant(tenant);
      console.log(`作成しました: ${slug}\n`);
      printTenant(tenant);
      return;
    }

    case 'set': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      await putTenant(applyFields(t, args));
      console.log(`更新しました: ${args.slug}\n`);
      printTenant(await getTenant(args.slug));
      return;
    }

    case 'set-profile': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      if (!args.file) return console.error('--file でプロフィールのテキストファイルを指定してください。');
      t.profile = readFileSync(resolve(args.file), 'utf8');
      await putTenant(t);
      console.log(`プロフィールを更新しました: ${args.slug}（${t.profile.length}文字）`);
      return;
    }

    case 'channels': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      const channels = effectiveChannels(t);
      console.log(`通知先（${channels.length}件）:`);
      if (channels.length === 0) console.log('  （なし）');
      channels.forEach((c, i) => console.log(describeChannel(c, i)));
      return;
    }

    case 'add-channel': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);

      const type = args.type;
      if (!['slack', 'teams', 'email', 'webhook'].includes(type)) {
        return console.error('--type は slack / teams / email / webhook のいずれかです。');
      }

      const events = args.events
        ? String(args.events).split(',').map((e) => e.trim()).filter(Boolean)
        : ['escalation'];
      for (const e of events) {
        if (!['escalation', 'digest', 'knowledge_changed'].includes(e)) {
          return console.error(
            `--events に使えるのは escalation / digest / knowledge_changed です（受け取った値: ${e}）`
          );
        }
      }

      let channel;
      if (type === 'slack' || type === 'teams') {
        if (!args.webhook) return console.error('--webhook は必須です。');
        channel = { type, webhookUrl: args.webhook, events };
        if (type === 'slack' && args['group-id']) channel.groupId = args['group-id'];
        if (type === 'teams') channel.format = args.format === 'messagecard' ? 'messagecard' : 'adaptive';
      } else if (type === 'email') {
        if (!args.to) return console.error('--to は必須です（カンマ区切りで複数可）。');
        channel = {
          type,
          to: String(args.to).split(',').map((a) => a.trim()).filter(Boolean),
          events,
        };
      } else {
        if (!args.url) return console.error('--url は必須です。');
        channel = { type, url: args.url, events };
        if (args.secret) channel.secret = args.secret;
      }
      if (args.label) channel.label = args.label;

      // 旧形式のSlack設定しか無いテナントは、ここで新形式へ移し替える。
      // そうしないと notifications を持った時点で旧設定が無視され、通知が止まる。
      if (!t.notifications?.length) {
        t.notifications = effectiveChannels(t);
        if (t.notifications.length) {
          console.log(`旧形式のSlack設定 ${t.notifications.length}件を通知先リストへ移しました。`);
        }
      }
      t.notifications.push(channel);
      await putTenant(t);

      console.log(`通知先を追加しました: ${type}`);
      effectiveChannels(t).forEach((c, i) => console.log(describeChannel(c, i)));
      return;
    }

    case 'remove-channel': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      const index = Number(args.index);
      const channels = effectiveChannels(t);
      if (!Number.isInteger(index) || index < 0 || index >= channels.length) {
        console.error(`--index は 0〜${channels.length - 1} で指定してください。`);
        channels.forEach((c, i) => console.log(describeChannel(c, i)));
        return;
      }
      // 旧形式しか無い場合も、まず新形式へ移してから取り除く
      t.notifications = channels.filter((_, i) => i !== index);
      await putTenant(t);
      console.log(`通知先を削除しました: [${index}] ${channels[index].type}`);
      effectiveChannels(t).forEach((c, i) => console.log(describeChannel(c, i)));
      return;
    }

    case 'enable':
    case 'resume': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      t.isActive = true;
      delete t.suspendedAt;
      await putTenant(t);
      console.log(`${args.slug} を稼働中にしました。`);
      return;
    }

    case 'members': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      const members = await getMembers(args.slug);
      console.log(`${t.companyName} の担当者（${members.length}名）:`);
      if (members.length === 0) {
        console.log('  （なし）クライアント画面にはまだ誰も入れません。');
      }
      members.forEach((m) => console.log(describeMember(m)));
      console.log(`\n画面のURL: ${APP_URL}/client`);
      if (!process.env.CLIENT_AUTH_SECRET) {
        console.log('※ CLIENT_AUTH_SECRET が未設定のため、クライアント画面は閉じています。');
      }
      return;
    }

    case 'add-member': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      if (!args.email) return console.error('--email が必要です。');

      const email = String(args.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return console.error(`メールアドレスの形式が正しくありません: ${email}`);
      }
      const role = args.role ?? 'editor';
      if (!Object.hasOwn(ROLE_LABELS, role)) {
        return console.error('--role は admin / editor / viewer のいずれかです。');
      }

      const members = await getMembers(args.slug);
      const existing = members.find((m) => m.email === email);
      const member = {
        email,
        ...(args.name ? { name: String(args.name) } : existing?.name ? { name: existing.name } : {}),
        role,
        addedAt: existing?.addedAt ?? new Date().toISOString(),
        ...(existing?.lastLoginAt ? { lastLoginAt: existing.lastLoginAt } : {}),
      };
      const next = existing
        ? members.map((m) => (m.email === email ? member : m))
        : [...members, member];

      const slugs = [...(await getEmailIndex(email)), args.slug];
      await putMembers(args.slug, next, [{ email, slugs }]);

      console.log(`${existing ? '更新' : '追加'}しました: ${email}（${ROLE_LABELS[role]}）`);
      console.log(`${APP_URL}/client でメールアドレスを入れるとログインリンクが届きます。`);
      return;
    }

    case 'remove-member': {
      if (!args.email) return console.error('--email が必要です。');
      const email = String(args.email).trim().toLowerCase();
      const members = await getMembers(args.slug);
      const next = members.filter((m) => m.email !== email);
      if (next.length === members.length) return console.error(`登録がありません: ${email}`);

      const slugs = (await getEmailIndex(email)).filter((sl) => sl !== args.slug);
      await putMembers(args.slug, next, [{ email, slugs }]);
      console.log(`削除しました: ${email}`);
      return;
    }

    case 'disable-member':
    case 'enable-member': {
      if (!args.email) return console.error('--email が必要です。');
      const email = String(args.email).trim().toLowerCase();
      const disable = command === 'disable-member';
      const members = await getMembers(args.slug);
      if (!members.some((m) => m.email === email)) {
        return console.error(`登録がありません: ${email}`);
      }
      const next = members.map((m) => {
        if (m.email !== email) return m;
        const copy = { ...m };
        if (disable) copy.disabled = true;
        else delete copy.disabled;
        return copy;
      });
      await putMembers(args.slug, next);
      console.log(`${disable ? '無効にしました' : '有効に戻しました'}: ${email}`);
      return;
    }

    case 'history': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      const raw = await kvGet(`t:${args.slug}:knowledge:history`);
      const revisions = raw ? JSON.parse(raw) : [];
      console.log(`${t.companyName} の編集履歴（${revisions.length}件）:`);
      if (revisions.length === 0) console.log('  （なし）');
      for (const r of revisions) {
        const who = r.editor?.kind === 'zest' ? 'ZEST' : r.editor?.name ?? r.editor?.id ?? '不明';
        const delta = (r.afterChars ?? 0) - (r.before?.length ?? 0);
        console.log(
          `  ${r.at?.slice(0, 16).replace('T', ' ')}  ${r.label}  ${who}  ${delta >= 0 ? '+' : ''}${delta}文字${
            r.restoredFrom ? '（戻した記録）' : ''
          }${r.restorable ? '' : '（戻せない）'}`
        );
      }
      return;
    }

    case 'disable':
    case 'suspend': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);
      t.isActive = false;
      t.suspendedAt = t.suspendedAt ?? new Date().toISOString();
      await putTenant(t);
      console.log(`${args.slug} を停止しました（${t.suspendedAt}）。`);
      console.log('チャットは即座に出なくなりますが、データは残ります。');
      console.log(`完全に消す場合は猶予（既定${DEFAULT_GRACE_DAYS}日）の経過後に purge を実行してください。`);
      return;
    }

    case 'purge': {
      const t = await getTenant(args.slug);
      if (!t) return console.error(`見つかりません: ${args.slug}`);

      // 取り返しがつかないので、slugの再入力を必須にする
      if (args.confirm !== args.slug) {
        console.error('完全削除には --confirm <slug> が必要です。');
        console.error(`  node scripts/tenant.mjs purge --slug ${args.slug} --confirm ${args.slug}`);
        return;
      }

      const elapsed = daysSince(t.suspendedAt);
      const grace = Number(args.grace ?? DEFAULT_GRACE_DAYS);
      if (t.isActive && !args.force) {
        console.error('まだ稼働中です。先に suspend で停止してください（--force で上書き可）。');
        return;
      }
      if (elapsed !== null && elapsed < grace && !args.force) {
        console.error(`停止から${elapsed}日しか経っていません（猶予${grace}日）。`);
        console.error('先方の合意があり今すぐ消す場合は --force を付けてください。');
        return;
      }

      // t:<slug>:* の全キーを集める（会話・知識・日次ログ・レート制限）
      const keys = [];
      let cursor = '0';
      do {
        const [{ result }] = await kv([['SCAN', cursor, 'MATCH', `t:${args.slug}:*`, 'COUNT', 500]]);
        cursor = result?.[0] ?? '0';
        keys.push(...(result?.[1] ?? []));
      } while (cursor !== '0');

      // 担当者の逆引き（member:{email}）は t:{slug}:* の外にあるので別に片付ける
      const members = await getMembers(args.slug);
      const indexCommands = [];
      for (const m of members) {
        const rest = (await getEmailIndex(m.email)).filter((sl) => sl !== args.slug);
        indexCommands.push(
          rest.length
            ? ['SET', emailIndexKey(m.email), JSON.stringify(rest)]
            : ['DEL', emailIndexKey(m.email)]
        );
      }

      const commands = [...indexCommands];
      if (keys.length) commands.push(['DEL', ...keys]);
      commands.push(['DEL', tenantKey(args.slug)]);
      commands.push(['SREM', 'tenants', args.slug]);
      // 削除した事実だけを記録に残す（個人情報は含めない）
      commands.push([
        'SET',
        `purge-log:${args.slug}`,
        JSON.stringify({
          slug: args.slug,
          companyName: t.companyName,
          suspendedAt: t.suspendedAt ?? null,
          purgedAt: new Date().toISOString(),
          deletedKeyCount: keys.length + 1,
        }),
      ]);
      await kv(commands);

      console.log(`完全に削除しました: ${args.slug}`);
      console.log(`  削除したキー: ${keys.length + 1}件`);
      console.log(`  担当者の逆引き: ${indexCommands.length}件を整理`);
      console.log(`  記録: purge-log:${args.slug}`);
      console.log('※ Upstashのバックアップに残っている分はこの操作では消えません。');
      return;
    }

    default:
      console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 22).join('\n'));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
