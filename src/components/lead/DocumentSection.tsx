'use client';

import { Suspense } from 'react';
import LeadForm, { type ServiceId } from './LeadForm';

const COPY: Record<ServiceId, { title: string; sub: string }> = {
  'inside-sales': {
    title: 'サービス概要の資料',
    sub: '休眠のお取引先から売上をつくる仕組みについて、考え方と進め方をまとめた資料です。ご入力のあと、その場でダウンロードいただけます。',
  },
  'ai-chat': {
    title: 'サービス概要の資料',
    sub: 'AIチャットアシスタントの考え方と導入の進め方をまとめた資料です。ご入力のあと、その場でダウンロードいただけます。',
  },
};

/**
 * サービスページに置く資料ダウンロード。
 *
 * 営業用の着地ページ（/is/download・/ai-chat/download）と同じ LeadForm を使う。
 * フォームを別に作ると、項目や送信先が片方だけ古くなる。
 *
 * LeadForm 自体は useSearchParams を使わないが、
 * 将来パラメータを読むようになったときに呼び出し側が落ちないよう Suspense で包んでいる。
 */
export default function DocumentSection({ service }: { service: ServiceId }) {
  const copy = COPY[service];
  // id は診断結果の「資料をもらう」から飛んでくる先。
  // scroll-mt はヘッダーに見出しが隠れないための余白。
  return (
    <section id="document" className="bg-brand-bg py-20 scroll-mt-24">
      <div className="container-inner max-w-xl" data-reveal>
        <span className="section-label">Document</span>
        <h2 className="section-title">{copy.title}</h2>
        <p className="section-sub mb-8">{copy.sub}</p>
        <Suspense fallback={null}>
          <LeadForm type="document" service={service} />
        </Suspense>
      </div>
    </section>
  );
}
