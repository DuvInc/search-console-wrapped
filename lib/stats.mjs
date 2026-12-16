// data.json (what a source read) -> wrapped.json (every word and number the film shows). Pure and deterministic:
// the same data always gives the same film. No network, no clock: "today" is the last day of data.

import { detectLaunches, groupPages } from './launches.mjs';
import { isBrandQuery, pageName, pathOf } from './names.mjs';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));
export const n = (v) => Math.round(v).toLocaleString('en-US');
const dayLabel = (d) => `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** Checks a data.json before anything is drawn. Returns a list of problems (empty when fine). */
export function validateData(d) {
  const errs = [];
  if (!d || typeof d !== 'object') return ['data is not an object'];
  if (!d.site) errs.push('site is missing');
  if (!Number.isInteger(d.year)) errs.push('year is missing');
  if (!Array.isArray(d.daily) || !d.daily.length) errs.push('daily is empty: no clicks or impressions for the year');
  else if (d.daily.some((r) => !/^\d{4}-\d{2}-\d{2}$/.test(r[0]) || !Number.isFinite(r[1]))) errs.push('daily rows must be [YYYY-MM-DD, clicks, impressions]');
  if (!Array.isArray(d.pages)) errs.push('pages is missing (an empty list is fine)');
  if (d.queries && !Array.isArray(d.queries.rows)) errs.push('queries.rows must be a list');
  return errs;
}

/** Releases written by a person or an agent: at most six, each with a date in the year and a short label. */
export function validateReleases(r, year) {
  const errs = [];
  if (!r) return errs;
  if (!Array.isArray(r.items)) return ['releases.items must be a list'];
  r.items.forEach((it, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date || '') || !it.date.startsWith(String(year))) errs.push(`releases.items[${i}].date must be a day of ${year}`);
    if (!it.label || it.label.length > 32) errs.push(`releases.items[${i}].label must be 1 to 32 characters (it is a stamp)`);
  });
  if (r.total != null && (!Number.isInteger(r.total) || r.total < r.items.length)) errs.push('releases.total must be an integer, at least the number of items');
  return errs;
}

/**
 * @param {object} d   data.json
 * @param {{releases?: {total?: number, items: {date: string, label: string}[]}}} [o]
 */
export function buildWrapped(d, o = {}) {
  const errs = validateData(d);
  if (errs.length) throw new Error(`data.json: ${errs.join('; ')}`);
  const Y = d.year;
  const daily = d.daily.filter((r) => r[0].startsWith(String(Y))).sort((a, b) => a[0].localeCompare(b[0]));
  const from = daily[0][0], to = daily[daily.length - 1][0];
  const clicks = daily.reduce((s, r) => s + r[1], 0), impressions = daily.reduce((s, r) => s + (r[2] || 0), 0);
  if (!clicks) throw new Error(`no click from Google in ${Y} (${from} to ${to}): a Wrapped needs at least one`);

  // months, and whether the last one is complete
  const months = Array(12).fill(0), monthsImpr = Array(12).fill(0);
  for (const [day, c, i] of daily) { const m = Number(day.slice(5, 7)) - 1; months[m] += c; monthsImpr[m] += i || 0; }
  const lastM = Number(to.slice(5, 7)) - 1, lastD = Number(to.slice(8, 10));
  const partialLast = lastD < daysIn(Y, lastM);
  for (let m = lastM + 1; m < 12; m++) { months[m] = null; monthsImpr[m] = null; }

  // the first click
  const fc = daily.find((r) => r[1] > 0);
  const firstClick = fc ? { date: fc[0], label: dayLabel(fc[0]), query: d.firstClick && d.firstClick.date === fc[0] ? d.firstClick.query || null : null } : null;

  // the best month: a complete month, unless the partial one already beats them all
  const full = months.map((v, m) => (v != null && (m < lastM || !partialLast) ? v : -1));
  let bm = full.indexOf(Math.max(...full));
  if (partialLast && months[lastM] > Math.max(...full)) bm = lastM;
  // the base of the ratio is the first complete month with clicks: a data range that starts on the 20th makes its
  // first month small for no reason, and "31× January" would then compare with eleven days
  const fromM = Number(from.slice(5, 7)) - 1, fromWhole = from.endsWith('-01');
  const base = months.findIndex((v, m) => v > 0 && (m !== fromM || fromWhole) && !(partialLast && m === lastM));
  let ratioLabel = null;
  // a ratio on a handful of clicks (1 to 3) says nothing: the first month needs at least 10
  if (bm >= 0 && base >= 0 && base !== bm && months[base] >= 10) {
    const r = months[bm] / months[base];
    if (r >= 10) ratioLabel = `${Math.round(r)}× ${MONTHS[base]}`;
    else if (r >= 2) ratioLabel = `${(Math.round(r * 10) / 10).toString()}× ${MONTHS[base]}`;
    else if (r > 1.05) ratioLabel = `+${Math.round((r - 1) * 100)}% vs ${MONTHS[base]}`;
  }

  // the best day
  let bd = daily[0];
  for (const r of daily) if (r[1] > bd[1]) bd = r;

  // searches
  const q = d.queries || { rows: [] };
  // only searches that brought a click: a search seen but never clicked is not one that "found you"
  const qrows = [...(q.rows || [])].filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
  const topQ = qrows.slice(0, 5).map(([query, c]) => ({ query, clicks: c }));
  const distinct = q.distinct ?? (qrows.length || null);

  // pages: hosts merged by path (a www move is one page), then the top three
  const byPath = new Map();
  for (const p of d.pages || []) {
    const path = pathOf(p.url);
    const e = byPath.get(path) || { path, clicks: 0, impressions: 0, firstSeen: null };
    e.clicks += p.clicks || 0; e.impressions += p.impressions || 0;
    if (p.firstSeen && (!e.firstSeen || p.firstSeen < e.firstSeen)) e.firstSeen = p.firstSeen;
    byPath.set(path, e);
  }
  const pages = [...byPath.values()];
  // one card per name: the same article under two URLs (/blog/x and /article/x/r/id) would show twice
  const named = new Set();
  const topPages = pages.filter((p) => p.clicks > 0).sort((a, b) => b.clicks - a.clicks)
    .map((p) => ({ ...p, name: pageName(p.path).name, display: p.path }))
    .filter((p) => { const k = p.name.toLowerCase(); if (named.has(k)) return false; named.add(k); return true; })
    .slice(0, 3);

  // what shipped: releases written by someone, else launches guessed from first impressions, else impressions
  // A source may hand over its own grouping of every page (Crawl82 groups in SQL); else group the pages it listed.
  const fsIn = d.firstSeen || { groups: groupPages(pages), singles: pages.filter((p) => p.firstSeen) };
  const det = detectLaunches(fsIn, { year: Y, historyStart: d.historyStart || null, yearClicks: clicks });
  let ships;
  const rel = o.releases || d.releases;
  if (rel && rel.items && rel.items.length) {
    const rerrs = validateReleases(rel, Y);
    if (rerrs.length) throw new Error(`releases: ${rerrs.join('; ')}`);
    const items = [...rel.items].sort((a, b) => a.date.localeCompare(b.date));
    const seen = new Set();
    const one = items.filter((it) => { const m = Number(it.date.slice(5, 7)) - 1; if (seen.has(m)) return false; seen.add(m); return true; }).slice(0, 6);
    const total = rel.total || rel.items.length;
    ships = { mode: 'releases', head: ['You shipped', `${n(total)} updates.`], count: total, items: one.map((it) => ({ month: Number(it.date.slice(5, 7)) - 1, label: it.label })) };
  } else if (det.known && det.launches.length) {
    ships = { mode: 'detected', head: ['You launched', `${n(det.newPages)} new pages.`], count: det.newPages, items: det.launches.map((l) => ({ month: l.month, label: l.label })) };
  } else {
    ships = { mode: 'impressions', head: ['Google showed you', `${n(impressions)} times.`], count: impressions, items: [] };
  }
  // the sticker: the share of the year's clicks that came from pages that did not exist on Google before the year
  ships.sticker = det.known && det.share >= 0.1
    ? { big: `${Math.round(det.share * 100)}% of your clicks`, small: `came from pages new in ${Y}` }
    : null;
  ships.bars = ships.mode === 'impressions' ? monthsImpr : months;

  const brand = topQ[0] ? isBrandQuery(topQ[0].query, d.site) : false;
  const qWindow = q.window || 'year';
  return {
    site: d.site.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, ''),
    year: Y, from, to,
    range: `${dayLabel(from)} to ${dayLabel(to)}`,
    source: d.source || null,
    totals: { clicks, impressions, clicksLabel: n(clicks), impressionsLabel: n(impressions) },
    months, partialLast, lastLabel: partialLast ? `${MON[lastM]}: to the ${ordinal(lastD)}` : null,
    daily: Object.fromEntries(daily.map((r) => [r[0], r[1]])),
    firstClick,
    bestMonth: { index: bm, name: MONTHS[bm], clicks: months[bm], label: n(months[bm]), ratioLabel },
    bestDay: { date: bd[0], label: dayLabel(bd[0]), clicks: bd[1] },
    searches: {
      window: qWindow,
      distinct, distinctLabel: distinct ? `${n(distinct)}${q.distinctIsFloor ? '+' : ''}` : null,
      top: topQ,
      topNote: topQ[0] ? `${plural(topQ[0].clicks, 'click')}.${brand ? ' Your own name.' : ''}` : null,
      windowNote: qWindow === 'year' ? null : `Searches: ${qWindow}`,
    },
    pages: topPages,
    // a source whose page ranking covers another period than the year (an export of the last 12 months)
    pagesNote: d.pagesWindow && d.pagesWindow !== 'year' ? `Pages: ${d.pagesWindow}` : null,
    ships,
  };
}

function plural(v, w) { return `${n(v)} ${w}${Math.round(v) === 1 ? '' : 's'}`; }

function ordinal(k) { const s = ['th', 'st', 'nd', 'rd'], v = k % 100; return k + (s[(v - 20) % 10] || s[v] || s[0]); }
