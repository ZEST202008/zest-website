import type { Metadata } from 'next';
import SiteTags from '@/components/analytics/SiteTags';
import ChatWidget from '@/components/chat/ChatWidget';

/**
 * 広告の着地ページ（LP）の枠。
 *
 * 自社サイトの枠 (site)/layout.tsx とは別にしている。サイトのヘッダーには
 * ほかのサービスやブログへのリンクが並んでおり、広告を押した人が
 * 診断にたどり着く前に別のページへ流れてしまうため。
 * LPのヘッダー・フッターは InsideSalesLp の中にある。
 *
 * 検索結果には出さない。サービスページ（/services/inside-sales）と内容が重なるうえ、
 * 「広島県内 あと2社」は広島県に配信する広告を見た人にだけ向けた案内のため。
 */
export const metadata: Metadata = {
  title: { template: '%s | ZEST Inc.', default: 'ZEST Inc.' },
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: 'ZEST Inc.',
    images: [{ url: '/og/v3/default.png', width: 1200, height: 630, alt: 'ZEST Inc.' }],
  },
};

export default function LpLayout({ children }: { children: React.ReactNode }) {
  return (
    // スマホでは画面の下に診断ボタンが貼りつくので、チャットの入口をその上へ逃がす
    <div className="max-md:[--chat-launcher-bottom:88px]">
      {/* サイト共通の「なめらかスクロール」を切る。リターゲティング広告は #compare に
          直接着地させるので、効いたままだとページの先頭から延々と流れて見える */}
      <style>{'html{scroll-behavior:auto}'}</style>
      <SiteTags />
      <main>{children}</main>
      {/* LPの主役は無料診断。チャットは小さい丸ボタンにし、吹き出しも自動では出さない */}
      <ChatWidget avatarUrl="/chat-assistant.png" launcherStyle="button" autoBubble={false} />
    </div>
  );
}
