import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listArticlesByEdition } from '@/lib/store';
import AiLabel from '@/components/AiLabel';

export const dynamic = 'force-dynamic';

export default async function EditionPage({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edition)) notFound();

  const all = listArticlesByEdition(edition);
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
