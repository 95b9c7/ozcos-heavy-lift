import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BODY, Batter, Character, Pitcher, WINDUP } from "../src/render/character";

/** How far the arms' centre lines come inside the body, 0 when they stay clear. */
function buried(c: Character): number {
  c.torso.updateMatrixWorld(true);
  let worst = 0;
  for (const s of ["r", "l"] as const) {
    const { shoulder, elbow, hand } = c.solved[s];
    // The arm has to start in the shoulder, so only check from a third of the way down.
    for (let i = 4; i <= 22; i++) {
      const p =
        i <= 11 ? shoulder.clone().lerp(elbow, i / 11) : elbow.clone().lerp(hand, (i - 11) / 11);
      const q = c.torso.worldToLocal(p);
      if (Math.abs(q.y) > 0.3) continue;
      const wall = THREE.MathUtils.mapLinear(q.y, -0.28, 0.28, BODY.waist, BODY.chest);
      worst = Math.max(worst, wall - Math.hypot(q.x, q.z));
    }
  }
  return worst;
}

describe("arms stay outside the body", () => {
  it("through the whole swing", () => {
    const b = new Batter("A", "1");
    for (const load of [0, 0.25, 0.5, 0.75, 1]) {
      b.load = load;
      b.swing = -1;
      b.update(0, 0, 0.07);
      expect(buried(b), `load ${load}`).toBeLessThan(0.005);
    }
    for (let t = 0; t < 0.5; t += 0.005) {
      b.swing = t;
      b.update(0, 0, 0.07);
      expect(buried(b), `swing ${t.toFixed(3)}`).toBeLessThan(0.005);
    }
  });
  it("through the whole pitch", () => {
    const p = new Pitcher("A", "1", undefined, undefined, false);
    for (let t = 0; t < WINDUP + 1.4; t += 0.02) {
      p.update(t, 0);
      expect(buried(p), `pitch ${t.toFixed(2)}`).toBeLessThan(0.005);
    }
  });
});
