import type { Metadata } from 'next';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import ChatWidget from '@/components/chat/ChatWidget';
import GoogleAnalytics from '@/components/analytics/GoogleAnalytics';
import GoogleTagManager from '@/components/analytics/GoogleTagManager';
import MetaPixel from '@/components/analytics/MetaPixel';
import MicrosoftClarity from '@/components/analytics/MicrosoftClarity';
import ScrollReveal from '@/components/motion/ScrollReveal';
import JsonLd from '@/components/seo/JsonLd';

/**
 * 自社サイト（www.zest2020.com）の枠。
 *
 * ヘッダー・フッター・計測・自社チャットはここにある。
 * 導入企業へ埋め込む /embed/... はこのグループの外にあるため、
 * これらを一切読み込まない（HTMLにも配信データにも入らない）。
 */

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

export const metadata: Metadata = {
  title: {
    template: '%s | ZEST Inc.',
    default: 'ZEST Inc. | 組織づくり × データ活用',
  },
  description:
    '中小企業の稼ぐ力そのものをつくる。ZESTは組織づくりとデータ活用の2本柱で、勝ち方の特定から現場への定着までを一社ごとに設計します。組織づくり支援／カチカタ／SheetViz／インサイドセールス内製化／AIチャットアシスタント。',
  alternates: {
    canonical: './',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: 'ZEST Inc.',
    url: SITE_URL,
    images: [{ url: '/og/v3/default.png', width: 1200, height: 630, alt: 'ZEST Inc.' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/v3/default.png'],
  },
  // Search Console の所有権確認（HTMLタグ方式を使う場合に環境変数へ設定）
  ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } }
    : {}),
};

// 検索結果でのブランド表示（ナレッジパネル）用の構造化データ
const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: '株式会社ZEST',
  alternateName: 'ZEST Inc.',
  url: SITE_URL,
  logo: `${SITE_URL}/zest-logo.png`,
  description:
    '組織づくりとデータ活用の2本柱で、中小企業の稼ぐ力そのものをつくる会社。勝ち方の特定から現場への定着までを一社ごとに支援する。',
  foundingDate: '2020-08',
  address: {
    '@type': 'PostalAddress',
    postalCode: '107-0061',
    addressRegion: '東京都',
    addressLocality: '港区',
    streetAddress: '北青山3-6-7',
    addressCountry: 'JP',
  },
  // 全ページのHTMLに出力され、検索エンジンにも読み取られる。
  // 個人のアドレスではなく、会社の窓口を置く。
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'sales',
    email: 'contact@zest2020.com',
    availableLanguage: ['ja'],
  },
};

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <GoogleAnalytics />
      {/* 広告まわりの計測。IDが未設定の間は、いずれも何も出力しない（src/lib/tracking.ts） */}
      <GoogleTagManager />
      <MetaPixel />
      <MicrosoftClarity />
      <ScrollReveal />
      <Header />
      <main>{children}</main>
      <Footer />
      {/* 自社サイトのチャット。画像と文言はここで明示的に指定する
          （ウィジェット側に既定値を持たせると、画像未設定の導入企業に
          ZESTのキャラクターが出てしまうため） */}
      <ChatWidget avatarUrl="/chat-assistant.png" launcherStyle="character" />
      <JsonLd data={organizationJsonLd} />
    </>
  );
}
