import { BIOMES } from "../config/biomes";
import { lerp, noise2, smooth } from "../core/math";
import { type BiomeMix, biomeMix } from "./distance";

const mix: BiomeMix = { a: 0, b: 0, t: 0 };

function relief(i: number, x: number, z: number): number {
  const b = BIOMES[i];
  let h = 0;
  if (b.roll) h += (noise2(x * 0.017 + i * 9, z * 0.012 + 40) - 0.5) * 2 * b.roll;
  if (b.edge) {
    const away = smooth(16, 150, Math.abs(z));
    if (away > 0) {
      const ridge = 1 - Math.abs(noise2(x * 0.011 + i * 31, z * 0.013 + 7) * 2 - 1);
      const detail = noise2(x * 0.05, z * 0.05);
      h += away * b.edge * (0.25 + ridge * 0.75 + detail * 0.22);
    }
  }
  return h;
}

/** Ground height. Shared by physics and the terrain mesh, so they can never disagree. */
export function groundY(x: number, z: number): number {
  biomeMix(x, mix);
  const { a, b, t } = mix;
  const ha = relief(a, x, z);
  return a === b ? ha : lerp(ha, relief(b, x, z), t);
}
