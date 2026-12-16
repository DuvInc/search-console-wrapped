import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLaunches, groupPages } from '../lib/launches.mjs';

const g = (month, lang, sec, pages, clicks = 0) => ({ month, lang, sec, pages, clicks });
const ctx = { year: 2026, historyStart: '2025-08-01', yearClicks: 1000 };

test('a short history knows nothing about what is new', () => {
  const r = detectLaunches({ groups: [g('2026-03', null, 'blog', 10)] }, { ...ctx, historyStart: '2026-01-01' });
  assert.equal(r.known, false);
  assert.deepEqual(r.launches, []);
});

test('a batch of pages in one folder is a launch; fewer than three is not', () => {
  const r = detectLaunches({ groups: [g('2026-06', null, 'blog', 31, 40), g('2026-07', null, 'docs', 2, 90)] }, ctx);
  assert.deepEqual(r.launches.map((l) => l.label), ['31 new /blog/ pages']);
  assert.equal(r.newPages, 33);
});

test('a new language launches once, in its first month; an old language never does', () => {
  const groups = [
    g('2025-10', 'de', '', 5), // German existed before the year
    g('2026-05', 'es', '', 8, 20), g('2026-05', 'fr', 'blog', 6, 10), g('2026-05', 'de', '', 9, 5),
    g('2026-08', 'es', 'guides', 7, 30), // later Spanish pages: a folder launch, not a translation
  ];
  const labels = detectLaunches({ groups }, ctx).launches.map((l) => l.label);
  assert.deepEqual(labels, ['Site in 2 more languages', '7 new /guides/ pages']);
});

test('one stamp a folder and one a month, at most six, in date order', () => {
  const groups = [];
  for (let m = 1; m <= 12; m++) groups.push(g(`2026-${String(m).padStart(2, '0')}`, null, 'blog', 5, m * 10));
  for (let m = 1; m <= 9; m++) groups.push(g(`2026-0${m}`, null, `s${m}`, 4, m));
  const r = detectLaunches({ groups }, ctx);
  assert.ok(r.launches.length <= 6);
  assert.equal(r.launches.filter((l) => l.label.includes('/blog/')).length, 1);
  assert.equal(new Set(r.launches.map((l) => l.month)).size, r.launches.length);
  assert.deepEqual(r.launches.map((l) => l.month), [...r.launches.map((l) => l.month)].sort((a, b) => a - b));
});

test('a lone new page at the root counts when it brings clicks', () => {
  const singles = [{ path: '/calculator', firstSeen: '2026-04-02', clicks: 120 }, { path: '/tiny', firstSeen: '2026-04-03', clicks: 3 }];
  const labels = detectLaunches({ groups: [g('2026-04', null, '', 2, 123)], singles }, ctx).launches.map((l) => l.label);
  assert.deepEqual(labels, ['New: Calculator']);
});

test('groupPages groups by month, language and folder', () => {
  const groups = groupPages([
    { path: '/blog/a', firstSeen: '2026-06-01', clicks: 1 }, { path: '/blog/b', firstSeen: '2026-06-20', clicks: 2 },
    { path: '/es/blog/a', firstSeen: '2026-06-03', clicks: 4 }, { path: '/x', firstSeen: null, clicks: 9 },
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.find((x) => x.lang === null), { month: '2026-06', lang: null, sec: 'blog', pages: 2, clicks: 3 });
});
