import { describe, expect, it } from "vitest";
import { ABILITIES } from "../src/config/abilities";
import { PHYSICS } from "../src/config/balance";
import { UPGRADES, type UpgradeId } from "../src/config/upgrades";
import { Rng } from "../src/core/rng";
import { autoplay } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import { newSave } from "../src/state/save";

const fly = (
  levels: Partial<Record<UpgradeId, number>>,
  seed: number,
  bounce = 0,
  quality: "good" | "perfect" = "good",
) => {
  const save = newSave();
  Object.assign(save.upgrades, levels);
  const stats = computeStats(save);
  const f = new Flight(launchFor(quality, 0.05, stats, new Rng(seed)), stats, seed);
  autoplay(f, new Rng(seed), bounce);
  return f;
};
const pitch = { name: "Fastball", bonus: 0 };

describe("flight", () => {
  it("is deterministic", () => {
    const a = fly({ strength: 12 }, 42, 0.5);
    const b = fly({ strength: 12 }, 42, 0.5);
    expect([a.x, a.coins, a.maxCombo]).toEqual([b.x, b.coins, b.maxCombo]);
  });

  it("always ends, stays finite and never goes backward or underground", () => {
    const top = Object.fromEntries(UPGRADES.map((u) => [u.id, u.max]));
    for (let s = 1; s <= 6; s++)
      for (const levels of [{}, top]) {
        const save = newSave();
        Object.assign(save.upgrades, levels);
        const stats = computeStats(save);
        const f = new Flight(
          launchFor("legendary", 0, stats, new Rng(s)),
          stats,
          s,
          ABILITIES.map((a) => a.id),
        );
        let x = f.x;
        while (!f.done && f.time < 200) {
          f.step(PHYSICS.fixedDt);
          if (f.time > 2) f.use(ABILITIES[Math.floor(f.time) % ABILITIES.length].id);
          expect(Number.isFinite(f.x + f.y + f.z + f.vx + f.vy)).toBe(true);
          expect(f.x).toBeGreaterThanOrEqual(x - 0.9);
          expect(f.altitude).toBeGreaterThan(-0.01);
          expect(Math.abs(f.z)).toBeLessThan(12);
          x = f.x;
        }
        expect(f.done).toBe(true);
        expect(f.objects.length).toBeLessThan(400);
      }
  });

  it("cannot tunnel through a thin object at top speed", () => {
    for (let k = 0; k < 40; k++) {
      const stats = computeStats(newSave());
      const f = new Flight(launchFor("good", 0, stats, new Rng(1)), stats, 1);
      f.objects.length = 0;
      f.x = 60 + k * 0.13;
      f.y = 1.4;
      f.z = 0;
      f.vx = PHYSICS.maxSpeed;
      f.vy = 1;
      f.objects.push({
        uid: 9,
        id: "fence",
        x: 92,
        y: 1.6,
        z: 0,
        vx: 0,
        hit: false,
        gone: false,
        born: 1,
        biome: 0,
        spin: 0,
      });
      for (let i = 0; i < 24; i++) f.step(PHYSICS.fixedDt);
      expect(f.events.some((e) => e.t === "touch" && e.id === "fence")).toBe(true);
    }
  });

  it("turns a well-timed tap into a Power Bounce and punishes an early one", () => {
    const run = (early: boolean) => {
      const stats = computeStats(newSave());
      const f = new Flight(launchFor("good", 0, stats, new Rng(3)), stats, 3);
      f.objects.length = 0;
      while (f.vy > 0 || f.timeToGround() > (early ? 0.6 : 0.1)) f.step(PHYSICS.fixedDt);
      return { r: f.tap(), f };
    };
    expect(run(true).r).toBe("early");
    const { r, f } = run(false);
    expect(r).toBe("power");
    const vx = f.vx;
    while (f.bounces === 0) f.step(PHYSICS.fixedDt);
    expect(f.powerBounces).toBe(1);
    expect(f.charges).toBe(2);
    expect(f.vx).toBeGreaterThan(vx);
  });
});

describe("every upgrade measurably helps", () => {
  const N = 160;
  const mean = (g: (seed: number) => number) =>
    Array.from({ length: N }, (_, i) => g(i + 1)).reduce((a, b) => a + b, 0) / N;
  const base = { strength: 8, batSpeed: 8 };
  const baseX = mean((s) => fly(base, s).x);
  for (const id of ["strength", "batSpeed", "bounce", "aero", "momentum", "luck", "crit"] as const)
    it(`${id} adds distance`, () => {
      const lift = { ...base, [id]: (base[id as "strength"] ?? 0) + 15 };
      expect(mean((s) => fly(lift, s, 0, id === "crit" ? "perfect" : "good").x)).toBeGreaterThan(
        (id === "crit" ? mean((s) => fly(base, s, 0, "perfect").x) : baseX) * 1.02,
      );
    });
  it("precision widens the windows", () => {
    const p = UPGRADES.find((u) => u.id === "precision")!;
    expect(classify(0.05, 1)).toBe("great");
    expect(classify(0.05, 1 + p.value(20))).toBe("perfect");
  });
  it("control pulls bad angles toward ideal", () => {
    const spread = (lvl: number) => {
      const s = newSave();
      s.upgrades.control = lvl;
      const rng = new Rng(5);
      const a = Array.from(
        { length: 200 },
        () => launchFor("poor", 0.2, computeStats(s), rng).angle,
      );
      return a.reduce((t, v) => t + Math.abs(v - 0.576), 0);
    };
    expect(spread(15)).toBeLessThan(spread(0) * 0.6);
  });
  it("earnings pays more for the same hit", () => {
    const total = (lvl: number) => payout(fly({ earnings: lvl }, 7), pitch, 0, 0).total;
    expect(total(5)).toBeGreaterThan(total(0) * 1.2);
  });
});

describe("timing", () => {
  it("grades symmetrically from legendary out to a miss", () => {
    expect([0, 0.03, 0.06, 0.1].map((e) => classify(e, 1))).toEqual([
      "legendary",
      "perfect",
      "great",
      "good",
    ]);
    expect([classify(-0.15, 1), classify(0.15, 1), classify(0.22, 1), classify(-0.4, 1)]).toEqual([
      "early",
      "late",
      "poor",
      "miss",
    ]);
  });
  it("rewards better timing with more distance", () => {
    const avg = (q: "good" | "perfect") =>
      Array.from({ length: 80 }, (_, i) => fly({}, i + 1, 0, q).x).reduce((a, b) => a + b) / 80;
    expect(avg("perfect")).toBeGreaterThan(avg("good") * 1.15);
  });
});
