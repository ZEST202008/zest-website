/**
 * 画面からの設定変更を受ける1か所。
 *
 * /admin（ZEST社内）と /client（導入先）の両方がここを通る。処理を分けると
 * 片方だけ直して食い違う事故が起きるので、違いは scope だけにしている。
 *
 * 事実（会社情報・訂正）はここでは扱わない。lib/knowledge/edit.ts を通して
 * 履歴と通知を残す必要があるため。
 */

import { TenantConfig, NotificationTarget, NotificationEvent, isValidSlug } from './types';
import { saveTenant, getTenant } from './store';
import { EditScope, applyTenantPatch } from './fields';
import { resolveTargets } from '../notify';
import { getSources, upsertSource, removeSource, nextSourceId } from '../knowledge/store';
import { syncTenantKnowledge } from '../knowledge/sync';
import { KnowledgeSource, KnowledgeSourceType, CORRECTION_SOURCE_ID } from '../knowledge/types';
import { addMember, removeMember, setMemberDisabled, getMembers } from '../client-auth/members';
import { MemberRole, isRole, looksLikeEmail } from '../client-auth/types';
import { randomUUID } from 'node:crypto';

export interface ManageContext {
  tenant: TenantConfig;
  scope: EditScope;
  /** 担当者の席を増減してよいか（ZESTは常に可、先方は管理者のみ） */
  canManageMembers: boolean;
}

export type ManageResult =
  | { ok: true; message: string; data?: unknown }
  | { ok: false; error: string; status: number; errors?: Record<string, string> };

const deny = (error: string, status = 403): ManageResult => ({ ok: false, error, status });

function str(payload: Record<string, unknown>, key: string): string {
  const v = payload[key];
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * 旧形式のSlack設定しか持たないテナントに、初めて通知先を足すときの保険。
 *
 * resolveTargets は notifications が1件でもあるとそちらだけを見るため、
 * 何もせずに足すと旧設定の通知が黙って止まる。先に現在の実態を
 * notifications へ写しておく。
 */
function materializeChannels(tenant: TenantConfig): NotificationTarget[] {
  if (tenant.notifications && tenant.notifications.length > 0) return tenant.notifications;
  return [...resolveTargets(tenant)];
}

async function handleChannelAdd(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const type = str(payload, 'type');
  const events = Array.isArray(payload.events)
    ? (payload.events.filter(
        (e): e is NotificationEvent =>
          e === 'escalation' || e === 'digest' || e === 'knowledge_changed'
      ) as NotificationEvent[])
    : [];
  if (events.length === 0) return deny('受け取る出来事を1つ以上選んでください', 400);

  const label = str(payload, 'label');
  let target: NotificationTarget;

  switch (type) {
    case 'slack': {
      const webhookUrl = str(payload, 'webhookUrl');
      if (!webhookUrl.startsWith('https://')) return deny('Webhook URLを確認してください', 400);
      const groupId = str(payload, 'groupId');
      target = { type: 'slack', webhookUrl, ...(groupId ? { groupId } : {}), events };
      break;
    }
    case 'teams': {
      const webhookUrl = str(payload, 'webhookUrl');
      if (!webhookUrl.startsWith('https://')) return deny('Webhook URLを確認してください', 400);
      const format = str(payload, 'format') === 'messagecard' ? 'messagecard' : 'adaptive';
      target = { type: 'teams', webhookUrl, format, events };
      break;
    }
    case 'email': {
      const to = str(payload, 'to')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (to.length === 0) return deny('宛先を入力してください', 400);
      const bad = to.find((a) => !looksLikeEmail(a));
      if (bad) return deny(`メールアドレスの形式が正しくありません: ${bad}`, 400);
      target = { type: 'email', to, events };
      break;
    }
    case 'webhook': {
      const url = str(payload, 'url');
      if (!url.startsWith('https://')) return deny('URLを確認してください', 400);
      const secret = str(payload, 'secret');
      target = { type: 'webhook', url, ...(secret ? { secret } : {}), events };
      break;
    }
    default:
      return deny('通知先の種類を選んでください', 400);
  }

  if (label) target.label = label;
  ctx.tenant.notifications = [...materializeChannels(ctx.tenant), target];
  await saveTenant(ctx.tenant);
  return { ok: true, message: `通知先を追加しました（${type}）` };
}

async function handleChannelRemove(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const index = Number(payload.index);
  const channels = materializeChannels(ctx.tenant);
  if (!Number.isInteger(index) || index < 0 || index >= channels.length) {
    return deny('その通知先は見つかりません', 404);
  }
  ctx.tenant.notifications = channels.filter((_, i) => i !== index);
  await saveTenant(ctx.tenant);
  return { ok: true, message: '通知先を削除しました' };
}

async function handleSourceAdd(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const type = str(payload, 'type') as KnowledgeSourceType;
  if (!['site', 'gdoc', 'notion', 'text'].includes(type)) {
    return deny('取り込み元の種類を選んでください', 400);
  }
  const url = str(payload, 'url');
  if (type !== 'text' && !url) return deny('URLを入力してください', 400);
  if ((type === 'site' || type === 'gdoc') && !url.startsWith('https://')) {
    return deny('https:// から始まるURLを入力してください', 400);
  }

  const sources = await getSources(ctx.tenant.slug);
  const source: KnowledgeSource = {
    id: nextSourceId(sources, type),
    type,
    label: str(payload, 'label') || (type === 'site' ? 'サイト' : type),
    ...(url ? { url } : {}),
    ...(type === 'site' && payload.maxPages ? { maxPages: Number(payload.maxPages) } : {}),
    ...(type === 'text' ? { text: str(payload, 'text') } : {}),
  };
  await upsertSource(ctx.tenant.slug, source);

  // サイトとドキュメントは、追加した直後に1度読んでおく。
  // 設定しただけで中身が入らないと、動いているのか分からないため。
  if (type === 'site' || type === 'gdoc' || type === 'notion') {
    const results = await syncTenantKnowledge(ctx.tenant, { force: true });
    const mine = results.find((r) => r.id === source.id);
    return {
      ok: true,
      message: mine
        ? `取り込み元を追加しました（${mine.status}${mine.detail ? `：${mine.detail}` : ''}）`
        : '取り込み元を追加しました',
    };
  }
  return { ok: true, message: '取り込み元を追加しました' };
}

async function handleSourceRemove(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const id = str(payload, 'id');
  if (id === CORRECTION_SOURCE_ID) {
    return deny('「訂正・補足」は知識の編集画面から内容を空にしてください', 400);
  }
  const removed = await removeSource(ctx.tenant.slug, id);
  if (!removed) return deny('その取り込み元は見つかりません', 404);
  return { ok: true, message: '取り込み元を削除しました' };
}

async function handleMemberAdd(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const email = str(payload, 'email').toLowerCase();
  if (!looksLikeEmail(email)) return deny('メールアドレスの形式が正しくありません', 400);

  const roleRaw = str(payload, 'role') || 'editor';
  if (!isRole(roleRaw)) return deny('権限を選んでください', 400);

  const name = str(payload, 'name');
  await addMember({
    slug: ctx.tenant.slug,
    email,
    ...(name ? { name } : {}),
    role: roleRaw as MemberRole,
  });
  return { ok: true, message: `${email} を追加しました` };
}

async function handleMemberRemove(
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const email = str(payload, 'email').toLowerCase();

  // 最後の管理者を外すと、先方は誰も席を増やせなくなる。
  // ZEST側からは復旧できるが、先方の画面だけで詰むのは避ける。
  if (ctx.scope === 'client') {
    const members = await getMembers(ctx.tenant.slug);
    const admins = members.filter((m) => m.role === 'admin' && !m.disabled);
    if (admins.length <= 1 && admins[0]?.email === email) {
      return deny('最後の管理者は外せません。先に別の管理者を追加してください。', 400);
    }
  }

  const removed = await removeMember(ctx.tenant.slug, email);
  if (!removed) return deny('その担当者は見つかりません', 404);
  return { ok: true, message: `${email} を削除しました` };
}

export async function runManageAction(
  action: string,
  payload: Record<string, unknown>,
  ctx: ManageContext
): Promise<ManageResult> {
  const zestOnly = () => ctx.scope === 'zest';
  const memberOk = () => ctx.scope === 'zest' || ctx.canManageMembers;

  switch (action) {
    case 'settings': {
      const patch = (payload.patch ?? {}) as Record<string, string>;
      const result = applyTenantPatch(ctx.tenant, patch, ctx.scope);
      if (!result.ok) {
        return { ok: false, error: '入力を確認してください', status: 400, errors: result.errors };
      }
      if (result.changed.length === 0) return { ok: true, message: '変更はありません' };
      await saveTenant(ctx.tenant);
      return { ok: true, message: `保存しました（${result.changed.join('・')}）` };
    }

    case 'channel.add':
      return handleChannelAdd(payload, ctx);
    case 'channel.remove':
      return handleChannelRemove(payload, ctx);

    case 'source.add':
      return handleSourceAdd(payload, ctx);
    case 'source.remove':
      return handleSourceRemove(payload, ctx);
    case 'source.sync': {
      const results = await syncTenantKnowledge(ctx.tenant, { force: true });
      return {
        ok: true,
        message:
          results.length === 0
            ? '取り込み元がありません'
            : results
                .map((r) => `${r.id}: ${r.status}${r.detail ? `（${r.detail}）` : ''}`)
                .join(' / '),
        data: results,
      };
    }

    case 'member.add':
      if (!memberOk()) return deny('担当者を追加する権限がありません');
      return handleMemberAdd(payload, ctx);
    case 'member.remove':
      if (!memberOk()) return deny('担当者を削除する権限がありません');
      return handleMemberRemove(payload, ctx);

    case 'suspend': {
      if (!zestOnly()) return deny('この操作はZESTのみ行えます');
      ctx.tenant.isActive = false;
      ctx.tenant.suspendedAt = ctx.tenant.suspendedAt ?? new Date().toISOString();
      await saveTenant(ctx.tenant);
      return { ok: true, message: '停止しました' };
    }
    case 'resume': {
      if (!zestOnly()) return deny('この操作はZESTのみ行えます');
      ctx.tenant.isActive = true;
      delete ctx.tenant.suspendedAt;
      await saveTenant(ctx.tenant);
      return { ok: true, message: '再開しました' };
    }

    default:
      return deny('不明な操作です', 400);
  }
}

/** 新しい導入先を1社作る（ZESTのみ） */
export async function createTenant(payload: Record<string, unknown>): Promise<ManageResult> {
  const slug = str(payload, 'slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return deny('識別子は半角英小文字・数字・ハイフンで3〜32文字にしてください', 400);
  }
  if (await getTenant(slug)) return deny(`${slug} は既に使われています`, 400);

  const companyName = str(payload, 'companyName');
  if (!companyName) return deny('会社名を入力してください', 400);

  const origin = str(payload, 'origin');
  if (origin && !origin.startsWith('https://')) {
    return deny('サイトのURLは https:// から始めてください', 400);
  }

  const now = new Date().toISOString();
  const tenant: TenantConfig = {
    slug,
    companyName,
    displayName: str(payload, 'displayName') || `${companyName} サポート`,
    greeting:
      str(payload, 'greeting') ||
      `こんにちは！${companyName}のAIアシスタントです。お気軽にご質問ください。`,
    isActive: true,
    ...(origin ? { siteUrl: origin } : {}),
    allowedOrigins: origin ? [origin] : [],
    // 担当者の返信リンクに使う鍵。テナントごとに別の値にする
    replySecret: randomUUID().replace(/-/g, ''),
    servicePlan: 'managed',
    createdAt: now,
    updatedAt: now,
  };

  await saveTenant(tenant);
  return { ok: true, message: `${companyName} を作成しました`, data: { slug } };
}
