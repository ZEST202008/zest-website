/**
 * 担当者一覧の保存。
 *
 * キー:
 *   t:{slug}:members    そのテナントの担当者一覧
 *   member:{email}      そのアドレスが入っているテナントのslug一覧（逆引き）
 *
 * 逆引きを持つのは、ログイン時に「このアドレスはどの会社の人か」を
 * 全テナントを走査せずに引けるようにするため。逆引きが古くなっていても
 * 最後に必ず本体（t:{slug}:members）で確かめるので、権限剥奪は即座に効く。
 */

import { kvGet, kvPipeline } from '../kv-rest';
import { Member, MemberRole, normalizeEmail } from './types';

const membersKey = (slug: string) => `t:${slug}:members`;
const emailIndexKey = (email: string) => `member:${normalizeEmail(email)}`;

export async function getMembers(slug: string): Promise<Member[]> {
  const raw = await kvGet(membersKey(slug));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Member[]) : [];
  } catch {
    console.error(`[members] failed to parse: ${slug}`);
    return [];
  }
}

async function putMembers(slug: string, members: Member[]): Promise<void> {
  await kvPipeline([['SET', membersKey(slug), JSON.stringify(members)]], 'putMembers');
}

async function getIndex(email: string): Promise<string[]> {
  const raw = await kvGet(emailIndexKey(email));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

async function putIndex(email: string, slugs: string[]): Promise<void> {
  if (slugs.length === 0) {
    await kvPipeline([['DEL', emailIndexKey(email)]], 'putIndex');
    return;
  }
  await kvPipeline(
    [['SET', emailIndexKey(email), JSON.stringify([...new Set(slugs)].sort())]],
    'putIndex'
  );
}

/** そのテナントの担当者として登録されているか（無効化されていれば null） */
export async function findMember(slug: string, email: string): Promise<Member | null> {
  const target = normalizeEmail(email);
  const member = (await getMembers(slug)).find((m) => m.email === target);
  if (!member || member.disabled) return null;
  return member;
}

export async function addMember(options: {
  slug: string;
  email: string;
  name?: string;
  role?: MemberRole;
}): Promise<Member> {
  const { slug } = options;
  const email = normalizeEmail(options.email);
  const members = await getMembers(slug);
  const existing = members.find((m) => m.email === email);

  const member: Member = {
    email,
    ...(options.name ? { name: options.name } : existing?.name ? { name: existing.name } : {}),
    role: options.role ?? existing?.role ?? 'editor',
    addedAt: existing?.addedAt ?? new Date().toISOString(),
    ...(existing?.lastLoginAt ? { lastLoginAt: existing.lastLoginAt } : {}),
  };

  const next = existing
    ? members.map((m) => (m.email === email ? member : m))
    : [...members, member];

  await putMembers(slug, next);
  await putIndex(email, [...(await getIndex(email)), slug]);
  return member;
}

export async function removeMember(slug: string, email: string): Promise<boolean> {
  const target = normalizeEmail(email);
  const members = await getMembers(slug);
  const next = members.filter((m) => m.email !== target);
  if (next.length === members.length) return false;

  await putMembers(slug, next);
  await putIndex(
    target,
    (await getIndex(target)).filter((s) => s !== slug)
  );
  return true;
}

export async function setMemberDisabled(
  slug: string,
  email: string,
  disabled: boolean
): Promise<boolean> {
  const target = normalizeEmail(email);
  const members = await getMembers(slug);
  const member = members.find((m) => m.email === target);
  if (!member) return false;

  const next = members.map((m) =>
    m.email === target ? { ...m, ...(disabled ? { disabled: true } : {}) } : m
  );
  if (!disabled) {
    const i = next.findIndex((m) => m.email === target);
    const copy = { ...next[i] };
    delete copy.disabled;
    next[i] = copy;
  }
  await putMembers(slug, next);
  return true;
}

/**
 * このアドレスが入れるテナントのslug一覧。
 * 逆引きで候補を出し、本体で必ず確かめる（古い逆引きでは入れない）。
 */
export async function listTenantsForEmail(email: string): Promise<string[]> {
  const candidates = await getIndex(email);
  if (candidates.length === 0) return [];
  const checked = await Promise.all(
    candidates.map(async (slug) => ((await findMember(slug, email)) ? slug : null))
  );
  return checked.filter((s): s is string => s !== null);
}

/** 最終ログイン日時を記録する（誰が使っていないかを後から見られるように） */
export async function recordLogin(email: string): Promise<void> {
  const target = normalizeEmail(email);
  const slugs = await listTenantsForEmail(target);
  const at = new Date().toISOString();
  await Promise.all(
    slugs.map(async (slug) => {
      const members = await getMembers(slug);
      await putMembers(
        slug,
        members.map((m) => (m.email === target ? { ...m, lastLoginAt: at } : m))
      );
    })
  );
}
