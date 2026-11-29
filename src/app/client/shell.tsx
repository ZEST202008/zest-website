import Link from 'next/link';

/** クライアント画面の共通の枠。ZESTサイトのヘッダー・フッターは出さない */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 p-5 md:p-10">
      <div className="mx-auto max-w-3xl">{children}</div>
    </div>
  );
}

export function Card({
  title,
  action,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 mb-4">
      {(title || action) && (
        <div className="flex items-baseline justify-between gap-3 mb-3">
          {title && <h2 className="text-sm font-black text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function TopBar({
  companyName,
  slug,
  email,
  back,
}: {
  companyName: string;
  slug: string;
  email: string;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="text-xs text-slate-500 no-underline hover:underline">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2">
        <h1 className="text-lg font-black text-slate-900">
          {companyName}
          <span className="ml-2 text-xs font-normal text-slate-400">AIアシスタント</span>
        </h1>
        <p className="text-xs text-slate-400">
          {email}
          <Link href={`/client/${slug}`} className="ml-3 text-slate-500 no-underline hover:underline">
            ホーム
          </Link>
          <Link
            href={`/client/${slug}/knowledge`}
            className="ml-3 text-slate-500 no-underline hover:underline"
          >
            情報
          </Link>
          <Link
            href={`/client/${slug}/settings`}
            className="ml-3 text-slate-500 no-underline hover:underline"
          >
            設定
          </Link>
        </p>
      </div>
    </div>
  );
}

/** 本文をそのまま読みやすく出す（AIに渡している文章の確認用） */
export function PlainText({ text, max = 2000 }: { text: string; max?: number }) {
  const shown = text.length > max ? `${text.slice(0, max)}\n…（以下省略）` : text;
  return (
    <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 font-sans">
      {shown}
    </pre>
  );
}
