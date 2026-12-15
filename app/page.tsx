import type { Metadata } from 'next';
import { cache } from 'react';
import HomeClient from '@/components/HomeClient';
import { getDb } from '@/lib/db';
import { LIVE_CHAT, READONLY } from '@/lib/flags';
import { issueDescription, issueTitle, pageMetadata } from '@/lib/seo';
import type { IssueThemePlan } from '@/lib/seo';
import { issueNumberOf, latestEdition, listArticles } from '@/lib/store';
import { readThemePlan } from '@/lib/theme.mjs';

/**
 * 首页必须按请求渲染：内容来自 SQLite，不能沿用构建时生成的静态壳。
 * 以前首页是客户端组件、数据靠 useEffect 拉取，静态 HTML 里只有「加载中…」，
 * 不开 JS 的抓取器看不到正文，标题也只能停在默认值。
 */
export const dynamic = 'force-dynamic';

const loadHome = cache(() => {
  const articles = listArticles();
  const edition = latestEdition();
  const plan = edition
    ? (readThemePlan(getDb(), edition) as IssueThemePlan | null)
    : null;
  return {
    articles,
    edition,
    issueNo: edition ? issueNumberOf(edition) : 0,
    plan,
  };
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
  const issue = loadHome();
  return pageMetadata({
    title: issueTitle(issue),
    description: issueDescription(issue),
    path: '/',
    edition: issue.edition,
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
