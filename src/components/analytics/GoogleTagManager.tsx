'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { resolveGtmId } from '@/lib/tracking';

/**
 * Googleタグマネージャー。あとから足す広告タグの入れ物。
 *
 * GA4とMetaピクセルはコードから直接入れているので、ここには通さない。
 * GTMに通すと、管理画面の設定ミスでコンバージョンが黙って落ちる経路が増える。
 * これを置いておくのは、Google広告のコンバージョンタグのように
 * 「あとで足す」と決まっているものを、コードを触らずに入れられるようにするため。
 *
 * noscript の iframe は入れていない。JavaScript を切った訪問者は、
 * そもそも診断もフォームも動かないので、数えても意味がない。
 */
export default function GoogleTagManager() {
  const [gtmId, setGtmId] = useState<string | null>(null);

  useEffect(() => {
    setGtmId(resolveGtmId(window.location.hostname));
  }, []);

  if (!gtmId) return null;

  return (
    <Script id="gtm" strategy="afterInteractive">
      {`
        (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
        new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
        j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;
        j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
        f.parentNode.insertBefore(j,f);
        })(window,document,'script','dataLayer','${gtmId}');
      `}
    </Script>
  );
}
