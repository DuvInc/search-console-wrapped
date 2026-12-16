import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findSite, readCrawl82 } from '../lib/sources/crawl82.mjs';
import { findProperty, readGscApi } from '../lib/sources/gsc-api.mjs';
import { parseCsv, readExport } from '../lib/sources/gsc-export.mjs';
import { buildWrapped } from '../lib/stats.mjs';

/* ---- Crawl82: a fake CLI that answers by the shape of the SQL ---- */
function fakeCrawl82({ connected = true } = {}) {
  const calls = [];
  const run = async (args) => {
    calls.push(args);
    if (args[0] === 'sites') return { sites: [{ id: 'site_1', name: 'example.com', start_url: 'https://www.example.com/', search_console: connected ? 'sc-domain:example.com' : null }] };
    const target = args[args.indexOf('--target') + 1], sql = args[args.indexOf('--sql') + 1];
    assert.doesNotMatch(sql, /\bWITH\b/i, 'no CTE: the history validator refuses them inside a subquery');
    if (/min\(date\) AS d0/.test(sql)) return { ok: true, rows: [{ d0: '2025-08-30' }] };
    if (/FROM gsc_daily WHERE date BETWEEN '2026-01-01'/.test(sql)) return { ok: true, rows: [{ date: '2026-01-01', clicks: 2, impressions: 40 }, { date: '2026-03-02', clicks: 30, impressions: 900 }] };
    if (/FROM gsc_daily WHERE date BETWEEN '2026-07-01'/.test(sql)) return { ok: true, rows: [{ date: '2026-09-09', clicks: 90, impressions: 3000 }] };
    if (/LIMIT 20$/.test(sql)) return { ok: true, rows: [{ path: '/', fs: '2025-08-30', c: 80 }, { path: '/blog/a', fs: '2026-06-02', c: 42 }] };
    if (/LIMIT 50$/.test(sql)) return { ok: true, rows: [{ path: '/blog/a', fs: '2026-06-02', c: 42 }] };
    if (target === 'history' && /count\(\*\) AS n/.test(sql)) {
      const off = Number(/OFFSET (\d+)/.exec(sql)[1]);
      const all = Array.from({ length: 230 }, (_, i) => ({ m: '2026-06', lang: null, sec: `s${i}`, n: 1, c: 0 }));
      all[0] = { m: '2026-06', lang: null, sec: 'blog', n: 12, c: 42 };
      return { ok: true, rows: all.slice(off, off + 200) };
    }
    if (target === 'crawl' && /count\(\*\)/.test(sql)) return { ok: true, rows: [{ n: 5000 }] };
    if (target === 'crawl') return { ok: true, rows: [{ query: 'example', clicks: 50, impressions: 900 }, { query: 'blog a', clicks: 9, impressions: 300 }] };
    throw new Error(`unexpected SQL: ${sql}`);
  };
  return { run, calls };
}

test('crawl82: reads days, pages, groups (paged) and searches into a data.json', async () => {
  const { run, calls } = fakeCrawl82();
  const d = await readCrawl82({ site: 'https://www.example.com', year: 2026, run });
  assert.equal(d.site, 'example.com');
  assert.equal(d.daily.length, 3);
  assert.equal(d.firstSeen.groups.length, 230);
  assert.equal(calls.filter((a) => (a[a.indexOf('--sql') + 1] || '').includes('OFFSET')).length, 2);
  assert.deepEqual(d.queries, { window: 'last 90 days', rows: [['example', 50, 900], ['blog a', 9, 300]], distinct: 5000, distinctIsFloor: true });
  const w = buildWrapped(d);
  assert.equal(w.searches.distinctLabel, '5,000+');
  assert.equal(w.searches.windowNote, 'Searches: last 90 days');
  assert.deepEqual(w.ships.items.map((i) => i.label), ['12 new /blog/ pages']);
});

test('crawl82: a site without Search Console, or not in the workspace, says what to do', async () => {
  await assert.rejects(findSite(fakeCrawl82({ connected: false }).run, 'example.com'), /no Search Console property connected/);
  await assert.rejects(findSite(fakeCrawl82().run, 'other.org'), /no Crawl82 site for other\.org.*example\.com/);
});

/* ---- Search Console API: a fake fetch ---- */
function fakeGoogle() {
  const bodies = [];
  const fetchImpl = async (url, init = {}) => {
    const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
    assert.equal(init.headers.authorization, 'Bearer t0k');
    if (url.endsWith('/sites')) return ok({ siteEntry: [{ siteUrl: 'https://example.com/', permissionLevel: 'siteOwner' }, { siteUrl: 'sc-domain:example.com', permissionLevel: 'siteFullUser' }] });
    const b = JSON.parse(init.body);
    bodies.push(b);
    const dim = b.dimensions[0];
    if (dim === 'date' && b.startDate === '2026-01-01') return ok({ rows: [{ keys: ['2026-01-03'], clicks: 1, impressions: 10 }, { keys: ['2026-05-01'], clicks: 40, impressions: 800 }, { keys: ['2026-12-13'], clicks: 9, impressions: 200 }] });
    if (dim === 'date') return ok({ rows: [{ keys: ['2025-09-02'], clicks: 0, impressions: 3 }] });
    if (dim === 'query' && b.startDate === '2026-01-03') return ok({ rows: [{ keys: ['example login'], clicks: 1 }] });
    if (dim === 'query') return ok({ rows: [{ keys: ['example'], clicks: 30, impressions: 300 }, { keys: ['examples'], clicks: 5, impressions: 90 }] });
    if (dim === 'page' && b.startDate === '2026-01-01' && b.endDate === '2026-12-31') return ok({ rows: [{ keys: ['https://example.com/'], clicks: 35, impressions: 700 }, { keys: ['https://example.com/es/x'], clicks: 15, impressions: 300 }] });
    if (dim === 'page' && b.startDate.startsWith('2025-09')) return ok({ rows: [{ keys: ['https://example.com/'], clicks: 0 }] });
    if (dim === 'page' && b.startDate.startsWith('2026-05')) return ok({ rows: Array.from({ length: 6 }, (_, i) => ({ keys: [`https://example.com/es/p${i}`] })).concat([{ keys: ['https://example.com/es/x'] }]) });
    return ok({ rows: [] });
  };
  return { fetchImpl, bodies };
}

test('gsc-api: picks the domain property, reads 16 months of pages, finds the first search', async () => {
  const { fetchImpl, bodies } = fakeGoogle();
  const d = await readGscApi({ site: 'example.com', year: 2026, token: 't0k', fetchImpl });
  assert.equal(d.site, 'example.com');
  assert.equal(d.historyStart, '2025-09-02');
  assert.deepEqual(d.firstClick, { date: '2026-01-03', query: 'example login' });
  assert.equal(d.queries.distinct, 2);
  assert.ok(bodies.filter((b) => b.dimensions[0] === 'page').length >= 15, 'one page query a month of history');
  const w = buildWrapped(d);
  assert.deepEqual(w.ships.items.map((i) => i.label), ['Site in Spanish']);
  assert.equal(w.firstClick.query, 'example login');
});

test('gsc-api: without a domain property, the root prefix wins over a folder prefix', async () => {
  const call = async () => ({ siteEntry: [{ siteUrl: 'https://example.com/blog/', permissionLevel: 'siteOwner' }, { siteUrl: 'http://example.com/', permissionLevel: 'siteOwner' }, { siteUrl: 'https://example.com/', permissionLevel: 'siteOwner' }] });
  assert.equal(await findProperty(call, 'example.com'), 'https://example.com/');
});

test('gsc-api: findProperty prefers sc-domain, and errors name the properties', async () => {
  const call = async () => ({ siteEntry: [{ siteUrl: 'https://example.com/', permissionLevel: 'siteOwner' }, { siteUrl: 'sc-domain:example.com', permissionLevel: 'siteOwner' }] });
  assert.equal(await findProperty(call, 'www.example.com'), 'sc-domain:example.com');
  await assert.rejects(findProperty(call, 'nope.org'), /no Search Console property for nope\.org/);
  await assert.rejects(readGscApi({ site: 'x.com', year: 2026, token: '' }), /no access token/);
});

/* ---- The export of the Performance report ---- */
test('parseCsv: quotes, doubled quotes, BOM, CRLF, semicolons', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
  assert.deepEqual(parseCsv('a;b\n1;2\n'), [['a', 'b'], ['1', '2']]);
});

test('gsc-export: reads a French export, files told apart by their content and name', () => {
  const d = readExport({ path: fileURLToPath(new URL('./fixtures/export-fr', import.meta.url)) });
  assert.equal(d.site, 'example.com');
  assert.equal(d.year, 2026);
  assert.deepEqual(d.daily, [['2026-01-01', 1, 98], ['2026-01-02', 3, 120], ['2026-03-15', 1204, 30210]]);
  assert.deepEqual(d.queries.rows.map((r) => r[0]), ['example', 'invoice, free', 'say "hi"']);
  assert.equal(d.queries.window, 'year');
  assert.equal(d.historyStart, null);
  const w = buildWrapped(d);
  assert.equal(w.ships.mode, 'impressions');
  assert.equal(w.pages[0].name, 'Your homepage');
});

test('gsc-export: an export that crosses the year labels its searches and its pages', () => {
  const dir = fileURLToPath(new URL('./fixtures/export-fr', import.meta.url));
  const d = readExport({ path: dir, year: 2026 });
  assert.equal(d.pagesWindow, 'year');
  const w = buildWrapped({ ...d, daily: [['2025-11-02', 3, 9], ...d.daily], queries: { ...d.queries, window: 'since Nov 2, 2025' }, pagesWindow: 'since Nov 2, 2025' });
  assert.equal(w.pagesNote, 'Pages: since Nov 2, 2025');
  assert.equal(w.searches.windowNote, 'Searches: since Nov 2, 2025');
});

test('crawl82: the SQL groups pages exactly like groupPages() in JavaScript', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { pageSql } = await import('../lib/sources/crawl82.mjs');
  const { groupPages } = await import('../lib/launches.mjs');
  const paths = ['/', '/pricing', '/blog/', '/blog/a', '/Blog/b', '/es/', '/es/x', '/es/blog/y', '/FR/blog/a', '/zh-Hant/blog/a',
    '/es-12/blog/a', '/pt-br/guides/z', '/ca/store/item', '/ca-es/x/y', '/uk/shop/a', '/docs/a/b/c', '/x_y/z'];
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE gsc_page_daily (url TEXT, date TEXT, clicks INT, impressions INT)');
  const ins = db.prepare('INSERT INTO gsc_page_daily VALUES (?, ?, ?, ?)');
  paths.forEach((p, i) => ins.run(`https://www.example.com${p}`, `2026-0${1 + (i % 9)}-1${i % 9}`, i, 10));
  const { GROUPS } = pageSql(2026);
  const sql = db.prepare(GROUPS).all().map((r) => ({ month: r.m, lang: r.lang || null, sec: r.sec || '', pages: r.n, clicks: r.c }));
  const js = groupPages(paths.map((p, i) => ({ path: p, firstSeen: `2026-0${1 + (i % 9)}-1${i % 9}`, clicks: i })));
  const key = (g) => `${g.month}|${g.lang}|${g.sec}|${g.pages}|${g.clicks}`;
  assert.deepEqual(sql.map(key).sort(), js.map(key).sort());
});
