import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { latestEdition, listAllEditions } from '@/lib/store';

// 每周出新一期，站点地图要在请求时生成，不能构建时固化
export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  let latest: string | null = null;
  let editions: MetadataRoute.Sitemap = [];
  try {
    latest = latestEdition();
    editions = listAllEditions()
      .filter((e) => e.count > 0 && /^\d{4}-\d{2}-\d{2}$/.test(e.edition))
      .map((e) => ({
        url: `${SITE.url}/archive/${e.edition}`,
        lastModified: new Date(`${e.edition}T19:00:00+08:00`),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      }));
  } catch {
    // 数据库还没建好时，至少给出静态页，不让站点地图整个 500
    editions = [];
  }

  const latestModified = latest ? new Date(`${latest}T19:00:00+08:00`) : undefined;

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE.url}/`,
      ...(latestModified ? { lastModified: latestModified } : {}),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE.url}/archive`,
      ...(latestModified ? { lastModified: latestModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    { url: `${SITE.url}/privacy`, lastModified: new Date(SITE.updated), priority: 0.2 },
    { url: `${SITE.url}/terms`, lastModified: new Date(SITE.updated), priority: 0.2 },
    { url: `${SITE.url}/report`, priority: 0.2 },
  ];

  return [...staticPages, ...editions];
}
