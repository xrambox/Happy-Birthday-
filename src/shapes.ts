/** Pure geometry: where the 25 stars sit, scattered and as a heart. */

export interface Pt {
  x: number;
  y: number;
}

export const N = 25;

/** Small seeded PRNG so the sky is the same every time she opens it. */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Classic heart curve, normalised to x ∈ [-1, 1], y ∈ [-0.91, 0.91], y up. */
function heartAt(t: number): Pt {
  const s = Math.sin(t);
  return {
    x: s * s * s,
    y: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16,
  };
}

/** `segments` points from t0 (inclusive) towards t1 (exclusive), evenly spaced by arc length. */
function resample(t0: number, t1: number, segments: number): Pt[] {
  const M = 600;
  const dense: Pt[] = [];
  const cum: number[] = [0];
  for (let i = 0; i <= M; i++) {
    dense.push(heartAt(t0 + ((t1 - t0) * i) / M));
    if (i > 0) cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
  }
  const total = cum[M];
  const out: Pt[] = [];
  let j = 0;
  for (let k = 0; k < segments; k++) {
    const target = (total * k) / segments;
    while (j < M - 1 && cum[j + 1] < target) j++;
    const span = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / span;
    out.push({
      x: dense[j].x + (dense[j + 1].x - dense[j].x) * f,
      y: dense[j].y + (dense[j + 1].y - dense[j].y) * f,
    });
  }
  return out;
}

/**
 * 25 points around a heart, in drawing order. Star 0 is the bottom tip and
 * star 13 is the notch at the top, so both sharp corners get a star.
 */
export function heartPoints(): Pt[] {
  const left = resample(Math.PI, 2 * Math.PI, 13); // tip, up the left side
  const right = resample(0, Math.PI, 12); // notch, down the right side
  const pts = [...left, ...right];
  // The true curve has a deep, narrow notch. Lift it a little so it reads cleanly as stars.
  pts[13] = { x: 0, y: pts[13].y + ((pts[12].y + pts[14].y) / 2 - pts[13].y) * 0.45 };
  return pts;
}

/**
 * 25 well-spread points in the unit square, ordered so each star is a short
 * hop from the previous one. `aspect` is width / height of the area they
 * will fill, so spacing is even on screen.
 */
export function scatterPoints(aspect: number): Pt[] {
  const dist = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  let best: Pt[] = [];
  let bestScore = Infinity;

  for (let seed = 1; seed <= 24; seed++) {
    const rnd = mulberry32(seed * 7919);

    // Mitchell's best-candidate sampling: blue-noise spread, no clumps.
    const pts: Pt[] = [];
    for (let i = 0; i < N; i++) {
      let pick: Pt = { x: rnd(), y: rnd() };
      let pickD = -1;
      for (let k = 0; k < 40; k++) {
        const c = { x: rnd(), y: rnd() };
        let d = Infinity;
        for (const p of pts) d = Math.min(d, dist(p, c));
        if (d > pickD) {
          pickD = d;
          pick = c;
        }
      }
      pts.push(pick);
    }

    // Order them as a walk: start near the middle, then hop to a near neighbour.
    const centre = { x: 0.5, y: 0.5 };
    const rest = pts.slice().sort((a, b) => dist(a, centre) - dist(b, centre));
    const path: Pt[] = [rest.shift()!];
    let longest = 0;
    while (rest.length) {
      const cur = path[path.length - 1];
      rest.sort((a, b) => dist(a, cur) - dist(b, cur));
      const idx = rest.length > 1 && rnd() < 0.25 ? 1 : 0;
      const next = rest.splice(idx, 1)[0];
      longest = Math.max(longest, dist(cur, next));
      path.push(next);
    }

    // Keep the walk whose longest hop is shortest: easiest to follow by eye.
    if (longest < bestScore) {
      bestScore = longest;
      best = path;
    }
  }
  return best;
}
