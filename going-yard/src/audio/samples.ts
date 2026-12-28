/**
 * The instruments, synthesized once into short buffers. Playing one is then two cheap audio nodes
 * instead of a dozen oscillators and filters, which matters while a phone is also drawing in 3D.
 */
export type SampleId =
  | "keys"
  | "bell"
  | "pluck"
  | "arp"
  | "pads"
  | "brass"
  | "kick"
  | "snare"
  | "ghost"
  | "hat"
  | "open"
  | "tom"
  | "conga"
  | "wood"
  | "shaker";
export interface Recipe {
  id: SampleId;
  /** Note it was made at. Other notes are the same buffer, sped up or slowed down. */
  base: number;
  rate: number;
  loop?: boolean;
  make: () => Float32Array<ArrayBuffer>[];
}

const RATE = 32_000;
const TAU = Math.PI * 2;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A small seeded noise source, so every device plays the same drums. */
function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}
/** Adds a decaying sine by recurrence: two multiplications a sample instead of a call to sin(). */
function partial(
  to: Float32Array,
  freq: number,
  amp: number,
  decay: number,
  rate = RATE,
  phase = 0,
): void {
  if (freq > rate * 0.45) return;
  const w = (TAU * freq) / rate;
  const d = decay === Infinity ? 1 : Math.exp(-1 / (decay * rate));
  const k = 2 * Math.cos(w) * d;
  const dd = d * d;
  let a = Math.sin(phase - w) / d;
  let b = Math.sin(phase);
  for (let i = 0; i < to.length; i++) {
    to[i] += b * amp;
    const c = k * b - dd * a;
    a = b;
    b = c;
  }
}
/** Softens the first moments and brings the end to silence, so nothing clicks. */
function shape(
  x: Float32Array<ArrayBuffer>,
  attack: number,
  release: number,
): Float32Array<ArrayBuffer> {
  const a = Math.max(1, Math.floor(attack * RATE));
  const r = Math.max(1, Math.floor(release * RATE));
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < r && i < x.length; i++) x[x.length - 1 - i] *= i / r;
  return x;
}
function level(x: Float32Array<ArrayBuffer>, peak: number): Float32Array<ArrayBuffer> {
  let top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  if (top) for (let i = 0; i < x.length; i++) x[i] *= peak / top;
  return x;
}
const buffer = (seconds: number, rate = RATE) => new Float32Array(Math.floor(seconds * rate));

/** Rhodes: a sine bent by another sine that fades, plus the short chime of the tine. */
function keys(base: number): Float32Array<ArrayBuffer>[] {
  const f = hz(base);
  const x = buffer(2.4);
  const decay = 1.05 * 2 ** ((60 - base) / 30);
  const w = (TAU * f) / RATE;
  const fall = Math.exp(-1 / (decay * RATE));
  const mellow = Math.exp(-1 / (0.32 * RATE));
  let amp = 1;
  let bend = 1.5 * 2 ** ((60 - base) / 36);
  for (let i = 0; i < x.length; i++) {
    x[i] = Math.sin(w * i + (bend + 0.16) * Math.sin(w * i)) * amp;
    amp *= fall;
    bend *= mellow;
  }
  partial(x, f * 7, 0.12, 0.09);
  partial(x, f * 2.003, 0.1, 0.5);
  return [level(shape(x, 0.003, 0.3), 0.8)];
}
function bell(base: number): Float32Array<ArrayBuffer>[] {
  const f = hz(base);
  const x = buffer(1.9);
  for (const [ratio, amp, decay] of [
    [1, 1, 0.75],
    [2.002, 0.4, 0.5],
    [2.76, 0.22, 0.28],
    [5.4, 0.1, 0.1],
  ])
    partial(x, f * ratio, amp, decay);
  return [level(shape(x, 0.003, 0.3), 0.7)];
}
/** A muted guitar string: a burst of noise running round a damped loop. */
function pluck(base: number): Float32Array<ArrayBuffer>[] {
  const x = buffer(0.5);
  const period = RATE / hz(base) - 0.5;
  const size = Math.floor(period);
  const part = period - size;
  const line = new Float32Array(size + 1);
  const rnd = noise(base);
  let soft = 0;
  for (let i = 0; i <= size; i++) line[i] = soft += (rnd() - soft) * 0.45;
  let last = 0;
  for (let i = 0, p = 0; i < x.length; i++) {
    const q = (p + 1) % line.length;
    const v = line[p] * part + line[q] * (1 - part);
    x[i] = v;
    line[p] = (v + last) * 0.5 * 0.975;
    last = v;
    p = q;
  }
  return [level(shape(x, 0.001, 0.2), 0.75)];
}
function arp(base: number): Float32Array<ArrayBuffer>[] {
  const f = hz(base);
  const x = buffer(0.7);
  partial(x, f, 1, 0.24);
  partial(x, f * 3, 0.14, 0.09);
  partial(x, f * 5, 0.05, 0.05);
  partial(x, f * 1.004, 0.35, 0.3);
  return [level(shape(x, 0.004, 0.2), 0.7)];
}
const PAD_RATE = 24_000;
/** Three soft, slightly detuned voices a side. Whole numbers of cycles, so the loop has no seam. */
function pads(base: number): Float32Array<ArrayBuffer>[] {
  const f = hz(base);
  return [-1, 1].map((side) => {
    const x = buffer(4, PAD_RATE);
    for (const [i, cents] of [-9 * side, 1.5 * side, 7 * side].entries())
      for (let h = 1; h <= 5; h++) {
        const exact = f * h * 2 ** (cents / 1200);
        partial(x, Math.round(exact * 4) / 4, 1 / h ** 1.7, Infinity, PAD_RATE, i * 2.1 + h * side);
      }
    return level(x, 0.6);
  });
}
/** Synth brass: a saw that opens up and settles. */
function brass(base: number): Float32Array<ArrayBuffer>[] {
  const f = hz(base);
  const x = buffer(1.7);
  for (let h = 1; h <= 11; h++) {
    partial(x, f * h, 1 / h ** 1.15, 1.5 / h ** 0.75);
    if (h <= 5) partial(x, f * h * 1.005, 0.5 / h ** 1.2, 1.4 / h ** 0.75);
  }
  return [level(shape(x, 0.022, 0.4), 0.7)];
}

/** Filtered noise with an exponential fall. `low` and `high` are cutoffs in hertz. */
function air(
  seconds: number,
  decay: number,
  high: number,
  low: number,
  seed: number,
): Float32Array<ArrayBuffer> {
  const x = buffer(seconds);
  const rnd = noise(seed);
  const a = 1 - Math.exp((-TAU * low) / RATE);
  const b = 1 - Math.exp((-TAU * high) / RATE);
  let l = 0;
  let h = 0;
  let h2 = 0;
  for (let i = 0; i < x.length; i++) {
    l += (rnd() - l) * a;
    h += (l - h) * b;
    h2 += (l - h - h2) * b;
    x[i] = (l - h - h2) * Math.exp(-i / (decay * RATE));
  }
  return x;
}
/** A sine that falls in pitch. */
function drop(
  x: Float32Array,
  from: number,
  to: number,
  speed: number,
  decay: number,
  amp: number,
): void {
  let phase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    phase += (TAU * (to + (from - to) * Math.exp(-t / speed))) / RATE;
    x[i] += Math.sin(phase) * Math.exp(-t / decay) * amp;
  }
}
const mix = (x: Float32Array<ArrayBuffer>, y: Float32Array, amp: number) => {
  for (let i = 0; i < x.length && i < y.length; i++) x[i] += y[i] * amp;
  return x;
};

const drum: Partial<Record<SampleId, () => Float32Array<ArrayBuffer>>> = {
  kick: () => {
    const x = buffer(0.32);
    drop(x, 230, 57, 0.032, 0.1, 1);
    drop(x, 460, 115, 0.03, 0.05, 0.3);
    mix(x, level(air(0.012, 0.004, 900, 5000, 3), 1), 0.35);
    return level(shape(x, 0.001, 0.08), 0.95);
  },
  snare: () => {
    const x = level(air(0.24, 0.062, 700, 7000, 5), 0.8);
    drop(x, 260, 185, 0.02, 0.055, 0.6);
    return level(shape(x, 0.001, 0.08), 0.8);
  },
  ghost: () => {
    const x = level(air(0.13, 0.03, 900, 5000, 8), 0.5);
    drop(x, 230, 190, 0.02, 0.03, 0.5);
    return level(shape(x, 0.001, 0.05), 0.42);
  },
  hat: () => level(shape(air(0.06, 0.014, 5200, 10500, 11), 0.001, 0.02), 0.4),
  open: () => level(shape(air(0.3, 0.08, 5000, 10000, 12), 0.001, 0.1), 0.36),
  tom: () => {
    const x = buffer(0.34);
    drop(x, 210, 118, 0.05, 0.12, 1);
    mix(x, level(air(0.02, 0.006, 500, 3000, 6), 1), 0.12);
    return level(shape(x, 0.001, 0.1), 0.8);
  },
  conga: () => {
    const x = buffer(0.22);
    drop(x, 330, 262, 0.012, 0.055, 1);
    partial(x, 412, 0.25, 0.03);
    mix(x, level(air(0.01, 0.003, 800, 4000, 9), 1), 0.2);
    return level(shape(x, 0.001, 0.06), 0.6);
  },
  wood: () => {
    const x = buffer(0.09);
    partial(x, 940, 1, 0.014);
    partial(x, 1510, 0.5, 0.009);
    return level(shape(x, 0.0008, 0.03), 0.4);
  },
  shaker: () => level(shape(air(0.08, 0.022, 3800, 8500, 14), 0.012, 0.03), 0.3),
};

const tuned = (
  id: SampleId,
  make: (base: number) => Float32Array<ArrayBuffer>[],
  bases: number[],
  rest: Partial<Recipe> = {},
): Recipe[] => bases.map((base) => ({ id, base, rate: RATE, make: () => make(base), ...rest }));

/** In the order they are needed: groove and keys first, colors that only appear in flight last. */
export const RECIPES: Recipe[] = [
  ...(Object.keys(drum) as SampleId[]).slice(0, 5).map((id) => ({
    id,
    base: 0,
    rate: RATE,
    make: () => [drum[id]!()],
  })),
  ...tuned("keys", keys, [60, 53, 67, 74, 81]),
  ...tuned("pads", pads, [64, 55, 72], { rate: PAD_RATE, loop: true }),
  ...tuned("bell", bell, [76, 88]),
  ...tuned("pluck", pluck, [62, 70, 78]),
  ...tuned("arp", arp, [62, 71, 80]),
  ...tuned("brass", brass, [62, 70, 78]),
  ...(Object.keys(drum) as SampleId[]).slice(5).map((id) => ({
    id,
    base: 0,
    rate: RATE,
    make: () => [drum[id]!()],
  })),
];
