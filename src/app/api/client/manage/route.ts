import { NextRequest, NextResponse } from 'next/server';
import { requireClient } from '@/lib/client-auth/guard';
import { runManageAction } from '@/lib/tenant/manage';
import { kvRateLimit } from '@/lib/kv-rest';

/**
 * 導入先の画面からの設定変更。
 *
 * 判断は /admin と同じ lib/tenant/manage を通る。違いは scope だけで、
 * 触れる項目の線引きは lib/tenant/fields の1か所に書いてある。
 *
 * 【権限の考え方】
 *   見た目・表示名・通知先 … 先方の持ち物なので editor 以上で変更できる
 *   取り込み元           … AIが答える内容が変わるので、事実と同じ扱い
 *                          （clientCanEdit が off のテナントでは触れない）
 *   担当者               … 自社の誰に見せるかは先方が決めることなので管理者のみ
 */
export const maxDuration = 300;

/** 取り込み元はAIの答えを変えるため、事実の編集と同じ条件にする */
const FACT_ACTIONS = new Set(['source.add', 'source.remove', 'source.sync']);
/** 先方の画面から触らせない操作 */
const ZEST_ONLY = new Set(['suspend', 'resume', 'tenant.create']);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const slug = String(body.slug ?? '');

  const ctx = await requireClient(slug);
  if (!ctx) {
    return NextResponse.json({ error: 'ログインが必要です' }, { status: 401 });
  }

  const action = String(body.action ?? '');
  if (ZEST_ONLY.has(action)) {
    return NextResponse.json(
      { error: 'この操作はZESTへご連絡ください' },
      { status: 403 }
    );
  }

  if (ctx.member.role === 'viewer') {
    return NextResponse.json(
      { error: '閲覧のみの権限です。変更が必要な場合はご担当者へご連絡ください。' },
      { status: 403 }
    );
  }

  if (FACT_ACTIONS.has(action) && !ctx.canEdit) {
    return NextResponse.json(
      { error: '現在の契約では、取り込み元の変更はZESTが行います。' },
      { status: 403 }
    );
  }

  if (await kvRateLimit(`rl:client-manage:${slug}:${ctx.member.email}`, 30, 60)) {
    return NextResponse.json(
      { error: '操作が多すぎます。少し待ってからお試しください。' },
      { status: 429 }
    );
  }

  const result = await runManageAction(action, body, {
    tenant: ctx.tenant,
    scope: 'client',
    canManageMembers: ctx.canManageMembers,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, ...(result.errors ? { errors: result.errors } : {}) },
      { status: result.status }
    );
  }
  return NextResponse.json({ ok: true, message: result.message, results: result.data });
}
