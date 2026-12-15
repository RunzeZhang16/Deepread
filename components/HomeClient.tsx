'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Article } from '@/lib/store';
import ChatPanel from '@/components/ChatPanel';
import { track } from '@/lib/track';
import { getRead, getSaved, markRead, toggleSaved } from '@/lib/local';
import SubscribeForm from '@/components/SubscribeForm';
import AiLabel from '@/components/AiLabel';
import { useScrollMemory } from '@/lib/scroll-memory';

type Hint = { kind: 'ok' | 'err' | 'info'; text: string } | null;
type Ask = { article: Article; question: string } | null;

interface HomeClientProps {
  /** 服务端渲染好的最新一期，首屏直接有正文 */
  initialArticles: Article[];
  readonly: boolean;
  liveChat: boolean;
  /** 在服务端按北京时间算好，避免客户端首次渲染不一致 */
  todayLabel: string;
}

export default function Home({ initialArticles, readonly, liveChat, todayLabel }: HomeClientProps) {
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [enriching, setEnriching] = useState<Record<string, boolean>>({});
  const [hint, setHint] = useState<Hint>(null);
  const [pendingAsk, setPendingAsk] = useState<Ask>(null);
  const [chat, setChat] = useState<Ask>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    track('page_view');
    setSavedIds(getSaved().map((x) => x.id));
    setReadIds(Object.keys(getRead()));
  }, []);

  function onSave(a: { id: string; title: string; url: string; account?: string | null }) {
    const now = toggleSaved({ id: a.id, title: a.title, url: a.url, account: a.account ?? undefined });
    track(now ? 'save_click' : 'unsave_click', { id: a.id });
    setSavedIds(getSaved().map((x) => x.id));
  }

  function onOpen(a: { id: string }) {
    markRead(a.id);
    setReadIds(Object.keys(getRead()));
  }

  const picks = articles;

  // 从文章页切回来时，回到刚才读到的那一篇，而不是被顶到页首
  useScrollMemory(picks.length > 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = url.trim();
    if (!value || adding) return;
    setAdding(true);
    setHint({ kind: 'info', text: '抓正文、写摘要、出三个问题…' });
    try {
      const res = await fetch('/api/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || data.reason === 'duplicate') {
        setHint({ kind: 'info', text: data.message ?? '没加成功' });
        return;
      }
      setArticles((prev) => [data.article, ...prev]);
      setUrl('');
      setShowAdd(false);
      setHint({ kind: 'ok', text: `已添加：${data.article.title.slice(0, 20)}` });
    } catch {
      setHint({ kind: 'err', text: '网络错误' });
    } finally {
      setAdding(false);
    }
  }

  async function regenerate(article: Article) {
    setEnriching((s) => ({ ...s, [article.id]: true }));
    try {
      const res = await fetch(`/api/articles/${article.id}/enrich`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setArticles((prev) => prev.map((a) => (a.id === article.id ? data.article : a)));
      } else {
        setHint({ kind: 'err', text: data.message ?? '生成失败' });
      }
    } finally {
      setEnriching((s) => ({ ...s, [article.id]: false }));
    }
  }

  return (
    <div className="layout">
      <main className="wrap">
        <header className="masthead">
          <div className="brand">
            <h1>Deepread</h1>
            <span className="brand-sub">每周五晚 7 点 · 8 篇值得读的长文</span>
          </div>
          <p className="dateline">
            <Link href="/archive" className="nav-link">
              往期
            </Link>
            <span className="nav-sep">·</span>
            <Link href="/saved" className="nav-link">
              收藏
            </Link>
            <span className="nav-sep">·</span>
            <a href="#subscribe" className="nav-link">
              邮件
            </a>
            <span className="nav-sep">·</span>
            {todayLabel}
          </p>
        </header>
        <div className="rule" aria-hidden="true">
          <span className="rule-dot" />
        </div>

        <p className="home-intro">
          从近期文章里挑出最值得慢慢读的，每篇配一段摘要和两个问题。点开问题，可以看到回答。
        </p>

        {!readonly && (
          <div className="edition-tools">
            <button className="ghost" onClick={() => setShowAdd((v) => !v)}>
              {showAdd ? '收起' : '＋ 添加文章'}
            </button>
            <Link href="/recall" className="ghost" prefetch={false}>
              召回池
            </Link>
          </div>
        )}

        {showAdd && !readonly && (
          <>
            <form className="paste" onSubmit={submit}>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="粘贴文章链接"
                disabled={adding}
                autoFocus
              />
              <button type="submit" disabled={adding || !url.trim()}>
                {adding ? '处理中…' : '添加'}
              </button>
            </form>
          </>
        )}

        {hint && <div className={`hint ${hint.kind}`}>{hint.text}</div>}

          <>
            <section className="picks" id="picks">
              {picks.map((a) => (
                <article
                  className={`pick${readIds.includes(a.id) ? ' read' : ''}${a.isCover ? ' cover' : ''}`}
                  key={a.id}
                  data-cat={a.category ?? ''}
                >
                  {a.isCover && <p className="cover-label">本期专题</p>}
                  <div className="pick-head">
                    <h2>
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        onClick={() => {
                          track('article_click', { id: a.id, cat: a.category ?? '', score: a.score ?? null });
                          onOpen(a);
                        }}
                      >
                        {a.title}
                      </a>
                      {readIds.includes(a.id) && <span className="read-tag">已读</span>}
                    </h2>
                    <button
                      type="button"
                      className={`save-btn${savedIds.includes(a.id) ? ' on' : ''}`}
                      aria-label={savedIds.includes(a.id) ? '取消收藏' : '收藏'}
                      title={savedIds.includes(a.id) ? '取消收藏' : '收藏，7 天后自动清理'}
                      onClick={() => onSave(a)}
                    >
                      {savedIds.includes(a.id) ? '★' : '☆'}
                    </button>
                  </div>

                  {a.summary && (
                    <>
                      <p className="pick-summary">{a.summary}</p>
                      <AiLabel variant="summary" />
                    </>
                  )}

                  {a.questions && a.questions.length > 0 ? (
                    <div className="pick-qs">
                      {a.questions.slice(0, 2).map((q, qi) => (
                        <button
                          key={q}
                          data-n={String(qi + 1).padStart(2, '0')}
                          onClick={() => {
                            track('question_click', { id: a.id, q });
                            setPendingAsk({ article: a, question: q });
                          }}
                        >
                          <span>{q}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    !readonly &&
                    !a.summary && (
                      <button
                        className="ghost small"
                        disabled={enriching[a.id]}
                        onClick={() => regenerate(a)}
                      >
                        {enriching[a.id] ? '生成中…' : '生成摘要和问题'}
                      </button>
                    )
                  )}

                  {pendingAsk?.article.id === a.id && (
                    <div className="ask-confirm">
                      <span>要不要让 DeepSeek 帮你想想这个问题？</span>
                      <div className="ask-actions">
                        <button
                          className="yes"
                          onClick={() => {
                            setChat(pendingAsk);
                            setPendingAsk(null);
                          }}
                        >
                          好，问一下
                        </button>
                        <button className="no" onClick={() => setPendingAsk(null)}>
                          不用，我去读原文
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="pick-meta">
                    {a.account && <span>{a.account}</span>}
                    {a.wordCount > 0 && <span>{a.wordCount} 字</span>}
                  </p>

                  {chat?.article.id === a.id && (
                    <ChatPanel
                      key={chat.question}
                      article={a}
                      initialQuestion={chat.question}
                      onClose={() => setChat(null)}
                      liveChat={liveChat}
                    />
                  )}
                </article>
              ))}
            </section>

            <div id="subscribe">
              <SubscribeForm variant="card" source="after_list" />
            </div>


            {picks.length === 0 && (
              <p className="empty">
                今天还没有内容。
                <br />
                去召回池挑几篇。
              </p>
            )}
          </>

      </main>
    </div>
  );
}
