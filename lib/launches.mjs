// What a site launched this year, guessed from Search Console alone: the month each page got its first impression.
// A batch of pages in one folder that all start showing in the same month is a launch ("37 new /file-formats/ pages");
// a batch of pages in a new language is a translation ("Site in Spanish"). Pure: no network, no clock.
//
// The input is grouped, not one row a page: a site with 100,000 URLs is a few hundred groups, and a source can do the
// grouping where the data lives (Crawl82 does it in SQL). groupPages() is the same grouping in JavaScript.

import { LANGUAGES, langOf, pageName, sectionOf } from './names.mjs';

export const LAUNCH_DEFAULTS = {
  minBatch: 3,          // pages of one folder first seen in one month to call it a launch
  minLangBatch: 5,      // pages of one new language first seen in one month to call it a translation
  maxItems: 6,          // the film has room for six stamps
  minSingleShare: 0.01, // a lone new page at the root counts if it brought at least 1 % of the year's clicks
};

/**
 * A group: pages first seen in one month, in one language (or none), in one folder ("" for pages at the root).
 * @typedef {{month: string, lang: string|null, sec: string, pages: number, clicks: number}} Group  month is YYYY-MM
 */

/** Groups pages ({path, firstSeen, clicks}) the way the launch finder reads them. Hosts are already merged by path. */
export function groupPages(pages) {
  const m = new Map();
  for (const p of pages) {
    if (!p.firstSeen) continue;
    const lang = langOf(p.path), sec = sectionOf(p.path), month = p.firstSeen.slice(0, 7);
    const k = `${month}|${lang}|${sec}`;
    const g = m.get(k) || { month, lang, sec, pages: 0, clicks: 0 };
    g.pages++; g.clicks += p.clicks || 0; m.set(k, g);
  }
  return [...m.values()];
}

/**
 * @param {{groups: Group[], singles: {path: string, firstSeen: string, clicks: number}[]}} input
 *   groups: every page with an impression, grouped; singles: the new pages at the root with the most clicks this year
 * @param {{year: number, historyStart: string|null, yearClicks: number}} ctx
 */
export function detectLaunches({ groups, singles = [] }, { year, historyStart, yearClicks }, o = {}) {
  const opt = { ...LAUNCH_DEFAULTS, ...o };
  const Y = String(year);
  // A page first seen on the first day of the history may be older than the history: the history must start at
  // least a month before the year, or "new this year" means nothing.
  const known = !!historyStart && historyStart <= `${year - 1}-12-01`;
  if (!known) return { known: false, newPages: 0, newClicks: 0, share: 0, launches: [] };
  const fresh = groups.filter((g) => g.month.startsWith(Y));
  const newPages = fresh.reduce((s, g) => s + g.pages, 0);
  const newClicks = fresh.reduce((s, g) => s + g.clicks, 0);
  const monthIx = (g) => Number(g.month.slice(5, 7)) - 1;

  // Languages the site had before the year: a new page in Spanish is no translation if Spanish existed.
  const oldLangs = new Set(groups.filter((g) => g.month < Y && g.lang).map((g) => g.lang));
  // A new language launches once, the month its first page shows. Its later pages are ordinary pages of their folder.
  const langStart = new Map();
  for (const g of fresh) {
    if (!g.lang || g.lang === 'en' || oldLangs.has(g.lang)) continue;
    const m = monthIx(g);
    if (!langStart.has(g.lang) || m < langStart.get(g.lang)) langStart.set(g.lang, m);
  }
  const langMonths = new Map(), folders = new Map();
  for (const g of fresh) {
    const m = monthIx(g);
    if (g.lang && langStart.get(g.lang) === m) {
      const e = langMonths.get(m) || { month: m, langs: new Map() };
      const l = e.langs.get(g.lang) || { pages: 0, clicks: 0 };
      l.pages += g.pages; l.clicks += g.clicks; e.langs.set(g.lang, l);
      langMonths.set(m, e);
      continue;
    }
    if (!g.sec) continue; // pages at the root are read one by one (singles)
    const k = `${m}|${g.sec}`;
    const f = folders.get(k) || { month: m, sec: g.sec, pages: 0, clicks: 0 };
    f.pages += g.pages; f.clicks += g.clicks; folders.set(k, f);
  }
  const cands = [];
  // Languages launched the same month read as one line: "Site in 5 more languages".
  for (const e of langMonths.values()) {
    const ls = [...e.langs.entries()].filter(([, l]) => l.pages >= opt.minLangBatch);
    if (!ls.length) continue;
    const label = ls.length === 1 ? `Site in ${LANGUAGES[ls[0][0]] || ls[0][0]}` : `Site in ${ls.length} more languages`;
    cands.push({ key: `lang:${e.month}`, month: e.month, label, pages: ls.reduce((s, [, l]) => s + l.pages, 0), clicks: ls.reduce((s, [, l]) => s + l.clicks, 0) });
  }
  for (const f of folders.values()) {
    if (f.pages >= opt.minBatch) cands.push({ key: `dir:${f.sec}`, month: f.month, label: `${f.pages.toLocaleString('en-US')} new /${f.sec}/ pages`, pages: f.pages, clicks: f.clicks });
  }
  for (const p of singles) {
    if (!p.firstSeen || !p.firstSeen.startsWith(Y) || sectionOf(p.path) || langOf(p.path)) continue;
    if (yearClicks > 0 && p.clicks >= Math.max(10, opt.minSingleShare * yearClicks)) {
      cands.push({ key: `page:${p.path}`, month: Number(p.firstSeen.slice(5, 7)) - 1, label: `New: ${pageName(p.path).name}`, pages: 1, clicks: p.clicks });
    }
  }
  // One stamp a folder (its best month: a blog publishing every month is one story), one stamp a month (the film has
  // one row a month), the ones that brought the most clicks first, then in date order.
  const best = new Map(), keys = new Set();
  for (const c of cands.sort((a, b) => b.clicks - a.clicks || b.pages - a.pages || a.month - b.month)) {
    if (best.has(c.month) || keys.has(c.key)) continue;
    best.set(c.month, c); keys.add(c.key);
  }
  const launches = [...best.values()].map(({ key, ...c }) => c)
    .sort((a, b) => b.clicks - a.clicks || b.pages - a.pages).slice(0, opt.maxItems).sort((a, b) => a.month - b.month);
  return { known: true, newPages, newClicks, share: yearClicks ? newClicks / yearClicks : 0, launches };
}
