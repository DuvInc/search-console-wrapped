/*
 * Google Search Console Wrapped by Crawl82: the 45 s film, built from one wrapped.json (lib/stats.mjs).
 * No voice: big headlines on the score's grid (timing.js). Every word and number comes from W; a missing piece
 * (no first search, no ratio, no launches) drops its element, never the scene, so the cuts stay on the music.
 */
function buildFilm(W, A) {
  const T = window.TIMING, H = T.hits;
  const { C, $ } = K;
  const tl = gsap.timeline({ paused: true });
  const ft = (target, from, to, t) => tl.fromTo(target, from, { immediateRender: false, ...to }, t);
  const S = Object.fromEntries(T.scenes.map((s) => [s.name, { ...s, dur: s.end - s.start }]));
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const YEAR = Number(W.year);
  if (!Number.isInteger(YEAR)) throw new Error(`wrapped.json: year must be an integer, got ${W.year}`);
  const plural = (v, w) => `${K.n(v)} ${w}${Math.round(v) === 1 ? '' : 's'}`;

  /* the drawn-by-code layers read these schedules (fin.js) */
  const FIELD = [], BLOB = [];
  const field = (t, p) => FIELD.push({ t, ...p });
  const blob = (t, s) => BLOB.push({ t, s });

  /* ---- DOM helpers ---- */
  const mk = (parent, html, style = {}) => { const e = K.el(html); Object.assign(e.style, style); parent.appendChild(e); return e; };
  const shot = (name) => { const e = $(`#s-${name}`); K.cut(tl, e, S[name].start, S[name].end); return e; };
  const print = (e, t, d = 0.24, gain = 0.6) => { e.style.visibility = 'inherit'; K.cue(t, 'print', gain); return K.print(tl, e, t, d); };
  const pop = (e, t, from = 1.18, gain = 0.8, kind = 'pop') => { e.style.visibility = 'hidden'; K.pop(tl, e, t, from, 0.18); if (kind) K.cue(t, kind, gain); };
  /** A headline lands: two frames too big, then at rest, with a hit. */
  const slam = (e, t, gain = 0.9, from = 1.5) => { e.style.visibility = 'hidden'; K.on(tl, e, t); ft(e, { scale: from }, { scale: 1, duration: 0.14, ease: 'steps(3)' }, t); K.cue(t, 'hit', gain); };
  const flash = (t, o = 0.5) => ft('#flash', { opacity: o }, { opacity: 0, duration: 0.35, ease: 'power2.out' }, t);
  const count = (e, t, d, from, to, fmt = K.n, ease = 'power3.out') => K.count(tl, e, t, d, from, to, fmt, ease);

  /** A long string cut at a word, with an ellipsis: a search can be 100 characters, a card cell holds about 20. */
  const clip = (s, n) => {
    s = String(s);
    if (s.length <= n) return s;
    const cut = s.slice(0, n - 1), sp = cut.lastIndexOf(' ');
    return `${(sp > n * 0.5 ? cut.slice(0, sp) : cut).trimEnd()}…`;
  };
  /** Width of what an element draws (its text), not of its box. */
  const inkWidth = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
  /**
   * Shrinks an element's font until its text fits max px wide (and maxH px high, if given). Data decides the words,
   * so every headline that shows data goes through here. Measured once at build time, before any transform.
   * @param {string} [probe] text to measure instead of the current one (a counter measured at its final value)
   */
  const fit = (e, max, maxH = null, probe = null) => {
    const keep = e.innerHTML;
    if (probe != null) e.textContent = probe;
    const vis = e.style.visibility;
    e.style.visibility = 'hidden';
    let fs = parseFloat(getComputedStyle(e).fontSize);
    for (let i = 0; i < 40 && (inkWidth(e) > max || (maxH && e.getBoundingClientRect().height > maxH)); i++) { fs *= 0.95; e.style.fontSize = `${fs}px`; }
    if (probe != null) e.innerHTML = keep;
    e.style.visibility = vis;
    return fs;
  };
  /** "Ebook translation" -> "Ebook\ntranslation": two lines, split at the space nearest the middle. */
  const twoLines = (s) => {
    if (s.includes('\n') || s.length <= 10 || !s.includes(' ')) return s;
    const mid = s.length / 2;
    let best = -1;
    for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return `${s.slice(0, best)}\n${s.slice(best + 1)}`;
  };
  /** A path on at most two lines of about 28 characters, cut at slashes, then hard: a third line would reach the clicks. */
  const pathLines = (p) => {
    const out = [];
    let line = '';
    for (const part of p.split(/(?=\/)/)) {
      if ((line + part).length > 28 && line) { out.push(line); line = ''; }
      line += part;
      while (line.length > 28) { out.push(line.slice(0, 28)); line = line.slice(28); }
    }
    if (line) out.push(line);
    return out.length > 2 ? [out[0], `${out[1].slice(0, 26)}…`].join('\n') : out.join('\n');
  };
  const sparkles = (parent, t, x, y, n = 6, seed = 5) => {
    const rnd = K.seeded(seed);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(), r = 220 + rnd() * 160;
      const s = mk(parent, `<div class="abs">${K.star(5 + Math.floor(rnd() * 3), [C.yellow, C.ink, C.pink][i % 3])}</div>`, { left: `${x + Math.cos(a) * r}px`, top: `${y + Math.sin(a) * r}px`, visibility: 'hidden' });
      pop(s, t + i * 0.05, 1.6, 0, null);
      ft(s, { rotation: 0 }, { rotation: 90, duration: 1.2, ease: 'steps(4)' }, t + i * 0.05);
      K.off(tl, s, t + 1.3 + i * 0.05);
    }
  };
  const pageSketch = (accent) => `<svg viewBox="0 0 60 38" width="100%" height="100%" preserveAspectRatio="none" shape-rendering="crispEdges">
    <rect x="0" y="0" width="60" height="5" fill="${C.black}"/><rect x="3" y="9" width="30" height="5" fill="${accent}"/>
    <rect x="3" y="17" width="50" height="2" fill="#bdbdb6"/><rect x="3" y="21" width="44" height="2" fill="#bdbdb6"/>
    <rect x="3" y="25" width="48" height="2" fill="#bdbdb6"/><rect x="3" y="31" width="14" height="4" fill="${C.black}"/></svg>`;
  const MAG = ['..####...', '.#....#..', '#......#.', '#......#.', '#......#.', '.#....#..', '..####...', '......##.', '.......##'];
  const grid = (rows, fill, px) => `<svg class="px" viewBox="0 0 9 9" width="${9 * px}" height="${9 * px}" shape-rendering="crispEdges"><path fill="${fill}" d="${rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')}"/></svg>`;
  /** The site's icon, or its first letter on a pink tile. */
  // pictures come from the network: only a base64 image data URL gets into the page, and through esc() even then
  const IMG = /^data:image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;
  A = { icon: IMG.test(A.icon || '') ? A.icon : null, gsc: IMG.test(A.gsc || '') ? A.gsc : null };
  const icon = (px) => (A.icon
    ? `<img class="icon" src="${esc(A.icon)}" alt="" style="width:${px}px;height:${px}px">`
    : `<span class="icon tile" style="width:${px}px;height:${px}px;font-size:${Math.round(px * 0.62)}px">${esc(W.site[0].toUpperCase())}</span>`);
  const gscLogo = (style) => (A.gsc ? `<img src="${esc(A.gsc)}" alt="" style="${style}">` : '');

  /* ---- the chrome: one bar per story, the site, the brand ---- */
  const bars = $('#bars');
  T.scenes.forEach((sc) => {
    const i = mk(bars, '<i><b></b></i>');
    ft(i.firstChild, { width: '0%' }, { width: '100%', duration: sc.end - sc.start, ease: 'none' }, sc.start);
  });
  const who = $('#who');
  who.innerHTML = `${icon(62)}<span class="host">${esc(W.site)}</span><span class="yr">· ${YEAR}</span>`;
  fit(who.querySelector('.host'), 560);
  $('#brand').innerHTML = K.word(5, C.pink);
  blob(0, { look: [2, 0], eyes: 'open', cap: 'on', emote: null, tool: null, ink: false });

  /* ================= 1. the title ================= */
  {
    const sc = S.open, sh = shot('open');
    field(0, { color: C.pink, amp: 0.4, cx: [[135, 230]], freq: 0.15, speed: 1.0, hole: [135, 230, 150, 210] });
    if (A.gsc) {
      const logo = mk(sh, `<div class="abs">${gscLogo('width:220px;height:220px;display:block')}</div>`, { left: '430px', top: '300px', visibility: 'hidden' });
      pop(logo, 0.25, 1.4, 0.8);
    }
    const gsc = mk(sh, '<div class="abs m c">Google Search Console</div>', { top: '560px', fontSize: '52px', visibility: 'hidden' });
    print(gsc, 0.7, 0.4);
    const yr = mk(sh, `<div class="abs d c">${YEAR}</div>`, { top: '660px', fontSize: '470px', visibility: 'hidden' });
    slam(yr, H.year, 0.9);
    const wr = mk(sh, '<div class="abs d c pink">Wrapped</div>', { top: '1050px', fontSize: '290px', visibility: 'hidden' });
    slam(wr, H.wrapped, 1.1, 1.8);
    flash(H.wrapped, 0.6);
    K.cue(H.wrapped, 'burst', 0.9);
    field(H.wrapped, { color: C.pink, amp: 0.95, cx: [[135, 230]], freq: 0.16, speed: 1.6, hole: [135, 250, 150, 230], kick: 1 });
    const by = mk(sh, `<div class="abs" style="display:flex;align-items:center;gap:22px"><span class="m">by</span>${K.word(9, C.ink)}</div>`, { left: '370px', top: '1370px', visibility: 'hidden' });
    pop(by, H.wrapped + 0.5, 1.2, 0.6);
    const site = mk(sh, `<div class="abs m c dim">${esc(W.site)} · ${esc(W.range)}</div>`, { top: '1500px', fontSize: '34px', visibility: 'hidden' });
    fit(site, 900);
    print(site, H.wrapped + 1.0, 0.3, 0.4);
    blob(0.3, { eyes: 'squint', look: [1, -1] });
    blob(H.year, { eyes: 'wide' });
    blob(H.wrapped, { eyes: 'happy', emote: 'heart' });
    blob(sc.end - 0.6, { eyes: 'open', emote: null });
  }

  /* ================= 2. the first click ================= */
  {
    const sc = S.first, sh = shot('first'), fc = W.firstClick;
    field(sc.start, { color: C.blue, amp: 0.5, cx: [[135, 500]], freq: 0.12, speed: 0.9, hole: [135, 190, 150, 120] });
    const lab = mk(sh, '<div class="abs k c">It all started on</div>', { top: '320px', visibility: 'hidden' });
    print(lab, sc.start + 0.05);
    const day = mk(sh, `<div class="abs d c">${esc(fc.label)}</div>`, { top: '400px', fontSize: '420px', visibility: 'hidden' });
    fit(day, 920);
    slam(day, sc.start + 0.5, 0.9);
    let stampTop = 900;
    if (fc.query) {
      const bar = mk(sh, `<div class="search">${grid(MAG, C.black, 7)}<span class="q"></span></div>`, { top: '900px', visibility: 'hidden' });
      const q = bar.querySelector('.q');
      const query = clip(fc.query, 40);
      q.textContent = query;
      fit(q, 700);
      pop(bar, sc.start + 1.0, 1.06, 0.4);
      const per = Math.min(0.08, 1.0 / Math.max(1, query.length));
      const ty = K.type(tl, q, query, sc.start + 1.25, per, { kind: 'key', gain: 0.6 });
      K.cue(ty.end + 0.1, 'enter', 0.7);
      K.off(tl, ty.caret, ty.end + 0.1);
      stampTop = 1150;
    }
    const first = mk(sh, '<div class="abs"><span class="tag p d" style="font-size:130px;padding:18px 30px 6px">Your first click</span></div>', { left: '150px', top: `${stampTop}px`, transform: 'rotate(-4deg)', visibility: 'hidden' });
    pop(first, sc.start + 2.5, 1.5, 1, 'stamp');
    blob(sc.start, { eyes: 'open', look: [2, -1] });
    blob(sc.start + 1.25, { eyes: 'open', look: [2, -2] });
    blob(sc.start + 2.5, { eyes: 'happy', emote: 'heart' });
  }

  /* ================= 3. clicks, month by month ================= */
  {
    const sc = S.months, sh = shot('months');
    const M = W.months.map((v) => v ?? 0), MX = Math.max(1, ...M), seen = W.months.filter((v) => v != null);
    // a year that grows is noticed; a year that does not is still a year
    const first = seen.find((v) => v > 0) || 0, lastFull = seen[seen.length - (W.partialLast && seen.length > 1 ? 2 : 1)];
    const words = lastFull >= first ? 'Then Google\nnoticed you.' : 'Your year,\nmonth by month.';
    field(sc.start, { color: C.green, amp: 0.32, cx: [[135, 470]], freq: 0.11, speed: 0.8, hole: [135, 260, 150, 200] });
    const head = mk(sh, `<div class="abs d">${words}</div>`, { left: '90px', top: '250px', fontSize: '170px', visibility: 'hidden' });
    fit(head, 900);
    slam(head, sc.start, 0.9, 1.3);
    const lab = mk(sh, '<div class="abs k">Clicks from Google</div>', { left: '90px', top: '600px', fontSize: '40px', visibility: 'hidden' });
    print(lab, sc.start + 0.4);
    const num = mk(sh, '<div class="abs d">0</div>', { left: '90px', top: '660px', fontSize: '200px', visibility: 'hidden' });
    fit(num, 900, null, W.totals.clicksLabel);
    K.on(tl, num, sc.start + 0.5);
    count(num, sc.start + 0.45, 0.01, 0, 0); // the counter shows 0 until the first bar
    const base = 1440, x0 = 90, pitch = 75, bw = 64, hMax = 520, L = 'JFMAMJJASOND';
    // values above the bars: the biggest months first, as long as a label does not touch another one
    const placed = [];
    const order = M.map((v, i) => i).filter((i) => M[i] > 0).sort((a, b) => M[b] - M[a]);
    const labelled = new Set();
    for (const i of order) {
      if (labelled.size >= 4 || M[i] < MX * 0.2) break;
      const h = Math.round((M[i] / MX) * hMax), box = { x: x0 + i * pitch - 48, y: base - h - 50, w: 160, h: 40 };
      if (placed.some((p) => box.x < p.x + p.w && p.x < box.x + box.w && box.y < p.y + p.h && p.y < box.y + box.h)) continue;
      placed.push(box); labelled.add(i);
    }
    let cum = 0;
    W.months.forEach((v, i) => {
      if (v == null) return;
      const x = x0 + i * pitch, h = Math.max(4, Math.round((v / MX) * hMax)), t = sc.start + 0.75 + i * 0.25;
      const best = i === W.bestMonth.index, part = W.partialLast && i === W.months.filter((m) => m != null).length - 1;
      const b = mk(sh, `<div class="bar${part ? ' part' : ''}"></div>`, { left: `${x}px`, top: `${base - h}px`, width: `${bw}px`, height: `${h}px`, background: best && !part ? C.pink : undefined, visibility: 'hidden' });
      if (best && part) b.style.boxShadow = `inset 0 0 0 4px ${C.pink}`;
      K.on(tl, b, t);
      ft(b, { scaleY: 0 }, { scaleY: 1, duration: 0.2, ease: 'steps(5)' }, t);
      K.cue(t, 'tick', 0.4 + i * 0.05);
      if (labelled.has(i)) {
        const vl = mk(sh, `<div class="val${best ? ' pink' : ''}">${K.n(v)}</div>`, { left: `${x}px`, top: `${base - h - 50}px` });
        K.on(tl, vl, t + 0.2);
      }
      count(num, t, 0.22, cum, cum + v, K.n, 'none');
      cum += v;
    });
    W.months.forEach((v, i) => {
      const ml = mk(sh, `<div class="ml">${L[i]}</div>`, { left: `${x0 + i * pitch}px`, top: `${base + 18}px`, visibility: 'hidden' });
      K.on(tl, ml, sc.start + 0.5);
    });
    if (W.lastLabel) {
      const note = mk(sh, `<div class="abs m dim">${esc(W.lastLabel)}</div>`, { right: '90px', top: '1500px', fontSize: '28px', visibility: 'hidden' });
      print(note, sc.start + 3.8, 0.2, 0.3);
    }
    // the total lands
    num.style.transformOrigin = '0 50%';
    ft(num, { scale: 1.25, color: C.pink }, { scale: 1, color: C.ink, duration: 0.3, ease: 'steps(4)' }, H.total);
    K.cue(H.total, 'hit', 0.8);
    sparkles(sh, H.total, 300, 760, 5, 11);
    blob(sc.start, { eyes: 'open', look: [2, -2], emote: null });
    blob(sc.start + 2.6, { eyes: 'wide', emote: 'bang' });
    blob(H.total + 0.4, { eyes: 'happy', emote: null });
  }

  /* ================= 4. the best month, full bleed ================= */
  {
    const sc = S.month, sh = shot('month'), bm = W.bestMonth;
    field(sc.start, { amp: 0 });
    const p = mk(sh, '<div class="panel"></div>');
    ft(p, { scale: 1.4 }, { scale: 1, duration: 3.8, ease: 'power2.out' }, sc.start);
    const lab = mk(sh, '<div class="abs k black c">Your best month</div>', { top: '300px', visibility: 'hidden' });
    print(lab, sc.start + 0.05);
    const name = mk(sh, `<div class="abs d black c">${esc(bm.name)}</div>`, { top: '390px', fontSize: '250px', visibility: 'hidden' });
    fit(name, 940);
    slam(name, H.best, 1.1, 1.6);
    flash(H.best, 0.35);
    const n = mk(sh, '<div class="abs d black c">0</div>', { top: '640px', fontSize: '440px', visibility: 'hidden' });
    fit(n, 940, null, bm.label);
    K.on(tl, n, sc.start + 0.35);
    count(n, sc.start + 0.35, 1.0, 0, bm.clicks);
    K.cue(sc.start + 1.35, 'hit', 0.7);
    const cl = mk(sh, `<div class="abs d black c">${bm.clicks === 1 ? 'click' : 'clicks'}</div>`, { top: '1030px', fontSize: '200px', visibility: 'hidden' });
    print(cl, sc.start + 1.4, 0.2);
    if (bm.ratioLabel) {
      const x = mk(sh, `<div class="abs c"><span class="tag b d" style="font-size:110px;padding:20px 30px 8px">${esc(bm.ratioLabel)}</span></div>`, { top: '1290px', transform: 'rotate(-3deg)', visibility: 'hidden' });
      fit(x.firstChild, 900);
      pop(x, sc.start + 2.0, 1.5, 1, 'stamp');
    }
    blob(sc.start, { ink: true, eyes: 'wide', emote: null, look: [2, -1] });
    blob(sc.start + 2.0, { ink: true, eyes: 'happy', emote: 'note' });
    blob(sc.end, { ink: false, emote: null, eyes: 'open' });
  }

  /* ================= 5. the best day ================= */
  {
    const sc = S.day, sh = shot('day'), bd = W.bestDay;
    field(sc.start, { color: C.yellow, amp: 0.4, cx: [[135, 520]], freq: 0.12, speed: 0.9, hole: [135, 230, 150, 160] });
    const lab = mk(sh, '<div class="abs k">Every day of your year</div>', { left: '106px', top: '320px', fontSize: '40px', visibility: 'hidden' });
    print(lab, sc.start + 0.05);
    const days = W.daily, MX = Math.max(1, bd.clicks);
    const x0 = 106, y0 = 400, P = 28;
    // tones relative to the best day, so a site with 3 clicks a day and one with 3,000 both get a full scale
    const tone = (v) => (v == null ? null : v === 0 ? '#2C2C2B' : v < MX * 0.1 ? '#4A4A47' : v < MX * 0.25 ? '#77776F' : v < MX * 0.5 ? '#B5B5AE' : C.ink);
    let bestCell = null;
    for (let m = 0; m < 12; m++) {
      const nd = new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate();
      for (let d = 1; d <= nd; d++) {
        const key = `${YEAR}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const v = days[key];
        const col = key === bd.date ? C.pink : tone(v);
        if (!col) continue;
        const c = mk(sh, '<i class="cell"></i>', { left: `${x0 + (d - 1) * P}px`, top: `${y0 + m * P}px`, background: col });
        K.on(tl, c, sc.start + 0.25 + m * 0.11 + d * 0.003);
        if (key === bd.date) bestCell = c;
      }
      K.cue(sc.start + 0.25 + m * 0.11, 'tick', 0.35);
    }
    if (bestCell) ft(bestCell, { scale: 1 }, { scale: 2.6, duration: 0.15, ease: 'steps(3)', yoyo: true, repeat: 1 }, H.bestday - 0.15);
    const dd = mk(sh, `<div class="abs d">${esc(bd.label)}</div>`, { left: '90px', top: '820px', fontSize: '420px', visibility: 'hidden' });
    fit(dd, 900);
    slam(dd, H.bestday, 1.0);
    const n = mk(sh, `<div class="abs d pink">${plural(bd.clicks, 'click')}</div>`, { left: '90px', top: '1180px', fontSize: '190px', visibility: 'hidden' });
    fit(n, 900);
    print(n, H.bestday + 0.5, 0.25);
    const one = mk(sh, '<div class="abs k">in a single day</div>', { left: '96px', top: '1360px', visibility: 'hidden' });
    print(one, H.bestday + 0.9, 0.25, 0.3);
    blob(sc.start, { eyes: 'open', look: [2, -2], emote: null });
    blob(H.bestday, { eyes: 'happy', emote: 'check' });
  }

  /* ================= 6. the searches ================= */
  {
    const sc = S.searches, sh = shot('searches'), Q = W.searches;
    field(sc.start, { color: C.blue, amp: 0.4, cx: [[135, 470]], freq: 0.12, speed: 1.0, hole: [135, 260, 150, 220] });
    if (Q.top.length) {
      const head = mk(sh, Q.distinct
        ? `<div class="abs d"><span class="n">0</span> searches\nfound you.</div>`
        : '<div class="abs d">The searches\nthat found you.</div>', { left: '90px', top: '250px', fontSize: '160px', visibility: 'hidden' });
      fit(head, 900, null, Q.distinct ? `${Q.distinctLabel} searches\nfound you.` : null);
      slam(head, sc.start, 0.9, 1.3);
      if (Q.distinct) {
        const floor = Q.distinctLabel.endsWith('+');
        count(head.querySelector('.n'), sc.start, 0.6, 0, Q.distinct, (v) => `${K.n(v)}${floor && v >= Q.distinct ? '+' : ''}`);
      }
      const rest = Q.top.slice(1, 5);
      rest.forEach((r, k) => {
        const i = rest.length - 1 - k; // #5 first, at the bottom; #2 last, on top
        const rank = i + 2;
        const row = mk(sh, `<div class="row"><span class="n">${rank}</span><span class="q">${esc(r.query)}</span><span class="v">${K.n(r.clicks)}</span></div>`, { top: `${980 - i * 110}px` });
        const t = sc.start + 0.8 + k * 0.25;
        K.on(tl, row, t);
        ft(row, { x: 60 }, { x: 0, duration: 0.12, ease: 'steps(3)' }, t);
        K.cue(t, 'tap', 0.6);
      });
      const n1 = mk(sh, '<div class="abs m pink">#1</div>', { left: '90px', top: '1120px', fontSize: '56px', visibility: 'hidden' });
      K.on(tl, n1, H.top1);
      // the top search may be long: it wraps on up to three lines, then shrinks until it holds in its box
      const top = mk(sh, `<div class="abs d">${esc(clip(Q.top[0].query, 80))}</div>`, { left: '82px', top: '1180px', width: '916px', fontSize: '300px', whiteSpace: 'normal', overflowWrap: 'anywhere', visibility: 'hidden' });
      fit(top, 916, 300);
      slam(top, H.top1, 1.1, 1.7);
      flash(H.top1, 0.3);
      if (Q.topNote) {
        const why = mk(sh, `<div class="abs m dim">${esc(Q.topNote)}</div>`, { left: '90px', top: '1500px', fontSize: '38px', visibility: 'hidden' });
        fit(why, 900);
        print(why, H.top1 + 0.6, 0.3, 0.4);
      }
      if (Q.windowNote) {
        const win = mk(sh, `<div class="abs m dim">${esc(Q.windowNote)}</div>`, { left: '90px', top: '545px', fontSize: '30px', visibility: 'hidden' });
        fit(win, 900);
        print(win, sc.start + 0.5, 0.2, 0.3);
      }
    } else {
      // no search data: what Google showed instead
      const head = mk(sh, '<div class="abs d">Google showed\nyour site</div>', { left: '90px', top: '250px', fontSize: '160px', visibility: 'hidden' });
      slam(head, sc.start, 0.9, 1.3);
      const n = mk(sh, '<div class="abs d pink">0</div>', { left: '82px', top: '900px', fontSize: '300px', visibility: 'hidden' });
      fit(n, 916, null, W.totals.impressionsLabel);
      K.on(tl, n, sc.start + 0.6);
      count(n, sc.start + 0.6, 1.2, 0, W.totals.impressions);
      const t2 = mk(sh, '<div class="abs d">times.</div>', { left: '90px', top: '1180px', fontSize: '200px', visibility: 'hidden' });
      slam(t2, H.top1, 1.0, 1.4);
    }
    blob(sc.start, { eyes: 'open', look: [2, -2], emote: null });
    blob(H.top1, { eyes: 'happy', emote: 'heart' });
  }

  /* ================= 7. the top pages, as trading cards ================= */
  {
    const sc = S.pages, sh = shot('pages');
    field(sc.start, { color: C.pink, amp: 0.45, cx: [[135, 560]], freq: 0.13, speed: 1.2, hole: [135, 150, 150, 70] });
    const head = mk(sh, `<div class="abs d">${W.pages.length === 1 ? 'Your top page' : 'Your top pages'}</div>`, { left: '90px', top: '250px', fontSize: '170px', visibility: 'hidden' });
    slam(head, sc.start, 0.9, 1.3);
    if (W.pagesNote) {
      const note = mk(sh, `<div class="abs m dim">${esc(W.pagesNote)}</div>`, { left: '90px', top: '440px', fontSize: '30px', visibility: 'hidden' });
      fit(note, 900);
      print(note, sc.start + 0.3, 0.2, 0.3);
    }
    const accents = [C.blue, C.green, C.yellow];
    const times = [H.card1, sc.start + 1.2, sc.start + 0.45];
    // #3 lands first, #1 last, on top of the stack
    const CARDS = W.pages.map((p, i) => ({ rank: `#${i + 1}`, name: twoLines(p.name), path: p.path === '/' ? `${W.site}/` : pathLines(p.path), clicks: p.clicks, accent: accents[i], t: times[i] })).reverse();
    const els = CARDS.map((c, i) => {
      const e = mk(sh, `<div class="tc"><div class="rank">${c.rank}</div><div class="stripe"><span>${YEAR} Wrapped</span></div><div class="page">${pageSketch(c.accent)}</div>
        <div class="name">${esc(c.name)}</div><div class="path">${esc(c.path)}</div><div class="clk">${c.clicks === 1 ? 'Click' : 'Clicks'}<b>${K.n(c.clicks)}</b></div></div>`, { zIndex: i + 1 });
      fit(e.querySelector('.name'), 460, 205);
      K.on(tl, e, c.t);
      ft(e, { x: 0, y: 1300, rotation: 10 }, { x: 0, y: 0, rotation: 0, duration: 0.3, ease: 'back.out(1.5)' }, c.t);
      K.cue(c.t, 'card', 0.9);
      return e;
    });
    // the card before steps back into the stack, a little up and turned
    els.forEach((e, i) => {
      for (let k = i + 1; k < els.length; k++) {
        const back = k - i;
        ft(e, { x: (back - 1) * -34, y: (back - 1) * -44, rotation: (back - 1) * -5, scale: 1 - (back - 1) * 0.05 }, { x: back * -34, y: back * -44, rotation: back * -5, scale: 1 - back * 0.05, duration: 0.2, ease: 'power2.out' }, CARDS[k].t);
      }
    });
    K.cue(H.card1 + 0.1, 'burst', 0.7);
    sparkles(sh, H.card1 + 0.2, 520, 980, 7, 3);
    blob(sc.start, { eyes: 'open', look: [2, -2], emote: null });
    blob(H.card1, { eyes: 'wide', emote: 'bang' });
    blob(H.card1 + 0.8, { eyes: 'happy', emote: null });
  }

  /* ================= 8. what shipped, next to the clicks ================= */
  {
    const sc = S.shipped, sh = shot('shipped'), SH = W.ships;
    field(sc.start, { color: C.green, amp: 0.28, cx: [[135, 480]], freq: 0.11, speed: 0.8, hole: [135, 270, 150, 230] });
    // "1,595 new pages." -> a counter, then the words
    const [l1, l2] = SH.head, sp = l2.indexOf(' ');
    const head = mk(sh, `<div class="abs d">${esc(l1)}\n<span class="n pink">0</span>${esc(l2.slice(sp))}</div>`, { left: '90px', top: '250px', fontSize: '170px', visibility: 'hidden' });
    fit(head, 900, null, `${l1}\n${l2}`);
    slam(head, sc.start, 0.9, 1.3);
    count(head.querySelector('.n'), sc.start + 0.1, 0.8, 0, SH.count);
    const lc = mk(sh, `<div class="abs m dim">${SH.mode === 'impressions' ? 'Impressions' : 'Clicks'}</div>`, { left: '180px', top: '590px', fontSize: '28px', visibility: 'hidden' });
    print(lc, sc.start + 0.6, 0.15, 0.3);
    if (SH.items.length) {
      const ls = mk(sh, `<div class="abs m dim">${SH.mode === 'releases' ? 'Shipped' : 'New on Google'}</div>`, { left: '520px', top: '590px', fontSize: '28px', visibility: 'hidden' });
      print(ls, sc.start + 0.6, 0.15, 0.3);
    }
    // the pink stamp: the item after which the bars grew the most
    const B = SH.bars.map((v) => v ?? 0), MX = Math.max(1, ...B);
    const growth = (m) => (B[m + 1] ?? B[m]) + (B[m + 2] ?? B[m + 1] ?? B[m]) - 2 * (B[m - 1] ?? 0);
    let hot = -1;
    SH.items.forEach((it, k) => { if (hot < 0 || growth(it.month) > growth(SH.items[hot].month)) hot = k; });
    const byMonth = new Map(SH.items.map((it, k) => [it.month, { ...it, k }]));
    const y0 = 640, P = 70, t0 = sc.start + 0.8, step = 0.42;
    SH.bars.forEach((v, i) => {
      if (v == null) return;
      const t = t0 + i * step, y = y0 + i * P;
      const r = mk(sh, `<div class="mrow"><span class="mn">${MON[i]}</span><span class="cb${v >= MX * 0.5 ? ' hot' : ''}" style="width:${Math.max(6, Math.round((v / MX) * 300))}px"></span></div>`, { top: `${y}px` });
      K.on(tl, r, t);
      ft(r.querySelector('.cb'), { scaleX: 0 }, { scaleX: 1, duration: 0.2, ease: 'steps(5)' }, t);
      K.cue(t, 'tick', 0.3);
      const it = byMonth.get(i);
      if (it) {
        const s = mk(sh, `<div class="stamp${it.k === hot ? ' p' : ''}">${esc(it.label)}</div>`, { top: `${y + 2}px` });
        fit(s, 480);
        pop(s, t + 0.12, 1.35, 0.9, 'stamp');
      }
    });
    if (SH.sticker) {
      const ff = mk(sh, `<div class="abs"><span class="tag p d" style="font-size:96px;padding:16px 26px 6px">${esc(SH.sticker.big)}</span></div>`, { left: '300px', top: '1500px', transform: 'rotate(-3deg)', visibility: 'hidden' });
      fit(ff.firstChild, 700);
      pop(ff, H.sticker, 1.5, 1, 'stamp');
      const ffl = mk(sh, `<div class="abs m">${esc(SH.sticker.small)}</div>`, { left: '380px', top: '1665px', fontSize: '34px', visibility: 'hidden' });
      fit(ffl, 640);
      print(ffl, H.sticker + 0.3, 0.3, 0.3);
    }
    blob(sc.start, { eyes: 'open', look: [2, -2], emote: null, tool: 'hammer' });
    blob(H.sticker, { eyes: 'happy', emote: 'check', tool: 'hammer' });
    blob(sc.end, { tool: null, emote: null });
  }

  /* ================= 9. the card to share ================= */
  {
    const sc = S.end, sh = shot('end');
    field(sc.start, { color: C.pink, amp: 0.75, cx: [[135, 300]], freq: 0.14, speed: 1.3, hole: [135, 210, 0, 0], kick: 1 });
    const topPage = W.pages[0] ? W.pages[0].name.split('\n')[0].replace(/,$/, '').replace(/^Your homepage$/, 'Homepage') : '';
    const shipped = W.ships.mode === 'releases' ? ['Shipped', plural(W.ships.count, 'update')]
      : W.ships.mode === 'detected' ? ['New pages', K.n(W.ships.count)] : ['Impressions', W.totals.impressionsLabel];
    const cells = [
      ['Clicks', W.totals.clicksLabel], ['Best month', W.bestMonth.name],
      ['Best day', W.bestDay.label], W.searches.top[0] ? ['Top search', W.searches.top[0].query] : ['Impressions', W.totals.impressionsLabel],
      ['Top page', topPage], shipped,
    ].filter(([, v], i, all) => v && all.findIndex(([k]) => k === all[i][0]) === i);
    const card = mk(sh, `<div class="sum">
      <div class="top"><div class="gsc">${gscLogo('width:84px;height:84px')}Google Search Console</div><h2>${YEAR}\nWrapped</h2></div>
      <dl class="grid">${cells.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(clip(v, 22))}</dd></div>`).join('')}</dl>
      <div class="foot"><span class="site">${icon(46)}<span class="host">${esc(W.site)}</span></span><span class="by">by ${K.word(6, C.black)}</span></div></div>`);
    card.querySelectorAll('dd').forEach((dd) => fit(dd, 395));
    fit(card.querySelector('.foot .host'), 520);
    K.on(tl, card, H.end);
    ft(card, { y: 1700, rotation: -4 }, { y: 0, rotation: 0, duration: 0.45, ease: 'back.out(1.3)' }, H.end);
    K.cue(H.end, 'whoosh', 0.9);
    K.cue(H.end + 0.4, 'thud', 0.8);
    [...card.querySelectorAll('.grid div')].forEach((d, i) => { K.on(tl, d, H.end + 0.6 + i * 0.18); K.cue(H.end + 0.6 + i * 0.18, 'pop', 0.5); });
    const url = mk(sh, '<div class="abs d pink">crawl82.com</div>', { left: '370px', top: '1545px', fontSize: '130px', visibility: 'hidden' });
    slam(url, H.url, 0.9, 1.3);
    const tag = mk(sh, '<div class="abs m">SEO &amp; AI search plugin\nfor Claude Code</div>', { left: '378px', top: '1690px', fontSize: '32px', visibility: 'hidden' });
    print(tag, H.url + 0.4, 0.3, 0.3);
    blob(sc.start, { eyes: 'wide', emote: null });
    blob(H.end + 0.6, { eyes: 'happy', emote: 'heart' });
    blob(H.url, { eyes: 'happy', emote: null, look: [2, -1] });
  }

  FIELD.sort((a, b) => a.t - b.t);
  BLOB.sort((a, b) => a.t - b.t);
  window.FILM = { tl, DUR: T.total, FIELD, BLOB, PINK: [S.month.start, S.month.end] };
}
