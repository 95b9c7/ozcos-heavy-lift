import { BIOMES } from "../config/biomes";
import { clamp, smooth } from "../core/math";

/**
 * World position <-> feet.
 *
 * The ball always moves through a bounded "scene" (a few thousand units), which keeps physics stable
 * and flights short. Feet are read off a smooth monotonic curve: true scale to 2,000 ft, then
 * exponential, so each environment is a similar stretch of scenery but far more feet.
 */
const FT_PER_UNIT = 3.28084;
const LINEAR_END = 2000 / FT_PER_UNIT;

export const BIOME_START: number[] = [];
{
  let x = 0;
  for (const b of BIOMES) {
    BIOME_START.push(b.ft <= 2000 ? b.ft / FT_PER_UNIT : x);
    x = BIOME_START[BIOME_START.length - 1] + b.len;
  }
}

// Monotone cubic (Fritsch-Carlson) through ln(feet) at each environment boundary past the knee.
const first = BIOMES.findIndex((b) => b.ft === 2000);
const X = BIOME_START.slice(first);
const Y = BIOMES.slice(first).map((b) => Math.log(b.ft));
const S = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i]));
const M = X.map((_, i) => {
  if (i === 0) return 1 / LINEAR_END;
  if (i === X.length - 1) return 0.0006;
  return (2 * S[i - 1] * S[i]) / (S[i - 1] + S[i]);
});

export function feetAt(x: number): number {
  if (x <= LINEAR_END) return Math.max(0, x) * FT_PER_UNIT;
  const last = X.length - 1;
  if (x >= X[last]) return Math.exp(Y[last] + M[last] * (x - X[last]));
  let i = 0;
  while (x >= X[i + 1]) i++;
  const h = X[i + 1] - X[i];
  const t = (x - X[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return Math.exp(
    (2 * t3 - 3 * t2 + 1) * Y[i] +
      (t3 - 2 * t2 + t) * h * M[i] +
      (-2 * t3 + 3 * t2) * Y[i + 1] +
      (t3 - t2) * h * M[i + 1],
  );
}

export function xAtFeet(ft: number): number {
  let lo = 0;
  let hi = 1000;
  while (feetAt(hi) < ft && hi < 1e6) hi *= 2;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (feetAt(mid) < ft) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Displayed speed: feet covered per second on the curve, in mph. */
export const mphAt = (x: number, speed: number) =>
  ((feetAt(x + 0.5) - feetAt(Math.max(0, x - 0.5))) / Math.min(1, x + 0.5)) * speed * 0.681818;

export function biomeIndexAt(x: number): number {
  let i = BIOME_START.length - 1;
  while (i > 0 && x < BIOME_START[i]) i--;
  return i;
}

export interface BiomeMix {
  a: number;
  b: number;
  /** 0 = all a, 1 = all b. */
  t: number;
}
/** Cross-fade either side of every boundary, so there is never a hard cut. */
export function biomeMix(x: number, out: BiomeMix = { a: 0, b: 0, t: 0 }): BiomeMix {
  const i = biomeIndexAt(x);
  const width = (j: number) => clamp(BIOMES[j].len * 0.22, 14, 90);
  const next = i + 1 < BIOMES.length ? BIOME_START[i + 1] : Infinity;
  if (i + 1 < BIOMES.length && next - x < width(i)) {
    out.a = i;
    out.b = i + 1;
    out.t = smooth(next - width(i), next + width(i), x);
  } else if (i > 0 && x - BIOME_START[i] < width(i - 1)) {
    out.a = i - 1;
    out.b = i;
    out.t = smooth(BIOME_START[i] - width(i - 1), BIOME_START[i] + width(i - 1), x);
  } else {
    out.a = out.b = i;
    out.t = 0;
  }
  return out;
}
