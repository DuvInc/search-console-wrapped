/* The last script: what is drawn by code (the field, the blob, the grain, the chrome on the pink panel), the film's
   clock, and the handle the renderer reads (window.__timelines.main, window.__cues). Everything is a function of t, so any seek draws the same frame. */
function startClock() {
  const { tl, DUR, FIELD, BLOB, PINK } = window.FILM;
  const BEAT = window.TIMING.beat;

  /* ---- grain: one seeded noise tile, moved on a 24 fps step ---- */
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d'), im = cx.createImageData(256, 256), rnd = K.seeded(82);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.floor(rnd() * 255); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  cx.putImageData(im, 0, 0);
  const grain = document.getElementById('grain');
  grain.style.backgroundImage = `url(${cv.toDataURL()})`;

  /* ---- the field: contour rings of a moving distance field, Bayer-dithered at their edges, a kick on every beat ---- */
  const fc = document.getElementById('field'), fx = fc.getContext('2d');
  const FW = fc.width, FH = fc.height, img = fx.createImageData(FW, FH);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const BG = rgb('#121211');
  const fieldAt = (t) => { let p = null; for (const f of FIELD) { if (f.t <= t + 1e-6) p = f; else break; } return p; };
  function drawField(t) {
    const p = fieldAt(t), d = img.data;
    if (!p || !p.amp) { for (let i = 0; i < d.length; i += 4) { d[i] = BG[0]; d[i + 1] = BG[1]; d[i + 2] = BG[2]; d[i + 3] = 255; } fx.putImageData(img, 0, 0); return; }
    const since = t - p.t, swell = Math.min(1, since / 0.35);
    const ph = (t % BEAT) / BEAT, kick = (p.kick ? 1 : 0.5) * Math.exp(-ph * 5);
    const A = p.amp * (0.55 + 0.45 * swell), c1 = rgb(p.color);
    const [hx, hy, hrx, hry] = p.hole || [135, 240, 0, 0];
    const fr = p.freq, sp = p.speed, cs = p.cx;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      let dmin = 1e9;
      for (let k = 0; k < cs.length; k++) {
        const dx = x - cs[k][0], dy = y - cs[k][1];
        const a = Math.atan2(dy, dx), r = Math.sqrt(dx * dx + dy * dy);
        const dd = r + 9 * Math.sin(a * 3 + t * 0.7 + k * 2) + 6 * Math.sin(r * 0.03 - t * 0.9);
        if (dd < dmin) dmin = dd;
      }
      const v = dmin * fr - t * sp - kick * 0.8;
      const f = v - Math.floor(v);
      const s = f < 0.42 ? 1 : f < 0.6 ? 1 - (f - 0.42) / 0.18 : 0;
      const fall = Math.max(0, 1 - dmin / 520);
      let hole = 1;
      if (hrx > 0) { const ex = (x - hx) / hrx, ey = (y - hy) / hry, e = ex * ex + ey * ey; hole = Math.min(1, Math.max(0, (e - 0.75) / 0.6)); }
      const lum = s * A * (0.35 + 0.65 * fall) * hole * (0.85 + 0.3 * kick);
      const on = lum > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0, i = (y * FW + x) * 4;
      const m = on * Math.min(1, 0.55 + lum);
      d[i] = BG[0] + (c1[0] - BG[0]) * m; d[i + 1] = BG[1] + (c1[1] - BG[1]) * m; d[i + 2] = BG[2] + (c1[2] - BG[2]) * m; d[i + 3] = 255;
    }
    fx.putImageData(img, 0, 0);
  }

  /* ---- the blob: his state from the schedule, a step on every beat, a blink now and then. He says nothing. ---- */
  const bl = document.getElementById('blob');
  let lastKey = '';
  function drawBlob(t) {
    let s = { look: [2, 0], eyes: 'open', mouth: false, cap: 'on', feet: 0, emote: null, tool: null, ink: false };
    for (const b of BLOB) { if (b.t <= t + 1e-6) s = { ...s, ...b.s }; else break; }
    if (s.eyes === 'open' && (t % 3.1) < 0.12) s.eyes = 'blink';
    s.feet = Math.floor(t / BEAT) % 2;
    const { ink, ...st } = s;
    const key = JSON.stringify(s);
    if (key !== lastKey) { bl.innerHTML = ink ? K.inkBlob(st, 15) : K.blob(st, 17); lastKey = key; }
    // a small bounce on every beat
    const ph = (t % BEAT) / BEAT;
    bl.style.transform = `translateY(${ph < 0.18 ? -10 : 0}px)`;
  }

  /* ---- the chrome turns black on the pink panel ---- */
  const chrome = document.getElementById('chrome'), brand = document.getElementById('brand');
  let pinkNow = null;
  function drawChrome(t) {
    const on = t >= PINK[0] && t < PINK[1];
    if (on === pinkNow) return;
    pinkNow = on;
    chrome.classList.toggle('on-pink', on);
    brand.innerHTML = K.word(5, on ? K.C.black : K.C.pink);
  }

  let last = -1;
  const draw = (v) => {
    last = v;
    const f = Math.floor(v * 24);
    grain.style.backgroundPosition = `${(f * 97) % 256}px ${(f * 57) % 256}px`;
    drawField(v);
    drawBlob(v);
    drawChrome(v);
  };
  const before = { _t: 0, get t() { return this._t; }, set t(v) { this._t = v; if (v < last) draw(v); } };
  const after = { _t: 0, get t() { return this._t; }, set t(v) { this._t = v; if (v >= last) draw(v); } };
  const main = gsap.timeline({ paused: true });
  tl.paused(false);
  main.fromTo(before, { t: 0 }, { t: DUR, duration: DUR, ease: 'none' }, 0);
  main.add(tl, 0);
  main.fromTo(after, { t: 0 }, { t: DUR, duration: DUR, ease: 'none' }, 0);
  draw(0);
  window.__cues = K.cues.sort((a, b) => a.t - b.t);
  window.__timelines = { main };
}
