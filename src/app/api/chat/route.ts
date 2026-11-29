import { NextRequest, NextResponse } from 'next/server';
import { sendMessage } from '@/lib/agent';
import { Message } from '@/lib/agent/types';
import {
  getSession,
  saveSession,
  isKvConfigured,
  checkRateLimit,
  addSessionToDailyIndex,
  addSessionToIndex,
  getJstDateKey,
} from '@/lib/kv';
import { resolveTenant, isOriginAllowed } from '@/lib/tenant/resolve';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';

    const body = await req.json();
    const messages: Message[] = body.messages;
    const sessionId: string | undefined = body.sessionId;

    // どの導入企業のチャットか特定する（指定が無ければ自社）
    const tenant = await resolveTenant(req, body.tenant);
    if (!tenant) {
      return NextResponse.json(
        { error: 'このチャットは現在ご利用いただけません。' },
        { status: 404 }
      );
    }

    // 許可していないサイトからの呼び出しを弾く
    if (!isOriginAllowed(tenant, req.headers.get('origin'))) {
      return NextResponse.json({ error: 'Origin not allowed' }, { status: 403 });
    }

    // レート制限（テナントごとに別カウント。10秒間に10回まで）
    if (await checkRateLimit(ip, 'rl:chat', 10, 10, tenant.slug)) {
      return NextResponse.json(
        { error: 'リクエストが多すぎます。少し待ってから再送信してください。' },
        { status: 429 }
      );
    }

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: '不正なリクエストです。' }, { status: 400 });
    }

    // 最後のメッセージが空でないか確認
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage?.content?.trim()) {
      return NextResponse.json({ error: 'メッセージが空です。' }, { status: 400 });
    }

    const { reply, escalated, contactInfo } = await sendMessage({
      tenant,
      messages,
      sessionId,
    });

    // 全会話をKVに保存（日次Slackダイジェスト用。エスカレーション有無に関わらず記録）
    if (sessionId && isKvConfigured()) {
      const existing = await getSession(tenant.slug, sessionId);
      const transcript = [...messages, { role: 'assistant' as const, content: reply }];
      const now = new Date().toISOString();

      if (!existing) {
        await saveSession({
          sessionId,
          tenantSlug: tenant.slug,
          escalated,
          contactInfo: contactInfo ?? {},
          staffMessages: [],
          visitorMessages: [],
          messages: transcript,
          createdAt: now,
          lastActivityAt: now,
        }, tenant.sessionRetentionDays);
      } else {
        existing.messages = transcript;
        existing.lastActivityAt = now;
        if (escalated) {
          existing.escalated = true;
          // 連絡先情報をマージ（既存データを上書きしない）
          if (contactInfo) {
            existing.contactInfo = { ...contactInfo, ...existing.contactInfo };
          }
        }
        await saveSession(existing, tenant.sessionRetentionDays);
      }

      await addSessionToDailyIndex(tenant.slug, sessionId, getJstDateKey());
      // 先方が画面で会話を振り返るための索引（日次ダイジェストより長く持つ）
      await addSessionToIndex(tenant.slug, sessionId, tenant.sessionRetentionDays);
    }

    return NextResponse.json({ reply, escalated });
  } catch (err) {
    console.error('Chat API error:', err);
    return NextResponse.json(
      { error: '申し訳ございません。エラーが発生しました。お問い合わせフォームよりご連絡ください。' },
      { status: 500 }
    );
  }
}
