var PXL = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // film/src/index.ts
  var index_exports = {};
  __export(index_exports, {
    ART: () => ART,
    GH: () => GH,
    GW: () => GW,
    agentCells: () => agentCells,
    compose: () => compose,
    initial: () => initial,
    more: () => more,
    wordCells: () => wordCells
  });

  // film/src/blob.ts
  var initial = { look: [2, 1], eyes: "open", mouth: false, cap: "on", feet: 0, emote: null };
  var GW = 22;
  var GH = 19;
  var BX = 2;
  var BY = 7;
  var BODY = [
    "....######....",
    "..##########..",
    ".############.",
    ".############.",
    "##############",
    "##############",
    ".############.",
    ".############.",
    "..##########..",
    "....######...."
  ];
  var FEET = [
    ["....##..##....", "...###..###..."],
    ["...##....##...", "..###....###.."]
  ];
  var CAP = [".....AAAA.....", "....AAAAAA....", "...AAAAAAAA...", "..AAAAAAAAAAAAA"];
  var HARD = ["....YYYYYY....", "..YYYYYYYYYY..", ".YYYYYYYYYYYY.", "YYYYYYYYYYYYYY"];
  var CAP_BACK = [".....AAAA.....", "....AAAAAA....", "...AAAAAAAA...", "AAAAAAAAAAAAA."];
  var TOOLS = {
    mag: [".GGG..", "G...G.", "G.S.G.", "G...G.", ".GGG..", "....R.", ".....R"],
    hammer: ["GGGGG.", "GGGGG.", "..R...", "..R...", "..R...", "..R...", "..R..."],
    hammer2: ["......", "......", "R.....", ".R....", "..R.GG", "...RGG", "....GG"],
    pick: [".GGGG.", "G.R..G", "..R...", "..R...", "..R...", "..R...", "..R..."],
    pick2: ["......", "......", "R....G", ".R..G.", "..RG..", "..GR..", ".G..R."],
    broom: ["..R...", "..R...", "..R...", "..R...", ".YYY..", "YYYYY.", "Y.Y.Y."],
    broom2: ["....R.", "...R..", "..R...", ".R....", "YYY...", "YYYY..", "Y.Y.Y."],
    mug: [".S.S..", "..S...", "......", "AAAA..", "AAAAAA", "AAAA.A", "AAAA.."],
    magnet: ["G...G.", "A...A.", "A...A.", "A...A.", "A...A.", ".AAA..", "......"],
    pad: ["......", "......", ".GGGG.", "GSGGAG", "GGGGGG", ".G..G.", "......"],
    wand: ["....Y.", "...Y.Y", "..R.Y.", ".R....", "R.....", "......", "......"],
    stamp: ["..R...", "..R...", ".RRR..", "GGGGG.", "GGGGG.", "......", "......"],
    stamp2: ["......", "......", "..R...", "..R...", ".RRR..", "GGGGG.", "GGGGG."],
    can: ["......", ".GG..G", "GGGGG.", "GGGG..", "GGGG..", "GGGG..", "......"],
    vac: ["R.....", ".R....", "..R...", "...R..", "....R.", "..GGGG", "..GGGG"],
    crank: [".GG...", ".GG...", "..R...", "..RRR.", "....GG", "....GG", "......"],
    crank2: ["......", "....GG", "....GG", "..RRR.", "..R...", ".GG...", ".GG..."],
    katana: [".....S", "....S.", "...S..", "..S...", ".R....", "R.....", "......"],
    cannon: ["......", ".GGGGS", "GGGGGS", ".GGGGS", ".RR...", ".R....", "......"],
    mic: [".GG...", "GGGG..", "GGGG..", ".GG...", "..R...", "..R...", "..R..."]
  };
  var EMOTES = {
    heart: [".#.#.", "#####", "#####", ".###.", "..#.."],
    bang: ["..#..", "..#..", "..#..", ".....", "..#.."],
    q: [".###.", "#...#", "..##.", ".....", "..#.."],
    z: ["#####", "...#.", "..#..", ".#...", "#####"],
    note: ["..###", "..#.#", "..#..", "###..", "##..."],
    check: ["....#", "...#.", "#.#..", ".#...", "....."]
  };
  function compose(s) {
    const g = Array.from({ length: GH }, () => Array(GW).fill("."));
    const put = (x, y, c) => {
      if (x >= 0 && y >= 0 && x < GW && y < GH && c !== ".") g[y][x] = c;
    };
    BODY.forEach((r2, y) => [...r2].forEach((c, x) => put(BX + x, BY + y, c)));
    FEET[s.feet].forEach((r2, y) => [...r2].forEach((c, x) => put(BX + x, BY + 10 + y, c)));
    for (const ex of [3, 8]) {
      const hole = (dx, dy) => put(BX + ex + dx, BY + 3 + dy, "W");
      const dot = (dx, dy) => put(BX + ex + dx, BY + 3 + dy, "#");
      if (s.eyes === "open") {
        for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) hole(x, y);
        dot(s.look[0], s.look[1]);
        dot(s.look[0], s.look[1] + 1);
      }
      if (s.eyes === "wide") {
        for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) hole(x, y);
        dot(1, 1);
      }
      if (s.eyes === "blink" || s.eyes === "closed") {
        hole(0, 2);
        hole(1, 2);
        hole(2, 2);
      }
      if (s.eyes === "happy") {
        hole(1, 0);
        hole(0, 1);
        hole(2, 1);
      }
      if (s.eyes === "squint") {
        if (ex === 3) {
          hole(0, 0);
          hole(1, 1);
          hole(0, 2);
        } else {
          hole(2, 0);
          hole(1, 1);
          hole(2, 2);
        }
      }
    }
    if (s.ninja) {
      for (let y = 3; y <= 5; y++) for (let x = 0; x < 14; x++) if (g[BY + y][BX + x] !== ".") g[BY + y][BX + x] = "N";
      put(BX + 4, BY + 4, "#");
      put(BX + 9, BY + 4, "#");
      put(BX - 1, BY + 3, "N");
      put(BX - 2, BY + 2, "N");
      put(BX - 1, BY + 5, "N");
      put(BX - 2, BY + 6, "N");
    }
    if (s.mouth) {
      put(BX + 6, BY + 7, "W");
      put(BX + 7, BY + 7, "W");
    }
    if (s.cap !== "off") {
      const rows = s.cap === "back" ? CAP_BACK : s.cap === "hard" ? HARD : CAP;
      const lift = s.cap === "tip" ? 2 : 0;
      rows.forEach((r2, y) => [...r2].forEach((c, x) => put(BX + x, BY - 3 + y - lift, c)));
    }
    if (s.pencil) {
      put(0, BY + 1, "#");
      put(1, BY + 1, "Y");
      put(2, BY + 1, "Y");
      put(3, BY + 1, "Y");
      put(1, BY + 2, "Y");
      put(2, BY + 2, "Y");
    }
    if (s.sweat === 1) {
      put(BX + 14, BY + 1, "S");
      put(BX + 14, BY + 2, "S");
    }
    if (s.sweat === 2) {
      put(BX + 15, BY + 3, "S");
      put(BX + 15, BY + 4, "S");
      put(BX - 1, BY + 5, "S");
    }
    if (s.tool) TOOLS[s.tool].forEach((r2, y) => [...r2].forEach((c, x) => put(16 + x, BY + 3 + y, c)));
    if (s.emote) EMOTES[s.emote].forEach((r2, y) => [...r2].forEach((c, x) => put(16 + x, y, c === "#" ? "A" : ".")));
    return g;
  }

  // film/src/gemini.ts
  var BLUE = [49, 134, 255];
  var RED = [252, 65, 61];
  var YELLOW = [251, 188, 4];
  var GREEN = [0, 185, 92];
  var ramp = (x) => {
    const t = Math.min(1, Math.max(0, (x - 0.28) / 0.5));
    return t * t * (3 - 2 * t);
  };
  function geminiColor(u, v) {
    let c = BLUE;
    const mix = (to, t) => c = c.map((p, i) => p + (to[i] - p) * t);
    mix(YELLOW, ramp(-u));
    mix(GREEN, ramp(v));
    mix(RED, ramp(-v));
    return `rgb(${c.map(Math.round).join(",")})`;
  }

  // film/src/agent.ts
  var N = 23;
  var C = 11;
  function head(kind, dx, dy) {
    const r2 = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (kind === "claude") {
      if (r2 <= 6.2) return "#D97757";
      const step = Math.PI / 6, near = Math.abs(a - Math.round(a / step) * step);
      return r2 <= 10.6 && near * r2 <= 0.85 ? "#D97757" : null;
    }
    if (kind === "codex") {
      if (r2 <= 5.4) return "#ECECE8";
      for (let k = 0; k < 6; k++) {
        const t = k * Math.PI / 3 + Math.PI / 6;
        if (Math.hypot(dx - 6 * Math.cos(t), dy - 6 * Math.sin(t)) <= 4.1) return k % 2 ? "#D4D4CF" : "#ECECE8";
      }
      return null;
    }
    const inStar = Math.pow(Math.abs(dx), 0.62) + Math.pow(Math.abs(dy), 0.62) <= Math.pow(11, 0.62);
    if (!inStar && r2 > 5.6) return null;
    return geminiColor(dx / 11, dy / 11);
  }
  function agentCells(mood, kind = "claude") {
    const cell = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_2, x) => head(kind, x - C, y - C)));
    const put = (x, y, c) => {
      if (cell[C + y]?.[C + x] !== void 0) cell[C + y][C + x] = c;
    };
    const W = "#FFFFFF", K = "#141414";
    for (const s of [-1, 1]) {
      const ex = s < 0 ? -4 : 2;
      const box2 = (rows) => rows.forEach((y) => [0, 1, 2].forEach((x) => put(ex + x, y, W)));
      if (mood === "neutral") {
        box2([-3, -2, -1]);
        put(ex + 1, -2, K);
        put(ex + 1, -1, K);
      }
      if (mood === "happy") {
        put(ex + 1, -3, K);
        put(ex, -2, K);
        put(ex + 2, -2, K);
      }
      if (mood === "smug") {
        box2([-2, -1]);
        put(ex + (s < 0 ? 2 : 2), -1, K);
        [0, 1, 2].forEach((x) => put(ex + x, -3, K));
      }
      if (mood === "stressed") {
        box2([-4, -3, -2, -1]);
        put(ex + 1, -2, K);
      }
      if (mood === "annoyed") {
        [0, 1, 2].forEach((x) => {
          put(ex + x, -2, K);
          put(ex + x, -1, W);
        });
        put(ex + (s < 0 ? 2 : 0), -3, K);
        put(ex + 1, -1, K);
      }
      if (mood === "sad") {
        box2([-2, -1]);
        put(ex + 1, -1, K);
        put(ex + (s < 0 ? 0 : 2), -3, K);
        put(ex + 1, -3, K);
        put(ex + (s < 0 ? 2 : 0), -4, K);
      }
      if (mood === "shock") {
        box2([-4, -3, -2, -1]);
        put(ex + 1, -3, K);
        put(ex + 1, -2, K);
      }
    }
    const row = (y, a, b) => {
      for (let x = a; x <= b; x++) put(x, y, K);
    };
    if (mood === "neutral") row(2, -2, 1);
    if (mood === "happy") {
      row(2, -3, 2);
      row(3, -2, 1);
      put(-3, 1, K);
      put(2, 1, K);
    }
    if (mood === "smug") {
      row(2, -1, 3);
      put(3, 1, K);
    }
    if (mood === "stressed") {
      for (let x = -3; x <= 2; x++) put(x, x % 2 ? 2 : 3, K);
      put(5, -4, "#7DD3FC");
      put(5, -3, "#7DD3FC");
      put(6, -3, "#7DD3FC");
    }
    if (mood === "annoyed") row(3, -2, 1);
    if (mood === "sad") {
      row(2, -2, 1);
      put(-3, 3, K);
      put(2, 3, K);
      put(5, 0, "#7DD3FC");
      put(5, 1, "#7DD3FC");
    }
    if (mood === "shock") {
      row(2, -1, 0);
      row(3, -1, 0);
      row(4, -1, 0);
    }
    return cell;
  }

  // film/src/wordmark.ts
  var G = {
    c: { w: 4, top: 2, rows: ["####", "#...", "#...", "#...", "####"] },
    r: { w: 4, top: 2, rows: ["####", "#...", "#...", "#...", "#..."] },
    a: { w: 4, top: 2, rows: ["####", "...#", "####", "#..#", "####"] },
    w: { w: 5, top: 2, rows: ["#...#", "#...#", "#.#.#", "#.#.#", "#####"] },
    l: { w: 1, top: 0, rows: ["#", "#", "#", "#", "#", "#", "#"] },
    "8": { w: 4, top: 0, rows: ["####", "#..#", "#..#", "####", "#..#", "#..#", "####"] },
    "2": { w: 4, top: 0, rows: ["####", "...#", "...#", "####", "#...", "#...", "####"] }
  };
  function wordCells(text = "crawl82") {
    const cells = [];
    let x = 0;
    for (const ch of text) {
      const g = G[ch];
      if (!g) {
        x += 3;
        continue;
      }
      g.rows.forEach((row, ry) => [...row].forEach((c, rx) => {
        if (c === "#") cells.push({ x: x + rx, y: g.top + ry });
      }));
      x += g.w + 1;
    }
    return { cells, w: x - 1, h: 7 };
  }

  // film/src/findart.ts
  var I = "#F2F2EF";
  var D = "#8F8F8A";
  var L = "#3A3A36";
  var P = "#FD47A3";
  var Y = "#F2C14E";
  var B = "#6E8BFF";
  var G2 = "#00D492";
  var r = (x, y, w, h, c, cls = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${cls ? ` class="${cls}"` : ""}/>`;
  var box = (x, y, w, h, c) => r(x, y, w, 1, c) + r(x, y + h - 1, w, 1, c) + r(x, y + 1, 1, h - 2, c) + r(x + w - 1, y + 1, 1, h - 2, c);
  var page = (x, y, w, h, c, widths = [0.9, 0.6, 0.8, 0.5, 0.7], lc = L) => box(x, y, w, h, c) + widths.map((f, i) => y + 3 + i * 3 < y + h - 2 ? r(x + 2, y + 3 + i * 3, Math.max(1, Math.round((w - 4) * f)), 1, lc) : "").join("");
  var dots = (pts, c, cls = "") => pts.map(([x, y]) => r(x, y, 1, 1, c, cls)).join("");
  var cross = (x, y, c) => dots([[x, y], [x + 2, y], [x + 1, y + 1], [x, y + 2], [x + 2, y + 2]], c);
  var check = (x, y, c) => dots([[x, y + 2], [x + 1, y + 3], [x + 2, y + 2], [x + 3, y + 1], [x + 4, y]], c);
  var ART = {
    template: () => {
      let s = page(4, 8, 24, 32, I, [0, 0.6, 0.8, 0.5, 0.7, 0.6, 0.8, 0.4]) + r(6, 11, 20, 2, P, "hot");
      s += dots([[30, 24], [32, 24], [34, 24], [36, 24]], D) + dots([[35, 23], [35, 25]], D);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        const x = 40 + i * 9, y = 4 + j * 10;
        s += box(x, y, 7, 8, L) + r(x + 1, y + 1, 5, 1, P, "hot") + r(x + 1, y + 3, 4, 1, L) + r(x + 1, y + 5, 3, 1, L);
      }
      return s;
    },
    cannibal: () => {
      let s = box(30, 3, 36, 7, I) + r(33, 6, 18, 1, Y) + box(58, 5, 3, 3, I) + r(61, 8, 1, 1, I);
      s += dots([[34, 12], [31, 14], [28, 16], [25, 18]], D) + dots([[62, 12], [65, 14], [68, 16], [71, 18]], D);
      s += page(10, 20, 24, 24, I) + page(62, 20, 24, 24, I);
      s += dots([[36, 31], [38, 31], [40, 29], [42, 29], [44, 31], [46, 33], [48, 33], [50, 31], [52, 29], [54, 29], [56, 31], [58, 31]].flatMap(([x, y]) => [[x, y], [x + 1, y]]), P, "hot");
      return s;
    },
    zombie: () => {
      let s = r(4, 43, 88, 1, L);
      const stone = (x, y, w, h) => r(x + 2, y, w - 4, 1, D) + r(x + 1, y + 1, 1, 1, D) + r(x + w - 2, y + 1, 1, 1, D) + r(x, y + 2, 1, h - 2, D) + r(x + w - 1, y + 2, 1, h - 2, D) + r(x + w / 2 - 1, y + 5, 2, 8, L) + r(x + w / 2 - 3, y + 7, 6, 2, L);
      s += stone(8, 20, 16, 23) + stone(76, 26, 12, 17);
      s += page(38, 6, 24, 32, G2, [], G2) + cross(43, 12, I) + cross(52, 12, I) + dots([[43, 22], [44, 21], [45, 22], [46, 21], [47, 22], [48, 21], [49, 22], [50, 21], [51, 22], [52, 21], [53, 22], [54, 21]], I);
      s += r(62, 16, 9, 2, G2, "arm") + r(62, 23, 9, 2, G2, "arm") + r(42, 38, 3, 5, G2) + r(54, 38, 3, 5, G2);
      return s;
    },
    preview: () => {
      let s = r(6, 35, 84, 2, I) + r(12, 33, 6, 6, I) + r(30, 33, 6, 6, I) + r(80, 33, 6, 6, I);
      s += r(32, 14, 2, 19, B) + r(32, 13, 24, 2, B) + r(30, 11, 6, 6, B) + r(44, 11, 6, 6, B);
      s += dots([[68, 15], [70, 17], [72, 19], [74, 21], [76, 23], [78, 25], [80, 27], [81, 29], [82, 31]], D);
      s += r(56, 8, 11, 11, P, "hot") + dots([[59, 11], [63, 11], [60, 12], [62, 12], [61, 13], [60, 14], [62, 14], [59, 15], [63, 15]], "#0A0A0A");
      return s;
    },
    js: () => {
      let s = page(8, 6, 32, 36, P, [0.5, 0.3], P) + dots([[21, 24], [23, 24], [25, 24], [27, 24], [21, 30], [27, 30], [21, 27], [27, 27]], L);
      s += r(45, 21, 6, 1, D) + r(45, 25, 6, 1, D) + dots([[49, 19], [48, 20], [48, 22], [47, 23], [47, 24], [46, 26], [46, 27]], D);
      s += page(56, 6, 32, 36, I, [0.9, 0.6, 0.8, 0.5, 0.9, 0.7, 0.8, 0.4, 0.7, 0.6]) + r(58, 12, 9, 1, B) + r(58, 21, 12, 1, B) + r(58, 30, 7, 1, B) + r(70, 27, 8, 1, B);
      return s;
    },
    ctr: () => {
      let s = "";
      for (let j = 0; j < 9; j++) for (let i = 0; i < 21; i++) s += r(4 + i * 3, 6 + j * 4, 1, 1, (i * 7 + j * 3) % 11 === 0 ? D : L);
      s += r(74, 8, 2, 14, P, "hot") + dots([[76, 10], [77, 11], [78, 12], [79, 13], [80, 14], [81, 15], [82, 16], [83, 17]].flatMap(([x, y]) => [[x, y], [x, y + 1]]), P, "hot") + r(76, 18, 3, 2, P, "hot") + r(78, 20, 2, 4, P, "hot") + r(80, 18, 4, 1, P, "hot");
      s += r(76, 12, 1, 6, P, "hot") + r(77, 13, 1, 5, P, "hot") + r(78, 14, 1, 4, P, "hot") + r(79, 15, 1, 3, P, "hot") + r(80, 16, 1, 2, P, "hot");
      s += r(76, 34, 3, 3, P, "hot") + dots([[72, 31], [82, 31], [72, 39], [82, 39], [77, 29], [77, 41], [70, 35], [84, 35]], Y);
      return s;
    },
    angle: () => {
      let s = "";
      for (let j = 0; j < 6; j++) {
        const y = 3 + j * 7, mine = j === 3;
        s += r(14, y + 2, 2, 1, mine ? P : L);
        if (mine) s += r(20, y, 6, 6, P, "hot") + r(29, y + 1, 30, 1, P) + r(29, y + 4, 18, 1, P);
        else s += box(21, y, 4, 6, D) + r(29, y + 1, [40, 46, 34, 0, 44, 38][j], 1, L) + r(29, y + 4, [30, 22, 28, 0, 20, 30][j], 1, L);
      }
      return s;
    },
    dupes: () => {
      const w = [0.9, 0.6, 0.8, 0.5, 0.9, 0.7, 0.8, 0.4, 0.7];
      let s = page(10, 6, 30, 36, I, w) + page(56, 6, 30, 36, B, w, B);
      for (const y of [20, 26]) s += dots([[44, y + 1], [45, y], [46, y], [47, y + 1], [48, y + 2], [49, y + 2], [50, y + 1], [51, y]], P, "hot");
      return s;
    },
    schema: () => {
      const brace = (x, d) => r(x, 6, 2, 14, I) + r(x + d * 2, 4, 3, 2, I) + r(x - d * 2, 20, 2, 4, I) + r(x - d * 3, 22, 1, 2, I) + r(x, 24, 2, 16, I) + r(x + d * 2, 40, 3, 2, I);
      let s = brace(22, 1) + brace(72, -1);
      [10, 21, 32].forEach((y, i) => {
        s += r(32, y + 1, 8, 2, D) + r(43, y + 1, [14, 10, 12][i], 2, L) + (i < 2 ? check(61, y, G2) : `<g class="hot">${cross(62, y, P)}</g>`);
      });
      return s;
    },
    scripts: () => {
      let s = box(8, 14, 80, 16, I) + r(10, 16, 22, 12, I);
      for (let y = 16; y < 28; y++) for (let x = 34; x < 86; x++) if ((x + y) % 2 === 0 && (x * 5 + y * 3) % 7 !== 0) s += r(x, y, 1, 1, L);
      s += dots([[32, 10], [32, 12], [32, 31], [32, 33], [32, 35]], P) + r(32, 14, 1, 16, P);
      s += dots([[44, 33], [58, 35], [70, 33], [50, 38], [64, 40], [78, 37], [56, 43], [72, 44], [84, 41], [40, 41]], Y, "fall");
      return s;
    },
    links: () => {
      let s = page(6, 6, 32, 36, I, [0.9, 0.6, 0.8, 0, 0.9, 0.7, 0.8, 0.4, 0.7]) + r(8, 18, 6, 1, L) + r(15, 18, 14, 1, P, "hot") + r(15, 20, 14, 1, P);
      s += r(31, 18, 22, 1, B) + r(52, 18, 1, 8, B) + r(53, 25, 5, 1, B) + dots([[56, 23], [57, 24], [56, 27], [57, 26]], B);
      s += page(60, 12, 28, 30, B, [0.8, 0.6, 0.9, 0.5, 0.7, 0.6]);
      return s;
    },
    ai: () => {
      let s = box(6, 5, 52, 28, I) + dots([[12, 33], [12, 34], [11, 35], [10, 36], [13, 33], [14, 33], [13, 34]], I);
      s += r(10, 10, 30, 1, L) + r(42, 9, 4, 3, B) + r(10, 16, 38, 1, L) + r(10, 22, 22, 1, L) + r(34, 21, 4, 3, Y) + r(40, 22, 10, 1, L) + r(10, 27, 16, 1, L);
      s += r(66, 5, 24, 9, B) + r(68, 8, 14, 1, "#121211") + r(66, 17, 24, 9, Y) + r(68, 20, 10, 1, "#121211");
      for (let x = 66; x < 90; x += 2) s += r(x, 29, 1, 1, P, "hot") + r(x, 37, 1, 1, P, "hot");
      for (let y = 31; y < 37; y += 2) s += r(66, y, 1, 1, P, "hot") + r(89, y, 1, 1, P, "hot");
      return s;
    }
  };
  function more() {
    let s = "";
    const C2 = [P, Y, B, G2];
    for (let j = 0; j < 6; j++) for (let i = 0; i < 25; i++) {
      const n = i * 7 + j * 13, lit = n % 9 === 0;
      s += `<rect x="${i * 4}" y="${j * 4}" width="3" height="3" fill="${lit ? C2[(i + j) % 4] : L}" class="t" style="--d:${n * 137 % 5e3}ms"/>`;
    }
    return s;
  }
  return __toCommonJS(index_exports);
})();
