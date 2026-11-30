/**
 * クライアント画面の入口チェック。
 *
 * 画面もAPIも必ずここを通す。見ているテナントが本当にその人のものか、
 * 編集してよい人かを毎回確かめる（Cookieにテナントを焼き込まないので、
 * 担当者一覧から外した瞬間に入れなくなる）。
 */

import { TenantConfig } from '../tenant/types';
import { getTenant } from '../tenant/store';
import { Editor } from '../knowledge/history';
import { findMember } from './members';
import { currentClientEmail } from './session';
import { Member } from './types';

export interface ClientContext {
  tenant: TenantConfig;
  member: Member;
  /** 事実を編集してよいか（権限＋テナント設定の両方を満たすとき） */
  canEdit: boolean;
  /** 担当者の追加・削除をしてよいか */
  canManageMembers: boolean;
}

/**
 * 編集してよいかの判定。
 *
 * clientCanEdit を false にしているテナント（ペンはZESTが持つ運用）では
 * editor 権限でも編集させない。既定は編集できる。
 */
export function canEdit(tenant: TenantConfig, member: Member): boolean {
  if (tenant.clientCanEdit === false) return false;
  return member.role === 'editor' || member.role === 'admin';
}

/**
 * 担当者を増やしたり外したりしてよいか。
 *
 * 自社の誰に見せるかは先方が決めることなので、管理者の権限を持つ人には
 * 開いている。ZEST側の設定（clientCanEdit）はここには掛けない。
 * あれは「事実を誰が書くか」の話で、席の管理とは別のため。
 */
export function canManageMembers(member: Member): boolean {
  return member.role === 'admin';
}

/** ログイン中の担当者としてこのテナントを開けるか。開けなければ null */
export async function requireClient(slug: string): Promise<ClientContext | null> {
  const email = await currentClientEmail();
  if (!email) return null;

  // 画面を開くたび権限を引き直す。設定の変更も保存直後から見えるようにする
  const [tenant, member] = await Promise.all([
    getTenant(slug, { fresh: true }),
    findMember(slug, email),
  ]);
  if (!tenant || !member) return null;

  return {
    tenant,
    member,
    canEdit: canEdit(tenant, member),
    canManageMembers: canManageMembers(member),
  };
}

/** 履歴・通知に載せる編集者の形にする */
export function asEditor(member: Member): Editor {
  return {
    kind: 'client',
    id: member.email,
    name: member.name ?? member.email,
  };
}
