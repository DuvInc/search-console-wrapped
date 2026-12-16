#!/usr/bin/env node
// search-console-wrapped: a 45 s "Wrapped" film of a site's year on Google, from its Search Console data.
//
//   wrapped all    --site example.com [--source crawl82|gsc-api|export] [--export file.zip] [--releases r.json] [--out dir]
//   wrapped fetch  --site example.com [--source ...] [--export file.zip] [--year 2026] [--out data.json]
//   wrapped stats  data.json [--releases releases.json] [--out wrapped.json]
//   wrapped check  wrapped.json [--sheet sheet.jpg] [--icon icon.png] [--offline]
//   wrapped render wrapped.json [--out film.mp4] [--workers 4] [--icon icon.png] [--offline] [--force]
//
// Everything runs on your machine. The only network calls are the source (Crawl82 or Google) and two pictures (the
// site's icon and the Search Console logo, skipped with --offline).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildWrapped, validateReleases } from '../lib/stats.mjs';

// the help is the comment at the top of this file
const top = readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1);
const HELP = top.slice(0, top.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n');

function parseArgs(argv) {
  const pos = [], o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (['offline', 'dry-run', 'help', 'json', 'force'].includes(k)) o[k] = true;
      else { if (argv[i + 1] == null) throw new Error(`--${k} needs a value`); o[k] = argv[++i]; }
    } else pos.push(a);
  }
  return { pos, o };
}

const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { throw new Error(`cannot read ${p}: ${e.message}`); } };
const write = (p, obj) => { mkdirSync(resolve(p, '..'), { recursive: true }); writeFileSync(p, `${JSON.stringify(obj, null, 1)}\n`); return resolve(p); };
const log = (...a) => console.error(...a);
const progress = (s) => process.stderr.write(`  ${s}\x1b[K\r`);

/** The year a Wrapped is about: this year, or last year in the first two weeks of January. */
export function defaultYear(now = new Date()) {
  return now.getUTCMonth() === 0 && now.getUTCDate() <= 14 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

async function fetchData(o) {
  const year = o.year ? Number(o.year) : defaultYear();
  const source = o.source || (o.export ? 'export' : 'crawl82');
  if (source === 'crawl82') {
    if (!o.site) throw new Error('--site is required (the domain, as in Crawl82: example.com)');
    const { readCrawl82, cliRunner } = await import('../lib/sources/crawl82.mjs');
    return readCrawl82({ site: o.site, year, run: cliRunner(process.env.CRAWL82_BIN || 'crawl82'), onProgress: progress });
  }
  if (source === 'gsc-api') {
    if (!o.site) throw new Error('--site is required (the domain of the Search Console property: example.com)');
    const { readGscApi } = await import('../lib/sources/gsc-api.mjs');
    return readGscApi({ site: o.site, year, token: process.env.GSC_ACCESS_TOKEN, quotaProject: process.env.GSC_QUOTA_PROJECT || null, onProgress: progress });
  }
  if (source === 'export') {
    if (!o.export) throw new Error('--export is required: the ZIP (or folder) of Search Console > Performance > Export');
    const { readExport } = await import('../lib/sources/gsc-export.mjs');
    return readExport({ path: o.export, site: o.site || null, year: o.year ? year : null });
  }
  throw new Error(`unknown --source ${source}: crawl82, gsc-api or export`);
}

function stats(data, o) {
  let releases = null;
  if (o.releases) {
    releases = readJson(o.releases);
    const errs = validateReleases(releases, data.year);
    if (errs.length) throw new Error(`${o.releases}: ${errs.join('; ')}`);
  }
  return buildWrapped(data, { releases });
}

async function assets(w, o) {
  const { loadAssets } = await import('../lib/render/render.mjs');
  return loadAssets(w.site, { icon: o.icon || null, offline: !!o.offline });
}

function summary(w) {
  const s = w.ships;
  return [
    `${w.site}, ${w.range} ${w.year}: ${w.totals.clicksLabel} clicks, ${w.totals.impressionsLabel} impressions`,
    `best month ${w.bestMonth.name} (${w.bestMonth.label}${w.bestMonth.ratioLabel ? `, ${w.bestMonth.ratioLabel}` : ''}), best day ${w.bestDay.label} (${w.bestDay.clicks.toLocaleString('en-US')})`,
    `top search ${w.searches.top[0] ? `"${w.searches.top[0].query}" (${w.searches.top[0].clicks})` : 'none'}${w.searches.windowNote ? `, ${w.searches.windowNote.toLowerCase()}` : ''}`,
    `top pages ${w.pages.map((p) => `${p.path} (${p.clicks})`).join(', ') || 'none'}`,
    `shipped (${s.mode}): ${s.head.join(' ')} ${s.items.map((i) => `[${i.label}]`).join(' ')}${s.sticker ? ` / ${s.sticker.big} ${s.sticker.small}` : ''}`,
  ].join('\n  ');
}

async function main() {
  // a .env in the working directory, if there is one; a real environment variable always wins
  try { process.loadEnvFile(); } catch { /* no .env */ }
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, o } = parseArgs(rest);
  if (!cmd || o.help || ['help', '--help', '-h'].includes(cmd)) { console.log(HELP); return; }

  if (cmd === 'fetch') {
    const d = await fetchData(o);
    const out = write(o.out || 'data.json', d);
    for (const n of d.notes || []) log(`note: ${n}`);
    log(`ok ${out}: ${d.daily.length} days of ${d.site}, source ${d.source}`);
    return;
  }
  if (cmd === 'stats') {
    if (!pos[0]) throw new Error('give the data.json: wrapped stats data.json');
    const w = stats(readJson(pos[0]), o);
    const out = write(o.out || 'wrapped.json', w);
    log(`ok ${out}\n  ${summary(w)}`);
    return;
  }
  if (cmd === 'check') {
    if (!pos[0]) throw new Error('give the wrapped.json: wrapped check wrapped.json');
    const w = readJson(pos[0]);
    const { contactSheet } = await import('../lib/render/render.mjs');
    const r = await contactSheet(w, await assets(w, o), o.sheet || 'sheet.jpg');
    for (const p of r.problems) log(`layout: at ${p.t} s, ${p.what} by ${p.by} px`);
    log(`${r.problems.length ? 'check found layout problems' : 'ok'}: ${r.sheet}`);
    process.exitCode = r.problems.length ? 1 : 0;
    return;
  }
  if (cmd === 'render') {
    if (!pos[0]) throw new Error('give the wrapped.json: wrapped render wrapped.json');
    const w = readJson(pos[0]);
    const out = o.out || `gsc-${w.year}-wrapped-${w.site}.mp4`;
    if (o['dry-run']) { log(`would render ${out} (45 s, 1080x1920, 30 fps)`); return; }
    const { render } = await import('../lib/render/render.mjs');
    const r = await render(w, await assets(w, o), out, { ...(o.workers ? { workers: Number(o.workers) } : {}), force: !!o.force, onProgress: progress });
    for (const p of r.problems) log(`layout (forced): at ${p.t} s, ${p.what} by ${p.by} px`);
    log(`ok ${r.out}: ${r.frames} frames, ${r.cues} sounds, ${r.seconds} s`);
    return;
  }
  if (cmd === 'all') {
    const dir = resolve(o.out || `wrapped-${(o.site || 'site').replace(/[^\w.-]/g, '_')}`);
    if (o['dry-run']) { log(`would write ${join(dir, 'data.json')}, wrapped.json, sheet.jpg and the MP4 in ${dir}`); return; }
    mkdirSync(dir, { recursive: true });
    log('1/4 reading Search Console data');
    const d = await fetchData(o);
    write(join(dir, 'data.json'), d);
    for (const n of d.notes || []) log(`note: ${n}`);
    log('2/4 stats');
    const w = stats(d, o);
    write(join(dir, 'wrapped.json'), w);
    log(`  ${summary(w)}`);
    const A = await assets(w, o);
    log('3/4 layout check');
    const { contactSheet, render } = await import('../lib/render/render.mjs');
    const c = await contactSheet(w, A, join(dir, 'sheet.jpg'));
    for (const p of c.problems) log(`layout: at ${p.t} s, ${p.what} by ${p.by} px`);
    if (c.problems.length && !o.force) throw new Error(`the layout check failed: look at ${c.sheet}. Fix the words in wrapped.json, or pass --force to render anyway`);
    log('4/4 render');
    const r = await render(w, A, join(dir, `gsc-${w.year}-wrapped-${w.site}.mp4`), { ...(o.workers ? { workers: Number(o.workers) } : {}), force: !!o.force, onProgress: progress });
    log(`ok ${r.out} (${r.seconds} s)\n   ${c.sheet}`);
    return;
  }
  throw new Error(`unknown command ${cmd}\n${HELP}`);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('wrapped.mjs')) {
  main().catch((e) => { console.error(`error: ${e.message}`); process.exit(1); });
}
