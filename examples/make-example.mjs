// Writes examples/data.json (and wrapped.json, wrapped.js, releases.json): an invented site (example.com) with an invented year on Google. Every number here is
// made up, seeded, so the example, the tests and the README picture never show anyone's real data.
//   node examples/make-example.mjs
import { writeFileSync } from 'node:fs';
import { groupPages } from '../lib/launches.mjs';
import { buildWrapped } from '../lib/stats.mjs';

export function exampleData(year = 2026) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const day = (d) => new Date(Date.UTC(year, 0, 1) + d * 864e5).toISOString().slice(0, 10);
  // a slow start, a translation in May, a blog in June, a template gallery in September that takes off
  const daily = [];
  for (let d = 0; d < 347; d++) {
    const m = Number(day(d).slice(5, 7)) - 1;
    const base = [4, 5, 6, 8, 11, 15, 17, 19, 34, 71, 104, 96][m];
    const weekday = new Date(`${day(d)}T00:00:00Z`).getUTCDay();
    const c = Math.max(0, Math.round(base * (weekday === 0 || weekday === 6 ? 0.7 : 1.1) * (0.75 + rnd() * 0.5)));
    daily.push([day(d), c, Math.round(c * (38 + rnd() * 10))]);
  }
  daily[day(338) === `${year}-12-05` ? 338 : 338][1] = 188; // the best day: a newsletter mention
  const pages = [];
  const add = (path, firstSeen, clicks) => pages.push({ path, firstSeen, clicks });
  add('/', `${year - 1}-09-14`, 1912);
  add('/pricing', `${year - 1}-09-20`, 240);
  add('/templates/invoice-template-freelance', `${year}-09-03`, 1288);
  add('/es/templates/plantilla-factura', `${year}-10-02`, 734);
  for (let i = 0; i < 64; i++) add(`/templates/t-${i}`, `${year}-09-${String(3 + (i % 20)).padStart(2, '0')}`, Math.round(rnd() * 60));
  for (let i = 0; i < 31; i++) add(`/blog/post-${i}`, `${year}-06-${String(1 + (i % 28)).padStart(2, '0')}`, Math.round(rnd() * 20));
  for (const lang of ['es', 'fr', 'de']) for (let i = 0; i < 12; i++) add(`/${lang}/page-${i}`, `${year}-05-${String(10 + i).padStart(2, '0')}`, Math.round(rnd() * 15));
  add('/changelog', `${year}-02-11`, 3);
  for (let i = 0; i < 40; i++) add(`/docs/old-${i}`, `${year - 1}-10-01`, Math.round(rnd() * 5));
  const top = [...pages].sort((a, b) => b.clicks - a.clicks).slice(0, 20);
  return {
    site: 'example.com', year, source: 'example',
    historyStart: `${year - 1}-08-30`,
    daily,
    pages: top.map((p) => ({ url: `https://example.com${p.path}`, clicks: p.clicks, impressions: p.clicks * 41, firstSeen: p.firstSeen })),
    firstSeen: { groups: groupPages(pages), singles: pages.filter((p) => p.firstSeen >= `${year}-01-01` && p.clicks > 0).sort((a, b) => b.clicks - a.clicks).slice(0, 50) },
    queries: {
      window: 'year',
      rows: [['example', 702], ['free invoice template', 391], ['plantilla factura gratis', 260], ['invoice template freelance', 188], ['example app', 97], ['invoice generator', 54]].map(([q, c]) => [q, c, c * 30]),
      distinct: 4180,
      distinctIsFloor: false,
    },
    firstClick: { date: `${year}-01-01`, query: 'example invoices' },
  };
}

if (process.argv[1] && process.argv[1].endsWith('make-example.mjs')) {
  writeFileSync(new URL('./data.json', import.meta.url), `${JSON.stringify(exampleData(), null, 1)}\n`);
  writeFileSync(new URL('./releases.json', import.meta.url), `${JSON.stringify({
    total: 41,
    items: [
      { date: '2026-03-04', label: 'Recurring invoices' },
      { date: '2026-05-12', label: 'Site in 3 languages' },
      { date: '2026-06-02', label: 'The blog' },
      { date: '2026-09-03', label: '64 free templates' },
      { date: '2026-10-21', label: 'Stripe payouts' },
      { date: '2026-11-18', label: 'Mobile app' },
    ],
  }, null, 1)}\n`);
  const w = buildWrapped(exampleData());
  writeFileSync(new URL('./wrapped.json', import.meta.url), `${JSON.stringify(w, null, 1)}\n`);
  // for film/index.html opened by hand: a browser cannot read a JSON file next to it over file://
  writeFileSync(new URL('./wrapped.js', import.meta.url), `window.WRAPPED = ${JSON.stringify(w)};\n`);
  console.log('ok examples/data.json, releases.json, wrapped.json, wrapped.js');
}
