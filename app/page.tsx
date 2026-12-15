import type { Metadata } from 'next';
import { cache } from 'react';
import HomeClient from '@/components/HomeClient';
import { LIVE_CHAT, READONLY } from '@/lib/flags';
import { pageMetadata } from '@/lib/seo';
import { latestEdition, listArticles } from '@/lib/store';

/**
 * 首页必须按请求渲染：内容来自 SQLite，不能沿用构建时生成的静态壳。
 * 以前首页是客户端组件、数据靠 useEffect 拉取，静态 HTML 里只有「加载中…」，
 * 不开 JS 的抓取器看不到正文，标题也只能停在默认值。
 */
export const dynamic = 'force-dynamic';

const loadHome = cache(() => {
  const articles = listArticles();
  const edition = latestEdition();
  return { articles, edition };
});

/** 首页日期按北京时间，在服务端算好再传给客户端，避免 hydration 不一致 */
function todayLabel(): string {
  const now = new Date();
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(now);
  const [y, m, d] = date.split('-');
  const week = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    weekday: 'short',
  }).format(now);
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日 · ${week}`;
}

export function generateMetadata(): Metadata {
  const { edition } = loadHome();
  return pageMetadata({
    title: 'Deepread · 每周五晚 7 点，8 篇值得读的长文',
    description: 'Deepread 每周五晚 7 点更新，精选 8 篇值得读的长文，每篇配一段摘要和两个问题。',
    path: '/',
    edition,
  });
}

export default function HomePage() {
  const { articles } = loadHome();

  return (
    <HomeClient
      initialArticles={articles}
      readonly={READONLY}
      liveChat={LIVE_CHAT}
      todayLabel={todayLabel()}
    />
  );
}
