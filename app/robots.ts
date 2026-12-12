import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/**
 * 只放行公开内容页。后台、接口和个人页面一律不进索引——
 * 尤其是 /recall 和 /wechat，被搜索引擎收录会让整个后台暴露在结果里。
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/recall', '/recall/', '/wechat', '/wechat/', '/api/', '/saved'],
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
