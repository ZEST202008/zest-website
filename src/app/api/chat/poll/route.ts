import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/kv';
import { resolveTenant } from '@/lib/tenant/resolve';
import { authorizeStaff } from '@/lib/tenant/staff-auth';

/**
 * GET /api/chat/poll?sessionId=xxx&tenant=yyy&since=ISO_DATE
 *
 * 訪問者側: staffMessages（スタッフからの返信）を取得
 * スタッフ側: ?role=staff&token=<署名トークン> で staffMessages + visitorMessages を取得
 *
 * 署名トークンはセッション単位なので、他のセッションの会話は取得できない。
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('sessionId');
  const since = searchParams.get('since');
  const role = searchParams.get('role');
  const token = searchParams.get('token');

  if (!sessionId) {
    return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
  }

  // スタッフ用ポーリングは署名トークンの検証が必要
  let tenantSlug: string;
  if (role === 'staff') {
    const auth = await authorizeStaff(req, sessionId, token);
    if (!auth.ok || !auth.tenant) {
      if (auth.reason === 'expired') {
        return NextResponse.json({ error: 'Link expired', expired: true }, { status: 410 });
      }
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    tenantSlug = auth.tenant.slug;
  } else {
    const tenant = await resolveTenant(req);
    if (!tenant) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
    }
    tenantSlug = tenant.slug;
  }

  const session = await getSession(tenantSlug, sessionId);
  if (!session) {
    return NextResponse.json({ messages: [], visitorMessages: [] });
  }

  // スタッフからの返信（新着のみ）
  let staffMessages = session.staffMessages;
  if (since) {
    const sinceDate = new Date(since);
    staffMessages = staffMessages.filter((m) => new Date(m.sentAt) > sinceDate);
  }

  // スタッフ用: 訪問者メッセージも含める（認証済みの場合のみ）
  const visitorMessages = role === 'staff' ? (session.visitorMessages ?? []) : [];

  return NextResponse.json({
    messages: staffMessages,
    visitorMessages,
    escalated: session.escalated,
  });
}
