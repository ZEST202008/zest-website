/**
 * 埋め込みページを、許可したサイト以外のiframeで開かせないための仕組み。
 *
 * ページ側でも設置元を見てはいるが、あれはローダーが伝えてくる自己申告なので
 * 書き換えられる。ブラウザに強制させるには Content-Security-Policy の
 * frame-ancestors をHTTPヘッダで返す必要があり、ヘッダはページからは
 * 付けられないため middleware で付ける。
 *
 * 許可するのは「自社ドメイン＋テナントの allowedOrigins」だけ。
 * 許可リストが未設定のテナントは自社ドメインでしか開けない（動作確認用）。
 * 設定漏れのまま他社サイトで動くより、動かないほうが事故が小さい。
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTenant } from '@/lib/tenant/store';
import { isValidSlug } from '@/lib/tenant/types';

export const config = {
  matcher: '/embed/:path*',
};

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();

  // /embed/<slug>/... の <slug> を取り出す
  const slug = req.nextUrl.pathname.split('/')[2] ?? '';
  if (!isValidSlug(slug)) return res;

  const tenant = await getTenant(slug);

  const appOrigin = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '').origin;
    } catch {
      return '';
    }
  })();

  const allowed = [
    "'self'",
    ...(appOrigin ? [appOrigin] : []),
    ...(tenant?.allowedOrigins ?? []).flatMap((o) => {
      try {
        return [new URL(o).origin];
      } catch {
        return [];
      }
    }),
  ];

  res.headers.set(
    'Content-Security-Policy',
    `frame-ancestors ${[...new Set(allowed)].join(' ')}`
  );
  // 古いブラウザ向けの X-Frame-Options は frame-ancestors と両立しないため外す
  res.headers.delete('X-Frame-Options');

  return res;
}
