import { NextRequest, NextResponse } from 'next/server';
import { addStaffMessage, getSession, isKvConfigured } from '@/lib/kv';
import { sendStaffReplyNotification } from '@/lib/email';
import { authorizeStaff } from '@/lib/tenant/staff-auth';

/**
 * POST /api/staff/reply
 * Body: { sessionId: string, message: string, token: string, tenant?: string }
 *
 * スタッフがチャットに返信するためのエンドポイント。
 * token はセッションに紐づく署名トークン（他セッションには使えない）。
 * 返信後、訪問者がメールアドレスを登録済みであればメール通知を送信する。
 */
export async function POST(req: NextRequest) {
  if (!isKvConfigured()) {
    return NextResponse.json(
      { error: 'KV store is not configured' },
      { status: 503 }
    );
  }

  const body = await req.json();
  const { sessionId, message, token } = body;

  if (!sessionId || !message?.trim()) {
    return NextResponse.json(
      { error: 'sessionId and message are required' },
      { status: 400 }
    );
  }

  // 認可チェック（テナントもここで確定する）
  const auth = await authorizeStaff(req, sessionId, token ?? null, body.tenant);
  if (!auth.ok || !auth.tenant) {
    // 期限切れは「権限が無い」ではなく「リンクが古い」なので区別して返す
    if (auth.reason === 'expired') {
      return NextResponse.json(
        { error: 'この返信リンクは有効期限が切れています。Slackの新しい通知から開き直してください。', expired: true },
        { status: 410 }
      );
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const tenant = auth.tenant;

  // メッセージ追加前にセッション情報を取得（メール送信用）
  const session = await getSession(tenant.slug, sessionId);

  const success = await addStaffMessage(
    tenant.slug,
    sessionId,
    message.trim(),
    tenant.sessionRetentionDays
  );
  if (!success) {
    return NextResponse.json(
      { error: 'Session not found' },
      { status: 404 }
    );
  }

  // 訪問者にメール通知（メールアドレスが登録されている場合のみ）
  if (session?.contactInfo?.email) {
    sendStaffReplyNotification({
      tenant,
      visitorEmail: session.contactInfo.email,
      visitorName: session.contactInfo.name,
      staffMessage: message.trim(),
      sessionId,
    }).catch((err) => {
      // メール送信失敗はレスポンスに影響させない
      console.error('[reply] Email notification failed:', err);
    });
  }

  return NextResponse.json({ ok: true });
}
