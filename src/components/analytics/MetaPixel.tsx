'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { resolveMetaPixelId } from '@/lib/tracking';

/**
 * Metaピクセル。Facebook / Instagram 広告の効果測定とリターゲティングに使う。
 *
 * GA4と同じく、本番ホスト以外では読み込まない。判定にホスト名が要るので
 * マウント後に行う（サーバー側と初回レンダーはどちらも null で、ハイドレーションはずれない）。
 *
 * PageView は読み込み時に1回だけ送る。App Router のクライアント遷移でも送りたくなるが、
 * リターゲティングの対象集めにはサイト訪問が1回取れていれば足りる。遷移ごとに送ると、
 * 広告マネージャ側の「ページビュー」が実際の訪問者数と合わなくなって読みにくくなる。
 */
export default function MetaPixel() {
  const [pixelId, setPixelId] = useState<string | null>(null);

  useEffect(() => {
    setPixelId(resolveMetaPixelId(window.location.hostname));
  }, []);

  if (!pixelId) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window,document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', '${pixelId}');
        fbq('track', 'PageView');
      `}
    </Script>
  );
}
