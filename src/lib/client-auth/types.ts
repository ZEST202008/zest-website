/**
 * 導入企業側の担当者（クライアント画面にログインする人）。
 *
 * パスワードは持たない。ログインは毎回メールに届くリンクで行う。
 * 理由は3つ。
 *  - 保存するものが無いので、漏れる心配も再発行の手間も無い
 *  - 誰が編集したかがメールアドレスで必ず分かる（履歴の価値はここにある）
 *  - 退職時の権限剥奪が「一覧から消す」だけで済む
 */

export type MemberRole = 'admin' | 'editor' | 'viewer';

export interface Member {
  /** 小文字に正規化したメールアドレス。これが本人の識別子 */
  email: string;
  /** 表示名（履歴や通知に出る） */
  name?: string;
  /**
   * admin  = editor に加えて、担当者の追加・削除ができる
   * editor = 会社情報・訂正・見た目・通知先・取り込み元を変更できる
   * viewer = 会話ログと現状の閲覧のみ
   */
  role: MemberRole;
  addedAt: string;
  lastLoginAt?: string;
  /** 一時的に止める場合。消さずに無効化したいとき */
  disabled?: boolean;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** 形のおかしなアドレスを弾く（厳密な検証はしない。送って届かなければ分かる） */
export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  admin: '管理者',
  editor: '編集可',
  viewer: '閲覧のみ',
};

export function isRole(value: string): value is MemberRole {
  return value === 'admin' || value === 'editor' || value === 'viewer';
}
