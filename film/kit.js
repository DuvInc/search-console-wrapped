/*
 * What the shots share: pixel sprites (the Crawl82 blob and wordmark), typing, hard cuts, counters, sound cues.
 * Everything is a function of timeline time: no clocks, no unseeded random.
 */
(() => {
  const K = {};
  gsap.config({ force3D: false });

  K.C = { canvas: '#121211', alt: '#191918', surface: '#212120', ink: '#F2F2EF', ink2: '#A3A39E', ink3: '#888882', line: '#2C2C2B', line2: '#3A3A38', pink: '#FD47A3', yellow: '#F2C14E', blue: '#6E8BFF', green: '#00D492', paper: '#F4F1E8', black: '#0C0C0C', claude: '#D97757' };

  K.seeded = (seed = 11) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  K.spring = (w = 7.5) => { const end = 1 - (1 + w) * Math.exp(-w); return (p) => (p <= 0 ? 0 : p >= 1 ? 1 : (1 - (1 + w * p) * Math.exp(-w * p)) / end); };
  K.clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  K.lerp = (a, b, p) => a + (b - a) * p;
  /** 0 before a, 1 after b, smooth between. */
  K.ramp = (t, a, b) => { const p = K.clamp((t - a) / (b - a)); return p * p * (3 - 2 * p); };
  K.n = (v) => Math.round(v).toLocaleString('en-US');

  /* Sound cues: the renderer reads window.__cues and synthesizes a small sound on each (lib/render/audio.mjs). */
  K.cues = [];
  K.cue = (t, kind, gain = 1, x = 960) => K.cues.push({ t: +t.toFixed(4), kind, pan: +((x - 960) / 960).toFixed(3), gain });

  /* ---- pixel sprites: one <path> per colour, runs merged on a row ---- */
  function paths(grid, fillOf) {
    const by = new Map();
    grid.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const f = fillOf(row[x]);
        if (!f) { x++; continue; }
        let w = 1; while (x + w < row.length && fillOf(row[x + w]) === f) w++;
        by.set(f, (by.get(f) || '') + `M${x} ${y}h${w}v1h-${w}z`);
        x += w;
      }
    });
    return [...by].map(([f, d]) => `<path fill="${f}" d="${d}"/>`).join('');
  }
  const svg = (w, h, px, body, cls = '') => `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges">${body}</svg>`;

  const BLOB_FILL = { '#': K.C.ink, W: K.C.canvas, A: K.C.pink, Y: K.C.yellow, S: '#7DD3FC', G: '#9A9A95', R: '#B07A4A', N: '#E5484D' };
  /** The blob. `ink` swaps the body and hole colours (on paper: body paper, holes black, with an outline). */
  K.blob = (state = {}, px = 10, ink = null) => {
    const g = PXL.compose({ ...PXL.initial, ...state });
    const map = ink ? { ...BLOB_FILL, ...ink } : BLOB_FILL;
    return svg(PXL.GW, PXL.GH, px, paths(g, (c) => map[c]), 'blob');
  };
  /** A blob for the manga panel: paper body, black outline. */
  K.inkBlob = (state = {}, px = 10) => {
    const g = PXL.compose({ ...PXL.initial, ...state }).map((r) => r.map((c) => (c === '.' ? null : c)));
    const H = g.length, W = g[0].length, at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? g[y][x] : null);
    const out = Array.from({ length: H + 2 }, () => Array(W + 2).fill(null));
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
      const c = at(x, y);
      if (c) out[y + 1][x + 1] = c;
      else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) out[y + 1][x + 1] = 'O';
    }
    const map = { '#': K.C.paper, W: K.C.black, A: K.C.pink, Y: K.C.paper, S: K.C.black, G: K.C.black, R: K.C.black, N: K.C.black, O: K.C.black };
    return svg(W + 2, H + 2, px, paths(out, (c) => (c ? map[c] : null)), 'blob');
  };
  /** The pixel wordmark, as cells for other renderers. */
  K.word = (px = 8, fill = K.C.pink) => {
    const { cells, w, h } = PXL.wordCells('crawl82');
    return svg(w, h, px, cells.map((c) => `<rect x="${c.x}" y="${c.y}" width="1" height="1" fill="${fill}"/>`).join(''), 'word');
  };
  K.star = (px = 8, fill = K.C.yellow) => svg(9, 9, px, paths(['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'].map((r) => [...r]), (c) => (c === '#' ? fill : null)), 'star');
  K.heart = (px = 8, fill = K.C.pink) => svg(7, 6, px, paths(['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].map((r) => [...r]), (c) => (c === '#' ? fill : null)), 'heart');

  /* ---- DOM helpers ---- */
  K.el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  K.$ = (s, root = document) => root.querySelector(s);
  K.$$ = (s, root = document) => [...root.querySelectorAll(s)];
  /** A shot is on screen over [t0, t1): a hard cut both ways. */
  K.cut = (tl, el, t0, t1) => { tl.set(el, { visibility: 'inherit' }, t0); if (t1 != null) tl.set(el, { visibility: 'hidden' }, t1); };
  /** Something appears at t, with nothing in between. */
  K.on = (tl, el, t) => tl.set(el, { visibility: 'inherit' }, t);
  K.off = (tl, el, t) => tl.set(el, { visibility: 'hidden' }, t);
  /** A pop: one frame bigger, then at rest. For sprites and stickers. */
  K.pop = (tl, el, t, from = 1.25, d = 0.16) => { tl.set(el, { visibility: 'inherit' }, t); tl.fromTo(el, { scale: from }, { scale: 1, duration: d, ease: 'power3.out', immediateRender: false }, t); };

  /* Types into el with a real cadence and a block caret. Returns the end time. */
  K.type = (tl, el, text, t, perChar, { rnd = K.seeded(7), kind = 'key', every = 1, gain = 1 } = {}) => {
    el.innerHTML = '';
    const chars = [...text].map((c) => { const s = document.createElement('span'); s.textContent = c; s.style.display = 'none'; el.appendChild(s); return s; });
    const caret = document.createElement('span'); caret.className = 'caret'; el.appendChild(caret);
    let now = t;
    chars.forEach((s, i) => {
      tl.set(s, { display: 'inline' }, now);
      if (kind && i % every === 0) K.cue(now, text[i] === ' ' ? 'space' : kind, gain);
      now += perChar * (0.7 + 0.6 * rnd()) + (text[i] === ' ' ? perChar * 0.3 : 0);
    });
    return { end: now, caret };
  };
  /* A title that prints itself in a few steps, a block at its head: no fade, no travel. Returns the end time. */
  K.print = (tl, el, t, d = 0.22) => {
    const text = el.textContent; el.innerHTML = '';
    const chars = [...text].map((c) => { const s = document.createElement('span'); s.textContent = c; s.style.visibility = 'hidden'; el.appendChild(s); return s; });
    const steps = Math.min(chars.length, Math.max(3, Math.round(d * 60 / 2)));
    for (let i = 1; i <= steps; i++) {
      const a = Math.floor(((i - 1) / steps) * chars.length), b = Math.floor((i / steps) * chars.length);
      tl.set(chars.slice(a, b), { visibility: 'inherit' }, t + ((i - 1) / steps) * d);
    }
    return t + d;
  };
  /* A number that counts on the timeline. */
  K.count = (tl, el, t, d, from, to, fmt = K.n, ease = 'power2.out') => {
    const o = { get v() { return this._v; }, set v(x) { this._v = x; el.textContent = fmt(x); }, _v: from };
    tl.fromTo(o, { v: from }, { v: to, duration: d, ease, immediateRender: false }, t);
    el.textContent = fmt(from);
  };

  window.K = K;
})();
