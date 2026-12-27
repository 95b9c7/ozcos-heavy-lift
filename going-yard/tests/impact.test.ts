import { describe, expect, it } from "vitest";
import { CUTS, cutLength } from "../src/render/impact";
import { newSave, validate } from "../src/state/save";

describe("critical-hit panels", () => {
  it.each(["full", "quick"] as const)("%s stays within three flashes a second", (k) => {
    // The game before and after is bright daylight. A flash is one light-to-dark-to-light swing.
    const light = [true, ...CUTS[k].map((c) => c.light), true];
    const swings = light.filter((v, i) => i > 0 && v !== light[i - 1]).length;
    expect(swings / 2).toBeLessThanOrEqual(3);
  });
  it("are on by default, including for older saves, and stay off once switched off", () => {
    const old = JSON.parse(JSON.stringify(newSave()));
    delete old.settings.impactFrames;
    expect(validate(old)!.settings.impactFrames).toBe(true);
    old.settings.impactFrames = false;
    expect(validate(old)!.settings.impactFrames).toBe(false);
  });
  it("never holds the game up for long", () => {
    expect(cutLength(CUTS.full)).toBeLessThan(0.85);
    expect(cutLength(CUTS.quick)).toBeLessThan(0.4);
  });
});
