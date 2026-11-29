import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // スタッフ返信画面・管理画面・API・短縮リンク・配信停止はインデックスさせない
        // （各ページにも noindex を入れているが、クロール自体をさせない）
        disallow: ['/api/', '/staff/', '/admin/', '/client/', '/r/', '/u/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
