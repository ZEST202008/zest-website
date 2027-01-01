import GoogleAnalytics from './GoogleAnalytics';
import GoogleTagManager from './GoogleTagManager';
import MetaPixel from './MetaPixel';
import MicrosoftClarity from './MicrosoftClarity';

/**
 * 計測タグ一式。
 *
 * 枠（layout）が自社サイト用と広告LP用の2つあるので、ここにまとめている。
 * それぞれに並べて書くと、タグを足したときに片方だけ漏れる。
 * 広告LPで漏れると、お金を払って集めた訪問の記録が残らない。
 */
export default function SiteTags() {
  return (
    <>
      <GoogleAnalytics />
      {/* 広告まわりの計測。IDが未設定の間は、いずれも何も出力しない（src/lib/tracking.ts） */}
      <GoogleTagManager />
      <MetaPixel />
      <MicrosoftClarity />
    </>
  );
}
