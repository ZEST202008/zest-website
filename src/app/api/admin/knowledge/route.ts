import { NextRequest, NextResponse } from 'next/server';
import { isLoggedIn } from '@/lib/admin/auth';
import { getTenant } from '@/lib/tenant/store';
import {
  editProfile,
  editCorrections,
  restoreRevision,
} from '@/lib/knowledge/edit';
import type { Editor } from '@/lib/knowledge/history';

/**
 * ZEST側からの事実の編集。
 *
 * 書き換えはクライアント画面と同じ lib/knowledge/edit を通るので、
 * どちらから直しても履歴に残り、同じ順番で並ぶ。違うのは編集者の記録だけ。
 */
const MAX_CHARS = 60_000;
const ZEST: Editor = { kind: 'zest', id: 'zest', name: 'ZEST' };

export async function POST(req: NextRequest) {
  if (!(await isLoggedIn())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const tenant = await getTenant(String(body.slug ?? ''));
  if (!tenant) return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });

  const action = String(body.action ?? '');
  const text = typeof body.text === 'string' ? body.text : '';
  if (text.length > MAX_CHARS) {
    return NextResponse.json(
      { error: `本文が長すぎます（${MAX_CHARS.toLocaleString()}文字まで）` },
      { status: 400 }
    );
  }

  try {
    switch (action) {
      case 'profile':
        return NextResponse.json({
          ok: true,
          revision: await editProfile({ tenant, text, editor: ZEST }),
        });
      case 'corrections':
        return NextResponse.json({
          ok: true,
          revision: await editCorrections({ tenant, text, editor: ZEST }),
        });
      case 'restore': {
        const revision = await restoreRevision({
          tenant,
          revisionId: String(body.revisionId ?? ''),
          editor: ZEST,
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
    console.error('[admin] knowledge edit failed:', err);
    return NextResponse.json({ error: '保存できませんでした' }, { status: 500 });
  }
}
