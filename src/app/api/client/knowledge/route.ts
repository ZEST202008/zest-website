import { NextRequest, NextResponse } from 'next/server';
import { requireClient, asEditor } from '@/lib/client-auth/guard';
import {
  editProfile,
  editCorrections,
  appendCorrection,
  restoreRevision,
} from '@/lib/knowledge/edit';
import { kvRateLimit } from '@/lib/kv-rest';

/**
 * 先方の画面からの事実の書き換え。
 *
 * 扱うのは事実（会社情報・訂正メモ）だけ。AIの振る舞いはここからは変えられない。
 * 書き換えはすべて lib/knowledge/edit を通すので、履歴と通知が必ず残る。
 */

/** 1回の投稿で受ける本文の上限。プロンプトに入る量として現実的な範囲 */
const MAX_CHARS = 60_000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const slug = String(body.slug ?? '');

  const ctx = await requireClient(slug);
  if (!ctx) {
    return NextResponse.json({ error: 'ログインが必要です' }, { status: 401 });
  }
  if (!ctx.canEdit) {
    return NextResponse.json(
      { error: '編集の権限がありません。ZESTの担当者にご連絡ください。' },
      { status: 403 }
    );
  }

  // 連投で履歴が埋まらないように抑える
  if (await kvRateLimit(`rl:client-edit:${slug}:${ctx.member.email}`, 20, 60)) {
    return NextResponse.json({ error: '操作が多すぎます。少し待ってからお試しください。' }, { status: 429 });
  }

  const editor = asEditor(ctx.member);
  const action = String(body.action ?? '');
  const text = typeof body.text === 'string' ? body.text : '';

  if (['profile', 'corrections', 'append'].includes(action)) {
    if (text.length > MAX_CHARS) {
      return NextResponse.json(
        { error: `本文が長すぎます（${MAX_CHARS.toLocaleString()}文字まで）` },
        { status: 400 }
      );
    }
    if (action === 'append' && !text.trim()) {
      return NextResponse.json({ error: '内容を入力してください' }, { status: 400 });
    }
  }

  try {
    switch (action) {
      case 'profile': {
        const revision = await editProfile({ tenant: ctx.tenant, text, editor });
        return NextResponse.json({ ok: true, revision });
      }
      case 'corrections': {
        const revision = await editCorrections({ tenant: ctx.tenant, text, editor });
        return NextResponse.json({ ok: true, revision });
      }
      case 'append': {
        const revision = await appendCorrection({
          tenant: ctx.tenant,
          text,
          editor,
          ...(body.sessionId ? { sessionId: String(body.sessionId) } : {}),
        });
        return NextResponse.json({ ok: true, revision });
      }
      case 'restore': {
        const revision = await restoreRevision({
          tenant: ctx.tenant,
          revisionId: String(body.revisionId ?? ''),
          editor,
        });
        if (!revision) {
          return NextResponse.json(
            { error: 'この変更は戻せません（記録が残っていないか、対象外です）' },
            { status: 400 }
          );
        }
        return NextResponse.json({ ok: true, revision });
      }
      default:
        return NextResponse.json({ error: '不明な操作です' }, { status: 400 });
    }
  } catch (err) {
    console.error('[client] knowledge edit failed:', err);
    return NextResponse.json({ error: '保存できませんでした' }, { status: 500 });
  }
}
