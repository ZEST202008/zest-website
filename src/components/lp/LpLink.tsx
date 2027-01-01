'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { trackEvent, AnalyticsEvent } from '@/lib/analytics';

/** 広告LPの種類。URL（/is/sales・/is/cost）と、診断へ渡す from の値を兼ねる */
export type LpVariant = 'sales' | 'cost';

type Cta = 'diagnosis' | 'document' | 'case';

const DESTINATION: Record<Cta, (variant: LpVariant) => string> = {
  diagnosis: (v) => `/is/diagnosis?from=${v}`,
  document: (v) => `/is/download?from=${v}`,
  case: () => '/contact?topic=case',
};

/**
 * 塗りつぶしは無料診断だけ。資料と事例相談は枠線にする。
 * 塗りのボタンが並ぶと、いちばん押してほしい診断が埋もれるため。
 */
const STYLE: Record<Cta, string> = {
  diagnosis: 'bg-brand-orange text-white hover:bg-brand-orange-dark',
  document: 'bg-white text-brand-orange border-2 border-brand-orange hover:bg-orange-50',
  case: 'bg-white text-brand-orange border-2 border-brand-orange hover:bg-orange-50',
};

/** LPの出口ボタン。どのLPの、どの位置の、どのボタンが押されたかを記録する */
export default function LpLink({
  variant, cta, location, className = '', children,
}: {
  variant: LpVariant;
  cta: Cta;
  location: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={DESTINATION[cta](variant)}
      onClick={() => trackEvent(AnalyticsEvent.IsLpCtaClick, { variant, cta, location })}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-black text-center
                  leading-snug no-underline transition-colors ${STYLE[cta]} ${className}`}
    >
      {children}
    </Link>
  );
}

/** LPの表示を記録する。売上版と費用版を比べるときの分母になる */
export function LpView({ variant }: { variant: LpVariant }) {
  useEffect(() => {
    trackEvent(AnalyticsEvent.IsLpView, { variant });
  }, [variant]);
  return null;
}

/** ページの中からAIチャットを開くボタン */
export function OpenChatButton({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className}
      onClick={() => window.dispatchEvent(new Event('zest-chat:open'))}>
      {children}
    </button>
  );
}
