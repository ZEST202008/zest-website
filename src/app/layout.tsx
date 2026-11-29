import type { Metadata } from 'next';
import { Noto_Sans_JP } from 'next/font/google';
import './globals.css';

/**
 * 全ページ共通の最小の土台（html / body / フォント）。
 *
 * ここにはサイトの枠（ヘッダー・フッター・計測・自社チャット）を置かない。
 * 自社サイトの枠は (site)/layout.tsx にあり、導入企業へ埋め込む
 * /embed/... はその外側なので、ZESTの要素を一切含まない。
 */

const notoSansJP = Noto_Sans_JP({
  weight: ['400', '500', '700', '900'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-sans-jp',
});

// 描画が始まる前に reveal-ready を付けて、表示アニメーションの初期状態を有効にする。
// 「視差効果を減らす」設定の端末では付けないため、アニメーションは無効のまま文字が見える。
const REVEAL_READY_SCRIPT = `try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('reveal-ready')}}catch(e){}`;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

export const metadata: Metadata = {
  // 相対URLの基準。各ページのmetadataはこれを引き継ぐ
  metadataBase: new URL(SITE_URL),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // reveal-ready はインラインスクリプトが描画前に付けるため、
    // サーバー側のHTMLとは必ず差が出る。html要素のみ警告を抑止する。
    <html lang="ja" className={notoSansJP.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: REVEAL_READY_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
