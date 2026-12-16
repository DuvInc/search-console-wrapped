import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWrapped, validateData, validateReleases } from '../lib/stats.mjs';
import { exampleData } from '../examples/make-example.mjs';

const tiny = (over = {}) => ({
  site: 'https://www.example.com/', year: 2026, daily: [['2026-01-01', 0, 5], ['2026-01-02', 1, 7], ['2026-02-10', 3, 9]],
  pages: [{ url: 'https://example.com/', clicks: 4 }], queries: { rows: [['example', 2, 10], ['never clicked', 0, 50]] }, ...over,
});

test('the example gives the same film every time', () => {
  assert.deepEqual(buildWrapped(exampleData()), buildWrapped(exampleData()));
});

test('the example: totals, best month and day, partial December', () => {
  const w = buildWrapped(exampleData());
  assert.equal(w.site, 'example.com');
  assert.equal(w.totals.clicks, w.months.reduce((s, v) => s + (v || 0), 0));
  assert.equal(w.bestMonth.name, 'November');
  assert.equal(w.bestDay.label, 'Dec 5');
  assert.equal(w.lastLabel, 'Dec: to the 13th');
  assert.deepEqual(w.firstClick, { date: '2026-01-01', label: 'Jan 1', query: 'example invoices' });
  assert.equal(w.searches.topNote, '702 clicks. Your own name.');
  assert.equal(w.ships.mode, 'detected');
  assert.ok(w.ships.sticker.big.endsWith('% of your clicks'));
});

test('the first search shows only when it belongs to the first day with a click', () => {
  const w = buildWrapped(tiny({ firstClick: { date: '2026-01-01', query: 'example' } }));
  assert.deepEqual(w.firstClick, { date: '2026-01-02', label: 'Jan 2', query: null });
});

test('a tiny site: no ratio on a handful of clicks, no search without a click, impressions instead of launches', () => {
  const w = buildWrapped(tiny());
  assert.equal(w.site, 'example.com');
  assert.equal(w.totals.clicks, 4);
  assert.equal(w.bestMonth.ratioLabel, null);
  assert.deepEqual(w.searches.top.map((q) => q.query), ['example']);
  assert.equal(w.ships.mode, 'impressions');
  assert.equal(w.ships.sticker, null);
  assert.deepEqual(w.months.slice(2), Array(10).fill(null));
});

test('releases replace the guess, one a month, six at most', () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ date: `2026-0${i + 1}-15`, label: `Thing ${i}` }));
  items.push({ date: '2026-01-20', label: 'Same month' });
  const w = buildWrapped(exampleData(), { releases: { total: 50, items } });
  assert.equal(w.ships.mode, 'releases');
  assert.deepEqual(w.ships.head, ['You shipped', '50 updates.']);
  assert.equal(w.ships.items.length, 6);
  assert.equal(w.ships.items.filter((i) => i.month === 0).length, 1);
});

test('bad input is refused with a clear message', () => {
  assert.throws(() => buildWrapped({ site: 'x.com', year: 2026, daily: [], pages: [] }), /daily is empty/);
  assert.throws(() => buildWrapped(tiny({ daily: [['2026-01-01', 0, 9]] })), /no click from Google in 2026/);
  assert.deepEqual(validateData(tiny()), []);
  assert.match(validateReleases({ items: [{ date: '2025-03-01', label: 'x' }] }, 2026)[0], /day of 2026/);
  assert.match(validateReleases({ items: [{ date: '2026-03-01', label: 'x'.repeat(33) }] }, 2026)[0], /1 to 32 characters/);
  assert.match(validateReleases({ total: 1, items: [{ date: '2026-03-01', label: 'a' }, { date: '2026-04-01', label: 'b' }] }, 2026)[0], /at least the number of items/);
});

test('a range that starts mid-month does not make that month the base of the ratio', () => {
  const w = buildWrapped(tiny({ daily: [['2026-01-20', 12, 90], ['2026-02-10', 40, 300], ['2026-03-10', 400, 3000], ['2026-03-31', 0, 0]] }));
  assert.equal(w.bestMonth.ratioLabel, '10× February');
});

test('ratio labels: times, decimals, percent', () => {
  const day = (m, c) => [`2026-${String(m).padStart(2, '0')}-10`, c, c * 10];
  const ratio = (a, b) => buildWrapped(tiny({ daily: [['2026-01-01', 0, 0], day(1, a), day(2, b), ['2026-02-28', 0, 0]] })).bestMonth.ratioLabel;
  assert.equal(ratio(10, 310), '31× January');
  assert.equal(ratio(10, 24), '2.4× January');
  assert.equal(ratio(100, 145), '+45% vs January');
  assert.equal(ratio(100, 101), null);
});

test('the same article under two URLs gets one card, the next page takes the third', () => {
  const d = exampleData();
  d.pages = [
    { url: 'https://example.com/', clicks: 900 },
    { url: 'https://www.example.com/article/notebooklm-api/r/vot3qCbvZbN8tw', clicks: 81 },
    { url: 'https://example.com/blog/notebooklm-api', clicks: 42 },
    { url: 'https://example.com/pricing', clicks: 35 },
  ];
  delete d.firstSeen;
  assert.deepEqual(buildWrapped(d).pages.map((p) => p.path), ['/', '/article/notebooklm-api/r/vot3qCbvZbN8tw', '/pricing']);
});
