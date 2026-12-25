// wrapped.json -> MP4. Chrome draws each frame of film/index.html, ffmpeg encodes them with the soundtrack.

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openPage } from './chrome.mjs';
import { SR, mix } from './audio.mjs';

const FILM = resolve(dirname(fileURLToPath(import.meta.url)), '../../film');
export const FPS = 30;
export const TOTAL = 45;
/** One still a scene, near its end, when everything in it is on screen. */
export const STILLS = [5.6, 9.6, 15.6, 19.6, 23.6, 27.6, 31.6, 39.6, 44.4];

const GSC_LOGO = 'https://www.gstatic.com/images/branding/product/2x/search_console_512dp.png';

function ffmpeg(args, { input } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
    const out = [], err = [];
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => err.push(d));
    p.on('error', (e) => reject(e.code === 'ENOENT' ? new Error('ffmpeg not found. Install it: brew install ffmpeg, or apt install ffmpeg') : e));
    p.on('exit', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg failed: ${Buffer.concat(err).toString().slice(-600)}`))));
    if (input) { p.stdin.end(input); }
  });
}

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/svg+xml']);

async function fetchDataUrl(url, fetchImpl, ms = 8000) {
  try {
    const r = await fetchImpl(url, { signal: AbortSignal.timeout(ms), redirect: 'follow' });
    // the header is the server's word: only an exact, known image type goes into the data URL
    const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!r.ok || !IMAGE_TYPES.has(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 100) return null;
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch { return null; }
}

const fileDataUrl = (path) => {
  const ext = path.split('.').pop().toLowerCase();
  const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon', gif: 'image/gif' }[ext];
  if (!type) throw new Error(`--icon: ${path} is not an image (png, jpg, svg, webp, ico)`);
  return `data:${type};base64,${readFileSync(path).toString('base64')}`;
};

/** The icon a site declares in its home page: an SVG first (sharp, transparent), else the largest picture of 96 px or more. */
export async function declaredIcon(site, fetchImpl = globalThis.fetch) {
  try {
    const r = await fetchImpl(`https://${site}/`, { signal: AbortSignal.timeout(8000), redirect: 'follow' });
    if (!r.ok || !/text\/html/i.test(r.headers.get('content-type') || '')) return null;
    const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')) || []).slice(2).find((v) => v !== undefined) || '';
    const found = ((await r.text()).match(/<link\b[^>]*>/gi) || []).flatMap((tag) => {
      const rel = attr(tag, 'rel').toLowerCase().split(/\s+/), href = attr(tag, 'href').replace(/&amp;/g, '&');
      if (!href || !(rel.includes('icon') || rel.includes('apple-touch-icon'))) return [];
      const url = new URL(href, r.url || `https://${site}/`);
      if (!/^https?:$/.test(url.protocol)) return [];
      const svg = /svg/i.test(attr(tag, 'type')) || url.pathname.toLowerCase().endsWith('.svg');
      const size = svg ? Infinity : parseInt(attr(tag, 'sizes'), 10) || (rel.includes('apple-touch-icon') ? 180 : 0);
      return size >= 96 ? [{ url: url.href, size }] : [];
    }).sort((a, b) => (a.size === b.size ? 0 : b.size - a.size));
    for (const { url } of found.slice(0, 3)) { const icon = await fetchDataUrl(url, fetchImpl); if (icon) return icon; }
  } catch { /* no home page, no declared icon */ }
  return null;
}

/**
 * The two pictures the film shows: the site's icon and the Search Console logo. Fetched at render time, never
 * stored in this repository (the logo is Google's). Offline, or not found: a letter tile, and the words alone.
 */
export async function loadAssets(site, { icon = null, offline = false, fetchImpl = globalThis.fetch } = {}) {
  const A = { icon: null, gsc: null };
  if (icon) A.icon = fileDataUrl(icon);
  if (offline) return A;
  A.gsc = await fetchDataUrl(GSC_LOGO, fetchImpl);
  // Google's service comes last: it flattens a transparent icon on a white square
  if (!A.icon) A.icon = (await declaredIcon(site, fetchImpl))
    || (await fetchDataUrl(`https://${site}/apple-touch-icon.png`, fetchImpl))
    || (await fetchDataUrl(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=128`, fetchImpl));
  return A;
}

async function loadFilm(page, wrapped, assets) {
  const inject = `window.WRAPPED = ${JSON.stringify(wrapped)}; window.ASSETS = ${JSON.stringify(assets)}; window.__driven = true;`;
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  await page.send('Page.navigate', { url: pathToFileURL(join(FILM, 'index.html')).href });
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    // during the navigation the old context can vanish under an evaluate: that is a retry, not an error
    const st = await page.evaluate('({ ready: !!window.__ready, error: window.__error || null })', 5000).catch(() => ({}));
    if (st.error) throw new Error(`the film did not build: ${st.error}`);
    if (st.ready) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('the film did not build in 20 s');
}

const seek = (page, t) => page.evaluate(`(() => { window.__timelines.main.seek(${t}, false); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))); })()`);
const shot = async (page, quality = 92) => Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality, optimizeForSpeed: true })).data, 'base64');

/**
 * What a person would see go wrong: text running off the screen or out of its card, at one still a scene.
 * Returns [{ t, what, by }] (by: how many pixels it runs over).
 */
export async function checkLayout(page, times = STILLS) {
  const out = [];
  for (const t of times) {
    await seek(page, t);
    const found = await page.evaluate(`(() => {
      const res = [], tol = 4;
      const visible = (e) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
      const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
      const name = (e) => (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : e.tagName.toLowerCase()) + ' "' + e.textContent.trim().slice(0, 40).replace(/\\s+/g, ' ') + '"';
      const leaves = [...document.querySelectorAll('#film .shot *')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && visible(e));
      const boxes = new Map();
      for (const e of leaves) {
        const cs = getComputedStyle(e);
        const r = cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible' ? e.getBoundingClientRect() : ink(e);
        if (!r.width) continue;
        const over = Math.max(-r.left, r.right - 1080, -r.top, r.bottom - 1920);
        if (over > tol) res.push({ what: name(e) + ' runs off the screen', by: Math.round(over) });
        const box = e.closest('.tc, .sum, .search, .row, .stamp, .tag');
        if (box && box !== e) {
          const b = box.getBoundingClientRect();
          // a rotated box: compare in its own frame is overkill here; its bounding box with a little slack is enough
          const o = Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
          if (o > tol + 6) res.push({ what: name(e) + ' runs out of ' + name(box).split(' ')[0], by: Math.round(o) });
          // two texts of the same card or row must not cover each other (a long path over the clicks label)
          // measured in the box's own frame (offsets ignore rotations and scales), with the line boxes the CSS sets:
          // a rotated card behind or a tall font's ascent is not an overlap
          let own = null;
          for (let n = e, x = 0, y = 0; n; n = n.offsetParent) {
            if (n === box) { own = { left: x, top: y, right: x + e.offsetWidth, bottom: y + e.offsetHeight }; break; }
            x += n.offsetLeft; y += n.offsetTop;
          }
          if (!own) continue;
          for (const [f, q] of boxes.get(box) || []) {
            if (f.contains(e) || e.contains(f)) continue;
            const w = Math.min(own.right, q.right) - Math.max(own.left, q.left), h = Math.min(own.bottom, q.bottom) - Math.max(own.top, q.top);
            if (w > tol && h > tol) res.push({ what: name(e) + ' covers ' + name(f), by: Math.round(Math.min(w, h)) });
          }
          if (!boxes.has(box)) boxes.set(box, []);
          boxes.get(box).push([e, own]);
        }
      }
      return res;
    })()`);
    for (const f of found) out.push({ t, ...f });
  }
  return out;
}

/** Stills of the film, side by side, for a person (or an agent) to look at before sharing. */
export async function contactSheet(wrapped, assets, outPath, { times = STILLS } = {}) {
  const page = await openPage();
  const dir = mkdtempSync(join(tmpdir(), 'scw-sheet-'));
  try {
    await loadFilm(page, wrapped, assets);
    const problems = await checkLayout(page, times);
    for (const [i, t] of times.entries()) { await seek(page, t); writeFileSync(join(dir, `s${i}.jpg`), await shot(page, 85)); }
    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    await ffmpeg(['-framerate', '1', '-i', join(dir, 's%d.jpg'), '-vf', `scale=360:640,tile=${Math.min(times.length, 5)}x${Math.ceil(times.length / 5)}:padding=12:color=0x121211`, '-frames:v', '1', '-q:v', '3', resolve(outPath)]);
    return { problems, sheet: resolve(outPath) };
  } finally { await page.close(); rmSync(dir, { recursive: true, force: true }); }
}

/** Renders the film to an MP4. Returns { out, seconds, frames, problems }. */
export async function render(wrapped, assets, outPath, { workers = Math.max(1, Math.min(4, Math.floor(cpus().length / 2))), fps = FPS, crf = 26, keepFrames = null, force = false, onProgress = () => {} } = {}) {
  const t0 = Date.now();
  const frames = Math.round(TOTAL * fps);
  const dir = mkdtempSync(join(tmpdir(), 'scw-frames-'));
  try {
    // the cues, the layout check, and the first worker's page
    // every browser that started is closed, even when another one failed to
    const opened = await Promise.allSettled(Array.from({ length: workers }, () => openPage()));
    const pages = opened.filter((o) => o.status === 'fulfilled').map((o) => o.value);
    const failed = opened.find((o) => o.status === 'rejected');
    if (failed) { await Promise.all(pages.map((p) => p.close())); throw failed.reason; }
    try {
      await Promise.all(pages.map((p) => loadFilm(p, wrapped, assets)));
      const cues = await pages[0].evaluate('window.__cues');
      const problems = await checkLayout(pages[0]);
      // a film with text off the screen is not a film to share: stop before spending a minute on it
      if (problems.length && !force) {
        throw new Error(`the layout check failed:\n${problems.map((p) => `  at ${p.t} s, ${p.what} by ${p.by} px`).join('\n')}\nFix the words in wrapped.json, or pass --force to render anyway`);
      }
      let done = 0;
      const per = Math.ceil(frames / workers);
      await Promise.all(pages.map(async (p, w) => {
        for (let f = w * per; f < Math.min(frames, (w + 1) * per); f++) {
          await seek(p, f / fps);
          writeFileSync(join(dir, `f${String(f).padStart(5, '0')}.jpg`), await shot(p));
          if (++done % fps === 0) onProgress(`frames ${done}/${frames}`);
        }
      }));

      // the soundtrack
      onProgress('soundtrack');
      const raw = await ffmpeg(['-i', join(FILM, 'assets/audio/score.mp3'), '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-']);
      const score = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4));
      const pcm = mix(score, cues, TOTAL);
      const rawPath = join(dir, 'mix.f32');
      writeFileSync(rawPath, Buffer.from(pcm.buffer));
      const wav = join(dir, 'mix.wav');
      await ffmpeg(['-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', rawPath, '-af', 'loudnorm=I=-14:TP=-2.5:LRA=11', '-ar', String(SR), wav]);

      onProgress('encode');
      mkdirSync(dirname(resolve(outPath)), { recursive: true });
      await ffmpeg(['-framerate', String(fps), '-i', join(dir, 'f%05d.jpg'), '-i', wav, '-map', '0:v', '-map', '1:a',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-c:a', 'aac', '-b:a', '256k', '-ar', String(SR), '-movflags', '+faststart', '-shortest', resolve(outPath)]);
      return { out: resolve(outPath), seconds: Math.round((Date.now() - t0) / 1000), frames, problems, cues: cues.length };
    } finally { await Promise.all(pages.map((p) => p.close())); }
  } finally {
    if (keepFrames) { mkdirSync(keepFrames, { recursive: true }); for (const f of readdirSync(dir)) renameSync(join(dir, f), join(keepFrames, f)); }
    rmSync(dir, { recursive: true, force: true });
  }
}

