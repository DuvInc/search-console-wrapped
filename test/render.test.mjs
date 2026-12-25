import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SR, mix, synth } from '../lib/render/audio.mjs';
import { findChrome } from '../lib/render/chrome.mjs';
import { declaredIcon, loadAssets } from '../lib/render/render.mjs';
import { defaultYear } from '../bin/wrapped.mjs';

test('the sounds are seeded: same cues, same soundtrack', () => {
  const score = new Float32Array(2 * SR * 2).map((_, i) => Math.sin(i / 20) * 0.3);
  const cues = [{ t: 0.1, kind: 'hit', gain: 1 }, { t: 0.5, kind: 'stamp', gain: 0.8, pan: -0.5 }, { t: 0.9, kind: 'nope' }];
  const a = mix(score, cues, 2), b = mix(score, cues, 2);
  assert.equal(a.length, 2 * SR * 2);
  assert.deepEqual(a, b);
  assert.ok(a.reduce((m, v) => Math.max(m, Math.abs(v)), 0) <= 0.98 + 1e-6);
  assert.ok(Math.abs(a[a.length - 1]) < 1e-3); // faded out
});

test('every sound the film can ask for exists and is finite', () => {
  const { SOUNDS } = synth(1);
  for (const k of ['pop', 'print', 'key', 'space', 'enter', 'thud', 'burst', 'hit', 'tick', 'card', 'stamp', 'whoosh', 'tap']) {
    const x = SOUNDS[k]();
    assert.ok(x.length > 0 && x.every(Number.isFinite), k);
  }
});

test('findChrome: CHROME_PATH wins, a wrong one is an error', () => {
  assert.equal(findChrome({ CHROME_PATH: process.execPath }), process.execPath);
  assert.throws(() => findChrome({ CHROME_PATH: '/no/such/chrome' }), /does not exist/);
  assert.throws(() => findChrome({}, 'plan9'), /not found/);
});

test('loadAssets offline fetches nothing', async () => {
  const a = await loadAssets('example.com', { offline: true, fetchImpl: () => { throw new Error('network'); } });
  assert.deepEqual(a, { icon: null, gsc: null });
});

test('loadAssets keeps only images, and falls back to the favicon service', async () => {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    const png = url.includes('s2/favicons') || url.includes('gstatic');
    return { ok: png, headers: new Map([['content-type', png ? 'image/png' : 'text/html']]), arrayBuffer: async () => new Uint8Array(200).buffer };
  };
  const a = await loadAssets('example.com', { fetchImpl });
  assert.match(a.icon, /^data:image\/png;base64,/);
  assert.match(a.gsc, /^data:image\/png;base64,/);
  assert.equal(seen.length, 4);
});

test('defaultYear: the year, or last year early in January', () => {
  assert.equal(defaultYear(new Date('2026-12-16T10:00:00Z')), 2026);
  assert.equal(defaultYear(new Date('2027-01-05T10:00:00Z')), 2026);
  assert.equal(defaultYear(new Date('2027-01-20T10:00:00Z')), 2027);
});

test('loadAssets refuses an image type it does not know: the header goes into a data URL', async () => {
  const fetchImpl = async () => ({ ok: true, headers: new Map([['content-type', 'image/png" onerror="x']]), arrayBuffer: async () => new Uint8Array(200).buffer });
  assert.deepEqual(await loadAssets('example.com', { fetchImpl }), { icon: null, gsc: null });
});

test('declaredIcon: the SVG the page declares, before a PNG and before Google', async () => {
  const seen = [], file = (type, body) => ({ ok: true, url: '', headers: new Map([['content-type', type]]), text: async () => body, arrayBuffer: async () => new Uint8Array(200).buffer });
  const site = (html) => async (url) => { seen.push(url); return url === 'https://example.com/' ? file('text/html; charset=utf-8', html) : file(url.endsWith('.svg') ? 'image/svg+xml' : 'image/png', ''); };
  const png = '<link rel="icon" sizes="32x32" href="/s.png"><link href="/l.png?a=1&amp;b=2" sizes="192x192" rel="shortcut icon">';
  assert.match(await declaredIcon('example.com', site(`${png}<link rel=icon type="image/svg+xml" href=/i.svg>`)), /^data:image\/svg\+xml/);
  assert.equal(seen.at(-1), 'https://example.com/i.svg');
  assert.match(await declaredIcon('example.com', site(png)), /^data:image\/png/);
  assert.equal(seen.at(-1), 'https://example.com/l.png?a=1&b=2');
  assert.equal(await declaredIcon('example.com', site('<link rel="icon" href="javascript:alert(1)//x.svg"><link rel="icon" sizes="16x16" href="/s.png">')), null);
});
