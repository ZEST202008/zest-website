/**
 * 構造化データの組み立て。
 *
 * 【方針】ページに見えていないことは書かない。
 * 構造化データは「ページに書いてあることを機械に伝える」ためのもので、
 * 見えていない内容を入れるとGoogleのガイドライン違反（手動対策の対象）になる。
 * そのため FAQ は、実際にFAQセクションを持つページでだけ出す。
 */

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

const PROVIDER = {
  '@type': 'Organization',
  name: '株式会社ZEST',
  url: SITE_URL,
} as const;

/** サービスページ。検索結果でサービス名と提供者が結びつく */
export function serviceJsonLd(args: {
  name: string;
  serviceType: string;
  description: string;
  path: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: args.name,
    serviceType: args.serviceType,
    description: args.description,
    url: `${SITE_URL}${args.path}`,
    provider: PROVIDER,
    areaServed: { '@type': 'Country', name: '日本' },
  };
}

/**
 * パンくず。検索結果のURL部分が階層表示になる。
 * /services の一覧ページは無いので、ホーム → 当該ページの2階層にする。
 * 実在しない中間ページを挟むとクリックできないパンくずが出る。
 */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

/** FAQ。AI Overview と「他の人はこちらも質問」に拾われる余地がある */
export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

/** ブログ記事。検索結果に公開日と発信元が出る */
export function blogPostingJsonLd(post: {
  title: string;
  excerpt: string;
  slug: string;
  date: string;
  coverUrl: string | null;
  author?: { name: string; role: string; profilePath: string } | null;
}) {
  const url = `${SITE_URL}/blog/${post.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    // Notionの日付が空のことがあるので、無いときはキーごと落とす
    ...(post.date ? { datePublished: post.date, dateModified: post.date } : {}),
    ...(post.coverUrl ? { image: new URL(post.coverUrl, SITE_URL).href } : {}),
    author: post.author
      ? {
          '@type': 'Person',
          name: post.author.name,
          jobTitle: post.author.role,
          url: `${SITE_URL}${post.author.profilePath}`,
          worksFor: PROVIDER,
        }
      : PROVIDER,
    publisher: {
      ...PROVIDER,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/zest-logo.png` },
    },
  };
}
