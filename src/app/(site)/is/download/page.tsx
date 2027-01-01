'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import LeadForm from '@/components/lead/LeadForm';
import { readPersonalization } from '@/lib/is-diagnosis/personalize';
import { backLinkHref } from '@/lib/is-diagnosis/back-link';

function Content() {
  const params = useSearchParams();
  const p = readPersonalization(params);

  return (
    <section className="py-16">
      <div className="container-inner max-w-xl">
        <Link href={backLinkHref(params)}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-orange no-underline mb-8">
          <ArrowLeft size={16} /> 戻る
        </Link>
        <h1 className="section-title">サービス概要の資料</h1>
        <p className="section-sub mb-8">休眠のお取引先から売上をつくる仕組みについて、考え方と進め方をまとめた資料です（7ページ・5分ほどで読めます）。ご入力のあと、その場でダウンロードいただけます。</p>
        <LeadForm
          type="document"
          viaDiagnosis={params.get('via') === 'diagnosis'}
          verdict={params.get('verdict') ?? undefined}
          defaultCompany={p.company ?? undefined}
          from={params.get('from') ?? undefined}
        />
      </div>
    </section>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Content />
    </Suspense>
  );
}
