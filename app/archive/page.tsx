import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import { latestEdition, listAllEditions } from '@/lib/store';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const editions = listAllEditions();
  return pageMetadata({
    title: 'Deepread · 往期',
    description:
      editions.length > 0
        ? `Deepread 期数目录，已出 ${editions.length} 期。每周五晚 7 点更新，每期 8 篇值得读的长文。`
        : 'Deepread 期数目录。每周五晚 7 点更新，每期 8 篇值得读的长文。',
    path: '/archive',
    edition: latestEdition(),
  });
}

function fmt(date: string) {
  const [y, m, d] = date.split('-');
  const week = ['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T00:00:00+08:00`).getDay()];
  return { main: `${Number(m)} 月 ${Number(d)} 日`, sub: `${y} · 周${week}` };
}

export default async function ArchivePage() {
  const editions = listAllEditions().filter((e) => e.count > 0);
  const currentEdition = latestEdition();

  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <h1>往期</h1>
          <span className="brand-sub">共 {editions.length} 期</span>
        </div>
        <p className="dateline">
          <Link href="/" className="nav-link">
            ← 回到今天
          </Link>
        </p>
      </header>
      <div className="rule" aria-hidden="true">
        <span className="rule-dot" />
      </div>

      <ul className="archive-list">
        {editions.map((e) => {
          const f = fmt(e.edition);
          return (
            <li key={e.edition}>
              <Link href={`/archive/${e.edition}`}>
                <span className="arc-date">
                  {f.main}
                  {e.edition === currentEdition && <span className="arc-badge">本期</span>}
                </span>
                <span className="arc-meta">
                  {f.sub} · 正文 {e.count} 篇
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {editions.length === 0 && (
        <p className="empty">
          还没有内容。
          <br />
          下一期发布后会出现在这里。
        </p>
      )}
    </main>
  );
}
