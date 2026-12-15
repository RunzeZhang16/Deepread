import fs from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import { SITE } from './site';

export interface IssueThemePlan {
  title?: string | null;
  theme?: string | null;
  intro?: string | null;
  order?: string[] | null;
}

interface IssueLike {
  title: string;
}

/** 模型兜底时会写「本期的 8 篇」，不能拿来当公开标题 */
const GENERIC_TITLE = /^本期的 \d+ 篇$/;
const EDITION_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatEditionDate(edition: string): string {
  const [, m, d] = edition.split('-');
  return `${Number(m)} 月 ${Number(d)} 日`;
}

/** 本期主题标题：优先用模型起的标题，退而求其次用主题句 */
export function themeTitleOf(plan?: IssueThemePlan | null): string {
  const title = plan?.title?.trim() ?? '';
  if (title && !GENERIC_TITLE.test(title)) return title;
  return plan?.theme?.trim() ?? '';
}

export function issueTitle({
  edition,
  issueNo = 0,
  plan,
  articles = [],
}: {
  edition?: string | null;
  issueNo?: number;
  plan?: IssueThemePlan | null;
  articles?: IssueLike[];
}): string {
  const theme = themeTitleOf(plan);
  if (theme) {
    return issueNo > 0 ? `Deepread 第 ${issueNo} 期 · ${theme}` : `Deepread · ${theme}`;
  }

  if (edition && EDITION_RE.test(edition)) {
    const date = formatEditionDate(edition);
    return issueNo > 0
      ? `Deepread 第 ${issueNo} 期 · ${date}精选`
      : `Deepread · ${date}精选`;
  }

  const firstTitle = articles[0]?.title?.trim();
  return firstTitle ? `Deepread · ${firstTitle}` : 'Deepread · 今日精选';
}

export function issueDescription(
  {
    edition,
    plan,
    articles = [],
  }: {
    edition?: string | null;
    plan?: IssueThemePlan | null;
    articles?: IssueLike[];
  },
  opts: { dated?: boolean } = {}
): string {
  const planTitle = plan?.title?.trim() ?? '';
  const theme =
    plan?.theme?.trim() || (planTitle && !GENERIC_TITLE.test(planTitle) ? planTitle : '');
  const count = articles.length || 8;
  const date = opts.dated && edition && EDITION_RE.test(edition) ? formatEditionDate(edition) : '';

  const lead = theme
    ? date
      ? `${date}这一期：${theme}。`
      : `本期主题：${theme}。`
    : date
      ? `${date}这一期。`
      : '';

  return `${lead}每周五晚 7 点，${count} 篇值得读的长文，配一段摘要和两个问题。`;
}

export interface ShareImage {
  url: string;
  width: number;
  height: number;
}

/**
 * 分享图：每一期有封面的用封面（路由里裁成 1200×630），
 * 还没有封面或还没有出刊时用默认品牌图。
 */
export function shareImageFor(edition?: string | null): ShareImage {
  if (edition && EDITION_RE.test(edition)) {
    const file = path.join(process.cwd(), 'data', 'covers', `${edition}.png`);
    if (fs.existsSync(file)) {
      return { url: `/covers/${edition}.png`, width: 1200, height: 630 };
    }
  }
  return { url: '/og-default.png', width: 1200, height: 630 };
}

export function pageMetadata({
  title,
  description,
  path: urlPath,
  edition,
  type = 'website',
}: {
  title: string;
  description: string;
  path: string;
  edition?: string | null;
  type?: 'website' | 'article';
}): Metadata {
  const image = shareImageFor(edition);
  const images = [{ ...image, type: 'image/png', alt: title }];

  return {
    title,
    description,
    alternates: { canonical: urlPath },
    openGraph: {
      type,
      url: urlPath,
      siteName: SITE.name,
      title,
      description,
      locale: 'zh_CN',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: images.map((image) => image.url),
    },
  };
}
