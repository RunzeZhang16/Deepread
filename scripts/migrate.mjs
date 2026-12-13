#!/usr/bin/env node
// 把现有的 JSON 数据导入 SQLite
//
// 用法：npm run migrate            仅同步
//       npm run migrate -- --prune 同步后把库里多出来的源、没有正文的文章清掉

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

const ROOT = process.cwd();
const DATA = path.join(ROOT, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA, 'deepread.db');

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
  } catch {
    return fallback;
  }
}

function idFor(url) {
  return crypto.createHash('sha1').update(String(url)).digest('hex').slice(0, 12);
}

const PRUNE = process.argv.includes('--prune');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(fs.readFileSync(path.join(ROOT, 'db/schema.sql'), 'utf8'));

const feeds = readJson('feeds.json', { feeds: [] }).feeds ?? [];
const cands = readJson('candidates.json', { items: [] }).items ?? [];
const arts = readJson('articles.json', { articles: [] }).articles ?? [];

let added = { sources: 0, candidates: 0, articles: 0 };
const count = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;

// 同一个 id 的源换了地址（比如列表页从首页换到栏目页）：先改老行的 url，避免主键冲突
const findById = db.prepare('SELECT id, url, name FROM sources WHERE id = ?');
const findUrl = db.prepare('SELECT id FROM sources WHERE url = ?');
for (const f of feeds) {
  const id = f.id || idFor(f.url);
  const row = findById.get(id);
  if (row && row.url !== f.url && !findUrl.get(f.url)) {
    db.prepare('UPDATE sources SET url = ? WHERE id = ?').run(f.url, id);
    console.log(`  源地址更新: ${row.name}  ${row.url} → ${f.url}`);
  }
}

const insSource = db.prepare(`
  INSERT INTO sources (id, name, url, category, weight, enabled, type, block_words)
  VALUES (@id, @name, @url, @category, @weight, @enabled, @type, @blockWords)
  ON CONFLICT(url) DO UPDATE SET
    name=excluded.name, category=excluded.category, weight=excluded.weight,
    enabled=excluded.enabled, type=excluded.type, block_words=excluded.block_words
`);

const insCand = db.prepare(`
  INSERT INTO candidates (id, source_id, source_name, title, url, summary, category, published_at, fetched_at, score, reason, status)
  VALUES (@id, @sourceId, @sourceName, @title, @url, @summary, @category, @publishedAt, @fetchedAt, @score, @reason, @status)
  ON CONFLICT(url) DO UPDATE SET
    score=excluded.score, reason=excluded.reason, status=excluded.status, summary=excluded.summary
`);

const insArt = db.prepare(`
  INSERT INTO articles (id, url, title, account, site, status, word_count, excerpt, summary, questions,
                        published_at, fetched_at, category, score, note, error, enrich_error)
  VALUES (@id, @url, @title, @account, @site, @status, @wordCount, @excerpt, @summary, @questions,
          @publishedAt, @fetchedAt, @category, @score, @note, @error, @enrichError)
  ON CONFLICT(url) DO UPDATE SET
    title=excluded.title, summary=excluded.summary, questions=excluded.questions,
    word_count=excluded.word_count, score=excluded.score
`);

const tx = db.transaction(() => {
  for (const f of feeds) {
    const r = insSource.run({
      id: f.id || idFor(f.url),
      name: f.name,
      url: f.url,
      category: f.category ?? null,
      weight: f.weight ?? 55,
      enabled: f.enabled ? 1 : 0,
      type: f.type ?? 'rss',
      blockWords: f.blockWords ?? null,
    });
    added.sources += r.changes;
  }
  for (const c of cands) {
    const r = insCand.run({
      id: c.id || idFor(c.url),
      sourceId: c.sourceId ?? null,
      sourceName: c.sourceName ?? null,
      title: c.title,
      url: c.url,
      summary: c.summary ?? '',
      category: c.category ?? null,
      publishedAt: c.publishedAt ?? null,
      fetchedAt: c.fetchedAt ?? null,
      score: typeof c.score === 'number' ? c.score : null,
      reason: c.reason ?? null,
      status: c.status ?? 'new',
    });
    added.candidates += r.changes;
  }
  for (const a of arts) {
    // 没有正文的旧记录不再导入
    if ((a.status ?? 'full') !== 'full') continue;
    const r = insArt.run({
      id: a.id || idFor(a.url),
      url: a.url,
      title: a.title ?? '',
      account: a.account ?? null,
      site: a.site ?? null,
      status: a.status ?? 'full',
      wordCount: a.wordCount ?? 0,
      excerpt: a.excerpt ?? '',
      summary: a.summary ?? null,
      questions: a.questions ? JSON.stringify(a.questions) : null,
      publishedAt: a.publishedAt ?? null,
      fetchedAt: a.fetchedAt ?? null,
      category: a.category ?? null,
      score: typeof a.score === 'number' ? a.score : null,
      note: a.note ?? null,
      error: a.error ?? null,
      enrichError: a.enrichError ?? null,
    });
    added.articles += r.changes;
  }
});
tx();

// --prune：把库里多出来的源、没有正文的文章清掉（以 feeds.json 为准）
if (PRUNE) {
  const keep = new Set(feeds.map((f) => f.url));
  const extra = db.prepare('SELECT id, name, url FROM sources').all().filter((r) => !keep.has(r.url));

  if (extra.length) {
    const delCand = db.prepare('DELETE FROM candidates WHERE source_id = ?');
    const delSrc = db.prepare('DELETE FROM sources WHERE id = ?');
    db.transaction(() => {
      for (const r of extra) {
        delCand.run(r.id);
        delSrc.run(r.id);
      }
    })();
    console.log('\n—— 清理（--prune）——');
    for (const r of extra) console.log(`  删除源: ${r.name}  ${r.url}`);
  } else {
    console.log('\n—— 清理（--prune）——\n  没有多余的源');
  }

  const badArts = db.prepare("DELETE FROM articles WHERE status IS NULL OR status <> 'full'").run().changes;
  if (badArts) console.log(`  删除无正文文章: ${badArts} 篇`);

  // 老库可能还留着速览列，顺手清掉
  const artCols = db.prepare('PRAGMA table_info(articles)').all().map((c) => c.name);
  if (artCols.includes('title_only')) {
    const n = db.prepare('DELETE FROM articles WHERE title_only = 1').run().changes;
    if (n) console.log(`  删除速览文章: ${n} 篇`);
  }
}

console.log('\n—— 迁移完成 ——');
console.log('数据库:', DB_PATH);
console.log(`源 ${count('sources')} · 候选 ${count('candidates')} · 文章 ${count('articles')}`);
console.log('本次写入:', added);
