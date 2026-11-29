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
 *   node scripts/tenant.mjs channels --slug acme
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
const APP_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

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

function printTenant(t) {
  const shown = {
    ...t,
    replySecret: t.replySecret ? `（設定済み・${t.replySecret.length}文字）` : '（未設定）',
    profile: t.profile ? `（${t.profile.length}文字）` : '（未設定）',
    notifications: `（${effectiveChannels(t).length}件・下に一覧）`,
    slack: t.slack ? '（旧形式。下の一覧に反映済み）' : undefined,
  };
  console.log(JSON.stringify(shown, null, 2));

  console.log('\n見た目:');
  console.log(`  アクセントカラー: ${t.brandColor ?? '（既定）'}`);
  console.log(`  ヘッダー色      : ${t.headerColor ?? '（既定の紺）'}`);
  console.log(`  アイコン画像    : ${t.avatarUrl ?? '（なし＝アクセントカラーの丸ボタン）'}`);
  console.log(`  吹き出し        : ${t.bubbleTitle ?? '（既定）'} / ${t.bubbleSubtitle ?? '（既定）'}`);

  const channels = effectiveChannels(t);
  console.log(`\n通知先（${channels.length}件）:`);
  if (channels.length === 0) console.log('  （なし）');
  channels.forEach((c, i) => console.log(describeChannel(c, i)));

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
  if (args['support-email']) t.supportEmail = args['support-email'];
  if (args['from-name']) t.emailFromName = args['from-name'];
  if (args['email-footer']) t.emailFooter = args['email-footer'];
  if (args.plan) t.plan = args.plan;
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
      printTenant(t);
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
        if (!['escalation', 'digest'].includes(e)) {
          return console.error(`--events に使えるのは escalation / digest です（受け取った値: ${e}）`);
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

      const commands = [];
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
