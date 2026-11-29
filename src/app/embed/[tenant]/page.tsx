import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChatWidget from '@/components/chat/ChatWidget';
import { getActiveTenant } from '@/lib/tenant/store';
import { TenantConfig } from '@/lib/tenant/types';

/** 設置元サイトが許可されているか（自社サイトは常に許可） */
function isEmbedOriginAllowed(tenant: TenantConfig, origin: string): boolean {
  const appOrigin = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '').origin;
    } catch {
      return '';
    }
  })();
  if (appOrigin && origin === appOrigin) return true;
  return tenant.allowedOrigins.some((allowed) => {
    try {
      return new URL(allowed).origin === origin;
    } catch {
      return false;
    }
  });
}

/**
 * 導入企業のサイトに iframe で埋め込まれるチャット本体。
 *
 * このページ自体は背景が透明で、見えるのはウィジェットだけ。
 * サイトのヘッダー・フッター・計測は ChromeGate が出さないようにしている。
 *
 * 埋め込み方法（導入企業のサイトに1行貼るだけ）:
 *   <script src="https://www.zest2020.com/embed/<slug>/widget.js" async></script>
 */

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function EmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ o?: string }>;
}) {
  const { tenant: slug } = await params;
  const { o: parentOrigin } = await searchParams;
  const tenant = await getActiveTenant(slug, { fresh: true });
  if (!tenant) notFound();

  // ローダーが知らせてきた設置元サイトが許可リストに無い場合は出さない。
  // 許可リストが空のテナントは「設置先未登録」なので素通しにはしない。
  if (parentOrigin && !isEmbedOriginAllowed(tenant, parentOrigin)) {
    console.warn(`[embed] origin not allowed: tenant=${tenant.slug} origin=${parentOrigin}`);
    return null;
  }

  return (
    <>
      {/* 親ページの上に重ねるため、この文書自体の背景は透明にする */}
      <style>{`
        html, body { background: transparent !important; margin: 0; padding: 0; overflow: hidden; }
        main { margin: 0; padding: 0; }
      `}</style>
      <ChatWidget
        embedded
        tenant={tenant.slug}
        displayName={tenant.displayName}
        greeting={tenant.greeting}
        {...(tenant.brandColor ? { accentColor: tenant.brandColor } : {})}
        {...(tenant.headerColor ? { headerColor: tenant.headerColor } : {})}
        {...(tenant.avatarUrl ? { avatarUrl: tenant.avatarUrl } : {})}
        {...(tenant.bubbleTitle ? { bubbleTitle: tenant.bubbleTitle } : {})}
        {...(tenant.bubbleSubtitle ? { bubbleSubtitle: tenant.bubbleSubtitle } : {})}
        // 画像があればキャラクター表示、無ければアクセントカラーの丸ボタン
        launcherStyle={tenant.avatarUrl ? 'character' : 'button'}
        {...(tenant.colorScheme ? { colorScheme: tenant.colorScheme } : {})}
        {...(tenant.sessionRetentionDays
          ? { historyMaxAgeDays: tenant.sessionRetentionDays }
          : {})}
      />
    </>
  );
}
