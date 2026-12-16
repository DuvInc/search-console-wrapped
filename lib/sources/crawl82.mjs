// Source: Crawl82 (https://crawl82.com). Crawl82 keeps a site's Search Console history day by day and page by page,
// and its CLI answers read-only SQL on it. This is the only file that talks to Crawl82.
//
// Contract: readCrawl82({ site, year, run }) -> data.json (see AGENTS.md).
//   run(args: string[]) -> Promise<object>   runs `crawl82 <args>` and returns its parsed JSON. Injected in tests.
// What Crawl82 gives: every day of the year, every page with its first day on Google over the whole history (from
// the day the site connected Search Console, up to 16 months back). What it does not: searches for the whole year.
// Its searches cover the last crawl's window (90 days), and the film says so.

import { execFile } from 'node:child_process';
import { COUNTRY_LIKE, LANGUAGES } from '../names.mjs';

const ROWS = 200; // the CLI's cap per query

/** Runs the real CLI. Needs `npm i -g @crawl82/cli` and `crawl82 auth login` (scopes sites:read is enough). */
export function cliRunner(bin = 'crawl82') {
  return (args) => new Promise((resolve, reject) => {
    execFile(bin, [...args, '--output', 'json'], { maxBuffer: 64 << 20, timeout: 120_000 }, (err, stdout, stderr) => {
      let out = null;
      try { out = JSON.parse(stdout); } catch { /* handled below */ }
      if (out && out.error) return reject(new Error(`crawl82 ${args.slice(0, 2).join(' ')}: ${out.error.message || JSON.stringify(out.error)}`));
      if (err && !out) {
        if (err.code === 'ENOENT') return reject(new Error('crawl82 CLI not found. Install it: npm install --global @crawl82/cli, then crawl82 auth login'));
        return reject(new Error(`crawl82 ${args.slice(0, 2).join(' ')} failed: ${(stderr || err.message).trim()}`));
      }
      resolve(out);
    });
  });
}

const host = (s) => String(s || '').replace(/^sc-domain:/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();

/** The Crawl82 site for a domain ("example.com") or an id ("site_..."). */
export async function findSite(run, site) {
  if (/^site_/.test(site)) return { id: site, name: site };
  const list = (await run(['sites', 'list'])).sites || [];
  const want = host(site);
  const hit = list.find((s) => host(s.name) === want || host(s.start_url) === want || host(s.search_console) === want);
  if (!hit) throw new Error(`no Crawl82 site for ${site}. Sites in this workspace: ${list.map((s) => s.name).join(', ') || 'none'}. Add it with crawl82 sites add, then connect Search Console in the app.`);
  if (!hit.search_console) throw new Error(`${hit.name} has no Search Console property connected in Crawl82. Connect it in the site settings, wait for the first sync, then run again.`);
  return hit;
}

/**
 * The SQL that reads pages, exported so a test can run it on SQLite against groupPages() in JavaScript.
 * F: every path with its first day on Google and its clicks of the year. GROUPS: those paths grouped.
 */
export function pageSql(year) {
  const y0 = `${year}-01-01`, y1 = `${year}-12-31`;
  // Pages, hosts merged by path (a www move is one page): the path is what follows the host in the URL.
  // Nested subqueries, not WITH: the history validator takes a CTE name for a table it does not know.
  const F = `(SELECT path, min(date) AS fs, sum(CASE WHEN date >= '${y0}' THEN clicks ELSE 0 END) AS c
    FROM (SELECT substr(url, instr(substr(url, 9), '/') + 8) AS path, date, clicks FROM gsc_page_daily
      WHERE impressions > 0 AND date <= '${y1}') GROUP BY path)`;
  // Every page, grouped where the data lives: month of its first impression, the language folder if the path starts
  // with one (/es/, /pt-br/), the folder after it. Pages at the root of the site fall in one bucket a month. Thousands
  // of URLs become a few hundred rows, read 200 at a time (the CLI's cap).
  // the same languages as langOf() in lib/names.mjs, so SQL and JavaScript group a page the same way
  const CODES = Object.keys(LANGUAGES).map((c) => `'${c}'`).join(', ');
  const BARE = Object.keys(LANGUAGES).filter((c) => !COUNTRY_LIKE.has(c)).map((c) => `'${c}'`).join(', ');
  const T = `(SELECT fs, c, CASE WHEN instr(r1, '/') > 0 THEN substr(r1, 1, instr(r1, '/') - 1) ELSE r1 END AS s1,
      CASE WHEN instr(r1, '/') > 0 THEN substr(r1, instr(r1, '/') + 1) ELSE '' END AS r2
    FROM (SELECT fs, c, substr(path, 2) AS r1 FROM ${F}))`;
  // langOf() is case-insensitive and takes a region of 2 to 4 letters (/pt-br/, /zh-Hant/), never digits (/es-12/)
  const U = `(SELECT fs, c, s1, r2,
      (lower(s1) IN (${BARE}) OR (length(s1) BETWEEN 5 AND 7 AND substr(s1, 3, 1) IN ('-', '_')
        AND lower(substr(s1, 1, 2)) IN (${CODES}) AND lower(substr(s1, 4)) NOT GLOB '*[^a-z]*')) AS lg,
      CASE WHEN instr(r2, '/') > 0 THEN substr(r2, 1, instr(r2, '/') - 1) ELSE r2 END AS s2,
      CASE WHEN instr(r2, '/') > 0 AND length(substr(r2, instr(r2, '/') + 1)) > 0 THEN 1 ELSE 0 END AS deep FROM ${T})`;
  const GROUPS = `SELECT substr(fs, 1, 7) AS m, CASE WHEN lg THEN lower(substr(s1, 1, 2)) END AS lang,
      CASE WHEN lg THEN (CASE WHEN deep = 1 THEN s2 ELSE '' END) ELSE (CASE WHEN r2 <> '' THEN s1 ELSE '' END) END AS sec,
      count(*) AS n, sum(c) AS c FROM ${U} GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`;
  return { F, GROUPS };
}

export async function readCrawl82({ site, year, run = cliRunner(), onProgress = () => {}, maxGroups = 5000 }) {
  const s = await findSite(run, site);
  const sql = async (target, q) => {
    const r = await run(['sql', 'query', s.id, '--target', target, '--limit', String(ROWS), '--sql', q]);
    if (r.ok === false) throw new Error(`Crawl82 SQL: ${r.error}`);
    return r.rows || [];
  };
  const y0 = `${year}-01-01`, y1 = `${year}-12-31`;

  onProgress('history');
  const [{ d0: historyStart = null } = {}] = await sql('history', 'SELECT min(date) AS d0 FROM gsc_daily');
  if (!historyStart) throw new Error(`${s.name}: no Search Console history yet in Crawl82. Wait for the first sync (it imports up to 16 months), then run again.`);

  onProgress('days');
  const daily = [];
  for (const [a, b] of [[`${year}-01-01`, `${year}-06-30`], [`${year}-07-01`, y1]]) {
    const rows = await sql('history', `SELECT date, clicks, impressions FROM gsc_daily WHERE date BETWEEN '${a}' AND '${b}' ORDER BY date`);
    for (const r of rows) daily.push([r.date, r.clicks || 0, r.impressions || 0]);
  }

  const { F, GROUPS } = pageSql(year);
  onProgress('top pages');
  const top = await sql('history', `SELECT path, fs, c FROM ${F} WHERE c > 0 ORDER BY c DESC, path LIMIT 20`);
  const pages = top.map((r) => ({ url: r.path, clicks: r.c || 0, firstSeen: r.fs }));
  onProgress('new pages');
  const singles = (await sql('history', `SELECT path, fs, c FROM ${F} WHERE fs >= '${y0}' AND c > 0 ORDER BY c DESC, path LIMIT 50`))
    .map((r) => ({ path: r.path, firstSeen: r.fs, clicks: r.c || 0 }));
  const groups = [];
  for (let off = 0; ; off += ROWS) {
    const rows = await sql('history', `${GROUPS} LIMIT ${ROWS} OFFSET ${off}`);
    for (const r of rows) groups.push({ month: r.m, lang: r.lang || null, sec: r.sec || '', pages: r.n || 0, clicks: r.c || 0 });
    onProgress(`page groups ${groups.length}`);
    if (rows.length < ROWS || groups.length >= maxGroups) break;
  }

  onProgress('searches');
  const topQ = await sql('crawl', 'SELECT query, clicks, impressions FROM gsc_site_queries ORDER BY clicks DESC LIMIT 10');
  const [{ n: distinct = 0 } = {}] = await sql('crawl', 'SELECT count(*) AS n FROM gsc_site_queries');

  return {
    site: s.name, year, source: 'crawl82',
    historyStart,
    daily,
    pages,
    firstSeen: { groups, singles },
    queries: {
      window: 'last 90 days',
      rows: topQ.map((r) => [r.query, r.clicks || 0, r.impressions || 0]),
      distinct: distinct || null,
      // Crawl82 keeps the top 5,000 searches of a site: 5,000 means "at least".
      distinctIsFloor: distinct >= 5000,
    },
    firstClick: null,
  };
}
