import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Author } from '@/lib/blog/authors';
import type { TocItem } from '@/lib/blog/render';
import type { BlogPost } from '@/lib/notion';

/** 目次。見出しが少ない記事では、かえって邪魔になるので出さない */
export function TableOfContents({ items }: { items: TocItem[] }) {
  if (items.length < 3) return null;
  return (
    <nav aria-labelledby="toc-title" className="rounded-2xl bg-brand-bg px-6 py-5 mb-12">
      <p id="toc-title" className="font-black text-brand-navy mb-2">目次</p>
      <ol className="space-y-1.5 text-sm leading-relaxed">
        {items.map((item) => (
          <li key={item.id} className={item.depth === 3 ? 'pl-5' : ''}>
            <a href={`#${item.id}`} className="text-slate-700 hover:text-brand-orange no-underline hover:underline">
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function AuthorCard({ author }: { author: Author }) {
  return (
    <aside aria-label="この記事の著者" className="flex gap-5 items-start border-t border-slate-200 mt-16 pt-8">
      <Image
        src={author.photo}
        alt=""
        width={72}
        height={72}
        className="w-[72px] h-[72px] rounded-full object-cover bg-slate-100 shrink-0"
      />
      <div>
        <p className="font-black text-brand-navy leading-snug">{author.name}</p>
        <p className="text-xs text-slate-500 leading-relaxed mt-1 mb-2">{author.role}</p>
        <p className="text-sm text-slate-700 leading-relaxed">{author.bio}</p>
        <Link href={author.profilePath} className="inline-block text-sm font-bold text-brand-orange mt-2">
          代表メッセージを読む
        </Link>
      </div>
    </aside>
  );
}

/** 読み終えた人の次の行き先。お知らせには付けない */
export function ArticleCta({ category }: { category: string }) {
  if (category === 'お知らせ') return null;
  const cta =
    category === '技術'
      ? {
          title: '自社の業務に合わせた仕組みを、つくりませんか',
          body: '「何から手をつけるか」の整理からご相談いただけます。',
          href: '/contact',
          label: '無料で相談する',
        }
      : {
          title: '止まったお取引先を、掘り起こせる会社かどうか',
          body: '全11問・約3分の無料診断で確かめられます。売上などの数字の入力は不要です。',
          href: '/services/inside-sales#diagnosis',
          label: '無料診断をはじめる',
        };
  return (
    <aside aria-label="ご案内" className="rounded-2xl bg-brand-navy text-white px-6 py-8 md:px-10 mt-12">
      <p className="text-xl font-black leading-snug mb-2">{cta.title}</p>
      <p className="text-sm text-slate-200 leading-relaxed mb-5">{cta.body}</p>
      <Link href={cta.href} className="btn-primary">
        {cta.label} <ArrowRight size={16} />
      </Link>
    </aside>
  );
}

/** 同じカテゴリを先に、足りなければ新しい順に3本まで */
export function RelatedPosts({ current, posts }: { current: BlogPost; posts: BlogPost[] }) {
  const others = posts.filter((p) => p.id !== current.id);
  const related = [
    ...others.filter((p) => p.category === current.category),
    ...others.filter((p) => p.category !== current.category),
  ].slice(0, 3);
  if (related.length === 0) return null;
  return (
    <section aria-labelledby="related-title" className="mt-16">
      <h2 id="related-title" className="text-xl font-black text-brand-navy mb-4">ほかの記事</h2>
      <ul className="divide-y divide-slate-200 border-y border-slate-200">
        {related.map((p) => (
          <li key={p.id}>
            <Link href={`/blog/${p.slug}`} className="group block py-4 no-underline">
              <span className="text-xs text-slate-500">
                {p.date.replace(/-/g, '.')}
                {p.category && <span className="ml-3">{p.category}</span>}
              </span>
              <span className="block font-bold text-brand-navy leading-snug mt-1 group-hover:text-brand-orange">
                {p.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
