'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { resolveClarityId } from '@/lib/tracking';

/**
 * Microsoft Clarity。LPのどこまで読まれ、どこで帰られたかを見る。
 *
 * 広告を出す前に入れておく。あとから入れても、広告を出した期間の
 * 読まれ方は二度と見られない。
 */
export default function MicrosoftClarity() {
  const [projectId, setProjectId] = useState<string | null>(null);

  useEffect(() => {
    setProjectId(resolveClarityId(window.location.hostname));
  }, []);

  if (!projectId) return null;

  return (
    <Script id="ms-clarity" strategy="afterInteractive">
      {`
        (function(c,l,a,r,i,t,y){
          c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
          t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
          y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
        })(window, document, "clarity", "script", "${projectId}");
      `}
    </Script>
  );
}
