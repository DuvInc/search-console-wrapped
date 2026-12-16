// A headless Chrome driven over the DevTools protocol, with Node's own WebSocket: no Puppeteer, no Playwright.
// The film is a web page; the renderer seeks its timeline and takes one screenshot per frame.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'],
  win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
};

/** The Chrome to use: CHROME_PATH, else the usual install places. */
export function findChrome(env = process.env, platform = process.platform) {
  if (env.CHROME_PATH) {
    if (!existsSync(env.CHROME_PATH)) throw new Error(`CHROME_PATH points to ${env.CHROME_PATH}, which does not exist`);
    return env.CHROME_PATH;
  }
  const hit = (CANDIDATES[platform] || []).find((p) => existsSync(p));
  if (!hit) throw new Error('Chrome or Chromium not found. Install Google Chrome, or set CHROME_PATH to its binary.');
  return hit;
}

/** Starts Chrome and returns a page: { send(method, params), evaluate(expr), close() }. */
export async function openPage({ width = 1080, height = 1920, chrome = findChrome() } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scw-chrome-'));
  const proc = spawn(chrome, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio', '--allow-file-access-from-files',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  // Chrome never outlives this process, even when it ends on an error
  const kill = () => { try { proc.kill('SIGKILL'); } catch { /* gone */ } };
  process.once('exit', kill);
  try {
    return await connect(proc, dir, kill, width, height);
  } catch (e) {
    // a browser that started but could not be driven is closed here: the caller never got a handle to close it
    kill();
    process.removeListener('exit', kill);
    proc.stderr.destroy();
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* locked on Windows */ }
    throw e;
  }
}

async function connect(proc, dir, kill, width, height) {
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const t = setTimeout(() => reject(new Error(`Chrome did not start in 20 s: ${buf.slice(-400)}`)), 20_000);
    proc.stderr.on('data', (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(t); reject(new Error(`Chrome exited (${code}): ${buf.slice(-400)}`)); });
    // a binary that exists but cannot run (no execute permission) never exits: it fails to spawn
    proc.on('error', (e) => { clearTimeout(t); reject(new Error(`cannot start Chrome (${e.code || e.message}): check CHROME_PATH`)); });
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('cannot reach Chrome over DevTools')); });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(`${msg.error.message}${msg.error.data ? `: ${msg.error.data}` : ''}`)) : resolve(msg.result);
    }
  };
  // every call has a deadline: a page that stops answering is an error, not a process that never ends
  const raw = (method, params = {}, sessionId, ms = 60_000) => new Promise((resolve, reject) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); reject(new Error(`Chrome did not answer ${method} in ${ms / 1000} s`)); }, ms);
    pending.set(i, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  const { targetId } = await raw('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => raw(method, params, sessionId);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression, ms) => {
    const r = await raw('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId, ms);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const close = async () => {
    // Browser.close may never answer (the browser is gone first): wait for it a little, then make sure
    const timeout = (ms) => new Promise((r) => setTimeout(r, ms).unref());
    await Promise.race([raw('Browser.close').catch(() => {}), timeout(2000)]);
    try { ws.close(); } catch { /* closed */ }
    if (proc.exitCode == null) {
      proc.kill();
      await Promise.race([new Promise((r) => proc.once('exit', r)), timeout(3000)]);
      if (proc.exitCode == null) proc.kill('SIGKILL');
    }
    process.removeListener('exit', kill);
    proc.stderr.destroy();
    proc.unref();
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* a locked profile file on Windows */ }
  };
  return { send, evaluate, close };
}
