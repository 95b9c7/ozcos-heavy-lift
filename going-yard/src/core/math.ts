export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

const fract = (v: number) => v - Math.floor(v);
const lattice = (x: number, y: number) =>
  fract(Math.sin((x % 4096) * 127.1 + (y % 4096) * 311.7) * 43758.5453);

/** Smooth 2D value noise in 0..1. */
export function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(lattice(ix, iy), lattice(ix + 1, iy), ux),
    lerp(lattice(ix, iy + 1), lattice(ix + 1, iy + 1), ux),
    uy,
  );
}
