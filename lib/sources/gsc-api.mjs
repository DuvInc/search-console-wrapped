// Source: the Search Console API, with an OAuth access token (scope webmasters.readonly). This is the only file that
// talks to Google's API.
//
// Contract: readGscApi({ site, year, token, fetchImpl }) -> data.json (see AGENTS.md).
//   fetchImpl(url, init) -> Response   the global fetch by default; injected in tests.
// What the API gives: every day, the searches of the whole year (top 25,000), the pages of every month back to
// 16 months, so the first month each page showed on Google. Searches Google hides for privacy are not in it.

import { groupPages } from '../launches.mjs';
import { pathOf } from '../names.mjs';

const API = 'https://searchconsole.googleapis.com/webmasters/v3';
const MAX = 25000; // rows per request, the API's cap
const host = (s) => String(s || '').replace(/^sc-domain:/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();

export function apiClient({ token, fetchImpl = globalThis.fetch, quotaProject = null }) {
  if (!token) throw new Error('no access token. Set GSC_ACCESS_TOKEN (see the README: gcloud auth application-default print-access-token)');
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(quotaProject ? { 'x-goog-user-project': quotaProject } : {}) };
  const call = async (path, body) => {
    const r = await fetchImpl(`${API}${path}`, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
    const text = await r.text();
    let j = null;
    try { j = JSON.parse(text); } catch { /* below */ }
    if (!r.ok) {
      const msg = j?.error?.message || text.slice(0, 300);
      if (r.status === 401) throw new Error(`Search Console API: the token is expired or wrong (${msg}). Get a new one.`);
      if (r.status === 403) throw new Error(`Search Console API: no access (${msg}). The Google account needs access to the property, and the token the webmasters.readonly scope.`);
      throw new Error(`Search Console API ${r.status}: ${msg}`);
    }
    return j || {};
  };
  return call;
}

/** The property for a domain: the domain property (sc-domain:) first, else the URL prefix one. */
export async function findProperty(call, site) {
  const list = (await call('/sites')).siteEntry || [];
  const want = host(site);
  const mine = list.filter((s) => host(s.siteUrl) === want && s.permissionLevel !== 'siteUnverifiedUser');
  // the whole site: the domain property, else a URL prefix at the root (https first). A prefix like /blog/ is a part
  // of the site, used only when there is nothing else.
  const root = (u) => /^https?:\/\/[^/]+\/?$/.test(u);
  const hit = mine.find((s) => s.siteUrl.startsWith('sc-domain:'))
    || mine.find((s) => root(s.siteUrl) && s.siteUrl.startsWith('https://'))
    || mine.find((s) => root(s.siteUrl))
    || mine[0];
  if (!hit) throw new Error(`no Search Console property for ${site} in this Google account. Properties: ${list.map((s) => s.siteUrl).join(', ') || 'none'}`);
  return hit.siteUrl;
}

const iso = (d) => d.toISOString().slice(0, 10);
const addMonths = (day, k) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + k); return iso(d); };
const monthEnd = (day) => iso(new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)));

export async function readGscApi({ site, year, token, fetchImpl = globalThis.fetch, quotaProject = null, onProgress = () => {}, maxPagesPerMonth = 4 * MAX }) {
  const call = apiClient({ token, fetchImpl, quotaProject });
  const prop = await findProperty(call, site);
  const q = async (body, pages = 1) => {
    const rows = [];
    for (let p = 0; p < pages; p++) {
      const r = await call(`/sites/${encodeURIComponent(prop)}/searchAnalytics/query`, { ...body, rowLimit: MAX, startRow: p * MAX });
      rows.push(...(r.rows || []));
      if (!r.rows || r.rows.length < MAX) break;
    }
    return rows;
  };
  const y0 = `${year}-01-01`, y1 = `${year}-12-31`;

  onProgress('days');
  const daily = (await q({ startDate: y0, endDate: y1, dimensions: ['date'] }))
    .map((r) => [r.keys[0], r.clicks || 0, r.impressions || 0]).sort((a, b) => a[0].localeCompare(b[0]));
  if (!daily.length) throw new Error(`${prop}: no Search Console data in ${year}`);
  const last = daily[daily.length - 1][0];

  // Search Console keeps 16 months: the history starts at the first day it still has
  onProgress('history');
  const back = addMonths(last, -16);
  const before = back < y0 ? await q({ startDate: back, endDate: `${year - 1}-12-31`, dimensions: ['date'] }) : [];
  const historyStart = [...before.map((r) => r.keys[0]), daily[0][0]].sort()[0];

  onProgress('searches');
  const qrows = await q({ startDate: y0, endDate: y1, dimensions: ['query'] });
  const fc = daily.find((r) => r[1] > 0);
  let firstClick = null;
  if (fc) {
    const [top] = await q({ startDate: fc[0], endDate: fc[0], dimensions: ['query'] });
    // the query is "your first click" only if it holds every click of that day; else the day had several searches
    firstClick = { date: fc[0], query: top && top.clicks > 0 && top.clicks === fc[1] ? top.keys[0] : null };
  }

  onProgress('pages');
  const yearPages = await q({ startDate: y0, endDate: y1, dimensions: ['page'] }, 8);
  // the first month each page showed on Google, month by month from the start of the history
  const first = new Map();
  for (let m = `${historyStart.slice(0, 7)}-01`; m <= last; m = addMonths(m, 1)) {
    onProgress(`pages of ${m.slice(0, 7)}`);
    const rows = await q({ startDate: m < historyStart ? historyStart : m, endDate: monthEnd(m) < last ? monthEnd(m) : last, dimensions: ['page'] }, Math.ceil(maxPagesPerMonth / MAX));
    for (const r of rows) { const p = pathOf(r.keys[0]); if (!first.has(p)) first.set(p, m); }
  }
  const clicksOf = new Map();
  for (const r of yearPages) { const p = pathOf(r.keys[0]); clicksOf.set(p, (clicksOf.get(p) || 0) + (r.clicks || 0)); }
  const all = [...first].map(([path, firstSeen]) => ({ path, firstSeen, clicks: clicksOf.get(path) || 0 }));
  const singles = all.filter((p) => p.firstSeen >= y0 && p.clicks > 0).sort((a, b) => b.clicks - a.clicks).slice(0, 50);

  return {
    site: host(prop), year, source: 'gsc-api',
    historyStart,
    daily,
    pages: yearPages.sort((a, b) => b.clicks - a.clicks).slice(0, 20).map((r) => ({ url: r.keys[0], clicks: r.clicks || 0, impressions: r.impressions || 0, firstSeen: first.get(pathOf(r.keys[0])) || null })),
    firstSeen: { groups: groupPages(all), singles },
    queries: {
      window: 'year',
      rows: qrows.slice(0, 10).map((r) => [r.keys[0], r.clicks || 0, r.impressions || 0]),
      distinct: qrows.length || null,
      distinctIsFloor: qrows.length >= MAX,
    },
    firstClick,
  };
}
