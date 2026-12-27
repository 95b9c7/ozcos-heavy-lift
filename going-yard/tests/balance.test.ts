import { describe, expect, it } from "vitest";
import { simulateCareer } from "../src/sim/career";

/** Guards the pacing. If a balance change breaks these, run `npm run sim` and look. */
describe("pacing for a regular player", () => {
  const runs = Array.from(
    { length: 5 },
    (_, i) => simulateCareer({ attempts: 60, skill: 0.05, bounceSkill: 0.5, seed: 100 + i }).log,
  );
  const median = (f: (l: (typeof runs)[0]) => number) => runs.map(f).sort((a, b) => a - b)[2];

  it("affords an upgrade after the first swing", () =>
    expect(median((l) => l[0].bought)).toBeGreaterThanOrEqual(1));
  it("leaves the neighborhood within five swings", () =>
    expect(median((l) => l[4].best)).toBeGreaterThan(750));
  it("keeps finding new places", () => {
    expect(median((l) => l[19].best)).toBeGreaterThan(5000);
    expect(median((l) => l[59].best)).toBeGreaterThan(75_000);
  });
  it("does not run away", () => expect(median((l) => l[29].best)).toBeLessThan(5_000_000));
  it("starts quick and never drags on", () => {
    expect(median((l) => l[0].seconds)).toBeLessThan(20);
    expect(Math.max(...runs.flat().map((l) => l.seconds))).toBeLessThan(130);
  });
});
