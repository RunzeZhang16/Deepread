import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDb } from '@/lib/db';
import {
  issueDescription,
  issueTitle,
  pageMetadata,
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

  const { articles: all } = loadEdition(edition);
  if (all.length === 0) notFound();

  const picks = all;
  const [y, m, d] = edition.split('-');

  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <h1>{Number(m)} 月 {Number(d)} 日</h1>
          <span className="brand-sub">{y}</span>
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
            <p className="pick-meta">
              {a.account && <span>{a.account}</span>}
              {a.wordCount > 0 && <span>{a.wordCount} 字</span>}
            </p>
          </article>
        ))}
      </div>


    </main>
  );
}
