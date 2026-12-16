// Source: the export of the Search Console Performance report (Export > Download CSV, or ZIP). No account, no key:
// the file a person already has. This is the only file that reads it.
//
// Contract: readExport({ path, site, year }) -> data.json (see AGENTS.md).
// What the export gives: every day of the range picked in the report, the top 1,000 searches and pages of that range.
// What it does not: when a page first showed on Google, so the film shows impressions or your releases instead.
// Pick a range that holds the whole year ("Last 12 months" in December, or a custom range from January 1).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

/** A small CSV reader: quotes, doubled quotes, a BOM, and comma, semicolon or tab as separator. */
export function parseCsv(text) {
  const s = text.replace(/^﻿/, '');
  const head = s.slice(0, s.indexOf('\n') > 0 ? s.indexOf('\n') : s.length);
  const sep = [',', ';', '\t'].map((c) => [c, head.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

const int = (v) => { const d = String(v ?? '').replace(/[^\d]/g, ''); return d ? Number(d) : 0; };
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isUrl = (v) => /^https?:\/\//i.test(v);
// file names in the languages Search Console exports in: queries first, then what is surely not queries
const QUERY_FILE = /quer|requ|consult|anfrag|zoekop|ricerc|zapyt|sorgu|検索|查询|查詢|검색/i;
const NOT_QUERY_FILE = /countr|pays|país|paes|land|devic|apparei|dispositi|gerät|gerat|appear|apparence|aspect|darstell|filter|filtr/i;

function filesOf(path) {
  if (!existsSync(path)) throw new Error(`${path} does not exist`);
  if (statSync(path).isDirectory()) return { dir: path, cleanup: () => {} };
  if (!/\.zip$/i.test(path)) throw new Error(`${path}: give the ZIP of the export, or the folder it unpacks to`);
  const dir = mkdtempSync(join(tmpdir(), 'scw-export-'));
  try { execFileSync('unzip', ['-q', '-o', path, '-d', dir], { stdio: 'ignore' }); } catch {
    try { execFileSync('tar', ['-xf', path, '-C', dir], { stdio: 'ignore' }); } catch { throw new Error(`cannot open ${path}: unzip it, then give the folder`); }
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/** Reads the CSV files of an export into tables: { daily, pages, queries } (each a list of rows, header dropped). */
export function readExportTables(dir) {
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.csv$/i.test(f)) files.push(p); } };
  walk(dir);
  if (!files.length) throw new Error(`no CSV file in ${dir}: export the Performance report of Search Console as CSV`);
  const out = { daily: null, pages: null, queries: null };
  const other = [];
  for (const f of files) {
    const rows = parseCsv(readFileSync(f, 'utf8')).slice(1).filter((r) => r[0]);
    if (!rows.length) continue;
    const keys = rows.map((r) => r[0].trim());
    if (keys.every(isDate)) out.daily = rows;
    else if (keys.every(isUrl)) out.pages = rows;
    else if (QUERY_FILE.test(basename(f))) out.queries = rows;
    else if (!NOT_QUERY_FILE.test(basename(f))) other.push(rows);
  }
  if (!out.queries && other.length) out.queries = other.sort((a, b) => b.length - a.length)[0];
  return out;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function readExport({ path, site = null, year = null }) {
  const { dir, cleanup } = filesOf(path);
  try {
    const t = readExportTables(dir);
    if (!t.daily) throw new Error('no daily table in the export (Dates.csv or Chart.csv): export from the Performance report, with the Clicks chart on');
    const all = t.daily.map((r) => [r[0].trim(), int(r[1]), int(r[2])]).sort((a, b) => a[0].localeCompare(b[0]));
    const Y = year || Number(all[all.length - 1][0].slice(0, 4));
    const from = all[0][0], to = all[all.length - 1][0];
    const daily = all.filter((r) => r[0].startsWith(String(Y)));
    const pages = (t.pages || []).map((r) => ({ url: r[0].trim(), clicks: int(r[1]), impressions: int(r[2]) }));
    const host = site || (pages[0] ? new URL(pages[0].url).hostname.replace(/^www\./, '') : null);
    if (!host) throw new Error('cannot tell the site from the export: pass --site');
    // the searches cover the whole range of the export, which may start before the year
    const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
    const window = from === `${Y}-01-01` && to.startsWith(String(Y)) ? 'year'
      : days >= 360 && days <= 370 ? 'last 12 months'
      : days >= 480 && days <= 495 ? 'last 16 months'
      : `since ${MON[Number(from.slice(5, 7)) - 1]} ${Number(from.slice(8, 10))}, ${from.slice(0, 4)}`;
    const qrows = (t.queries || []).map((r) => [r[0].trim(), int(r[1]), int(r[2])]);
    return {
      site: host, year: Y, source: 'gsc-export',
      historyStart: null, // an export does not say when pages first showed
      daily,
      pages,
      queries: { window, rows: qrows.slice(0, 10), distinct: qrows.length || null, distinctIsFloor: qrows.length >= 1000 },
      // the pages too cover the whole export, not the year: the film says so under their headline
      pagesWindow: window,
      firstClick: null,
      notes: from > `${Y}-01-01` ? [`the export starts on ${from}: the film counts from there. Export a range from ${Y}-01-01 for the whole year.`] : [],
    };
  } finally { cleanup(); }
}
