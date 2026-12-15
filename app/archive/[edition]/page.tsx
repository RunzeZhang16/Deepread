import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import EditionQuestions from '@/components/EditionQuestions';
import SubscribeForm from '@/components/SubscribeForm';
import { getDb } from '@/lib/db';
import { LIVE_CHAT } from '@/lib/flags';
import {
  issueDescription,
  issueTitle,
  pageMetadata,
  themeTitleOf,
  type IssueThemePlan,
} from '@/lib/seo';
import { issueNumberOf, listArticlesByEdition } from '@/lib/store';
import { readThemePlan } from '@/lib/theme.mjs';
import AiLabel from '@/components/AiLabel';

export const dynamic = 'force-dynamic';

const loadEdition = cache((edition: string) => {
  const articles = listArticlesByEdition(edition);
  const plan = readThemePlan(getDb(), edition) as IssueThemePlan | null;
  return { articles, plan, issueNo: issueNumberOf(edition) };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ edition: string }>;
}): Promise<Metadata> {
  const { edition } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edition)) return {};

  const { articles, plan, issueNo } = loadEdition(edition);
  if (articles.length === 0) return {};

  return pageMetadata({
    title: issueTitle({ edition, issueNo, plan, articles }),
    description: issueDescription({ edition, plan, articles }, { dated: true }),
    path: `/archive/${edition}`,
    edition,
    type: 'article',
  });
}

export default async function EditionPage({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edition)) notFound();

  const { articles: all, plan, issueNo } = loadEdition(edition);
  if (all.length === 0) notFound();

  const picks = all;
  const [, m, d] = edition.split('-');
  const themeTitle = themeTitleOf(plan);
  const themeSentence = plan?.theme?.trim() ?? '';
  const themeDeck = themeSentence && themeSentence !== themeTitle ? themeSentence : '';
  const intro = plan?.intro?.trim() ?? '';

  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <h1>Deepread</h1>
          <span className="brand-sub">
            {issueNo > 0 ? `第 ${issueNo} 期 · ` : ''}
            {Number(m)} 月 {Number(d)} 日
          </span>
        </div>
        <p className="dateline">
          <Link href="/archive" className="nav-link">
            ← 全部往期
          </Link>
        </p>
      </header>
      <div className="rule" aria-hidden="true">
        <span className="rule-dot" />
      </div>

      {themeTitle && (
        <header className="issue-heading">
          <h2>{themeTitle}</h2>
          {themeDeck && <p className="issue-theme">{themeDeck}</p>}
        </header>
      )}

      {(themeTitle || intro) && (
        <div className="issue-intro">
          {intro && <p>{intro}</p>}
          <AiLabel variant="intro" />
        </div>
      )}

      <div className="picks">
        {picks.map((a) => (
          <article className="pick" key={a.id}>
            <h2>
              <a href={a.url} target="_blank" rel="noreferrer noopener">
                {a.title}
              </a>
            </h2>
            {a.summary && (
              <>
                <p className="pick-summary">{a.summary}</p>
                <AiLabel variant="summary" />
              </>
            )}
            <EditionQuestions article={a} liveChat={LIVE_CHAT} />
            <p className="pick-meta">
              {a.account && <span>{a.account}</span>}
              {a.wordCount > 0 && <span>{a.wordCount} 字</span>}
            </p>
          </article>
        ))}
      </div>

      <div id="subscribe">
        <SubscribeForm variant="compact" source="issue_footer" />
      </div>
    </main>
  );
}
