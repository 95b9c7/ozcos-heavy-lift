import { describe, expect, it } from "vitest";
import { BIOMES } from "../src/config/biomes";
import { BIOME_START, biomeIndexAt, biomeMix, feetAt, mphAt, xAtFeet } from "../src/sim/distance";
import { groundY } from "../src/sim/terrain";

describe("distance curve", () => {
  it("always increases, without jumps", () => {
    let prev = feetAt(0);
    for (let x = 1; x < 14_000; x++) {
      const f = feetAt(x);
      expect(f).toBeGreaterThan(prev);
      if (x > 50) expect(f / prev).toBeLessThan(1.03);
      prev = f;
    }
  });
  it("puts every environment at its designed distance", () => {
    BIOMES.forEach((b, i) => {
      if (i) expect(feetAt(BIOME_START[i]) / b.ft).toBeCloseTo(1, 3);
      expect(biomeIndexAt(BIOME_START[i] + 0.01)).toBe(i);
    });
  });
  it("inverts", () => {
    for (const ft of [10, 299, 5280, 1e6, 3e8, 5e9])
      expect(feetAt(xAtFeet(ft)) / ft).toBeCloseTo(1, 5);
  });
  it("reads as real mph on the field", () => expect(mphAt(50, 44.704)).toBeCloseTo(100, 0));
});

describe("seamless world", () => {
  it("never jumps in ground height or environment blend", () => {
    let y = groundY(0, 0);
    let share = 0;
    for (let x = 0; x < 11_000; x += 0.5) {
      const h = groundY(x, 0);
      expect(Math.abs(h - y)).toBeLessThan(0.6);
      y = h;
      const m = biomeMix(x);
      const at = m.a + (m.b - m.a) * m.t;
      expect(at).toBeGreaterThanOrEqual(share - 0.03);
      share = at;
    }
  });
});
