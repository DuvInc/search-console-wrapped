// The soundtrack: the score, plus a small synthesized sound on every cue the film placed (a slam, a card, a key).
// No samples: each sound is a few lines of math, seeded, so the same film always sounds the same.

export const SR = 48000;

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The synthesizer, with its own seeded noise. */
export function synth(seed = 82) {
  const rnd = mulberry32(seed);
  const gauss = () => { const u = 1 - rnd(), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const N = (dur) => Math.max(1, Math.round(dur * SR));
  const env = (n, a = 0.002, d = 0.05) => Float32Array.from({ length: n }, (_, i) => { const t = i / SR; return Math.min(1, t / Math.max(a, 1e-4)) * Math.exp(-t / d); });
  // a 2nd-order high-pass at lo, then a 2nd-order low-pass at hi (RBJ biquads, Q = 0.707): a band
  const biquad = (x, type, f) => {
    const w = (2 * Math.PI * f) / SR, cs = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2);
    const b = type === 'lp' ? [(1 - cs) / 2, 1 - cs, (1 - cs) / 2] : [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2];
    const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = (b[0] * x[i] + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  };
  const mul = (x, k) => x.map((v) => v * k);
  const tone = (f0, f1, dur, d, kind = 'sine') => {
    const n = N(dur), e = env(n, 0.002, d || dur / 3), out = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const f = f0 * Math.pow(f1 / f0, n > 1 ? i / (n - 1) : 0);
      ph += (2 * Math.PI * f) / SR;
      out[i] = (kind === 'sine' ? Math.sin(ph) : Math.sign(Math.sin(ph)) * 0.5) * e[i];
    }
    return out;
  };
  const noise = (dur, lo, hi, d) => {
    const n = N(dur), x = Float32Array.from({ length: n }, gauss);
    const y = biquad(biquad(x, 'hp', lo), 'lp', Math.min(hi, SR * 0.45)), e = env(n, 0.001, d || dur / 3);
    return y.map((v, i) => v * e[i]);
  };
  const mx = (...xs) => { const out = new Float32Array(Math.max(...xs.map((x) => x.length))); for (const x of xs) x.forEach((v, i) => { out[i] += v; }); return out; };
  const clicks = (k, gap, lo, hi, dur = 0.012) => {
    const out = new Float32Array(N(k * gap + 0.05));
    for (let i = 0; i < k; i++) { const c = noise(dur, lo, hi, dur / 3), j = Math.round(i * gap * SR), g = 0.7 + 0.3 * rnd(); c.forEach((v, q) => { if (j + q < out.length) out[j + q] += v * g; }); }
    return out;
  };
  const SOUNDS = {
    pop: () => mx(mul(tone(950, 480, 0.07, 0.03), 0.8), mul(noise(0.01, 2000, 6000), 0.3)),
    print: () => mul(clicks(3, 0.05, 2500, 7000), 0.5),
    key: () => mul(noise(0.018, 1800, 5000, 0.006), 0.9),
    space: () => mul(noise(0.025, 900, 3000, 0.009), 0.9),
    enter: () => mx(noise(0.03, 600, 2500, 0.012), mul(tone(300, 200, 0.05, 0.02), 0.3)),
    thud: () => mx(mul(tone(90, 45, 0.25, 0.08), 1.2), mul(noise(0.05, 200, 1200), 0.3)),
    burst: () => mx(mul(noise(0.5, 800, 9000, 0.15), 0.6), mul(tone(500, 1500, 0.25, 0.1), 0.3)),
    hit: () => mx(mul(tone(110, 50, 0.4, 0.12), 0.9), mul(noise(0.08, 2000, 9000, 0.03), 0.35)),
    tick: () => mul(noise(0.008, 3000, 8000, 0.003), 0.7),
    card: () => mul(noise(0.18, 500, 4000, 0.06), 0.7),
    stamp: () => mx(mul(tone(120, 55, 0.25, 0.07), 1.2), mul(noise(0.06, 500, 3000, 0.02), 0.8)),
    whoosh: () => mul(noise(0.35, 400, 5000, 0.14), 0.6),
    tap: () => mx(mul(noise(0.02, 900, 2600, 0.008), 0.8), mul(tone(700, 500, 0.04, 0.015), 0.2)),
  };
  return { SOUNDS, tone, noise };
}

/**
 * Mixes the score (interleaved stereo float, 48 kHz) and the cues into one interleaved stereo buffer of `total` s.
 * @param {Float32Array} score
 * @param {{t: number, kind: string, gain?: number, pan?: number}[]} cues
 */
export function mix(score, cues, total, { seed = 82 } = {}) {
  const n = Math.round(total * SR), out = new Float32Array(n * 2);
  let peak = 0;
  for (let i = 0; i < Math.min(score.length, n * 2); i++) peak = Math.max(peak, Math.abs(score[i]));
  const k = 0.55 / (peak || 1);
  for (let i = 0; i < Math.min(score.length, n * 2); i++) out[i] = score[i] * k;
  const { SOUNDS } = synth(seed);
  for (const c of cues) {
    const f = SOUNDS[c.kind];
    if (!f) continue;
    const x = f(), g = (c.gain ?? 1) * 0.32, a = ((c.pan ?? 0) + 1) * Math.PI / 4;
    const L = Math.cos(a) * 1.41 * g, R = Math.sin(a) * 1.41 * g, i0 = Math.round(c.t * SR);
    for (let j = 0; j < x.length && i0 + j < n; j++) { out[(i0 + j) * 2] += x[j] * L; out[(i0 + j) * 2 + 1] += x[j] * R; }
  }
  // a short fade on the last 0.4 s, so the cut never clicks
  const f = Math.round(0.4 * SR);
  for (let i = n - f; i < n; i++) { const g = (n - i) / f; out[i * 2] *= g; out[i * 2 + 1] *= g; }
  let p2 = 0;
  for (const v of out) p2 = Math.max(p2, Math.abs(v));
  if (p2 > 0.98) for (let i = 0; i < out.length; i++) out[i] *= 0.98 / p2;
  return out;
}
