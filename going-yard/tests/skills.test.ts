import { describe, expect, it } from "vitest";
import { PHYSICS, POWER_BOUNCE } from "../src/config/balance";
import { RANKS } from "../src/config/ranks";
import {
  SKILLS,
  type SkillId,
  TREES,
  blocked,
  legal,
  skillPoints,
  spent,
} from "../src/config/skills";
import { Rng } from "../src/core/rng";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { type Quality, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import * as builds from "../src/state/builds";
import { Progress } from "../src/state/progress";
import { SaveManager, exportSave, importSave, newSave, validate } from "../src/state/save";

const save = newSave();
save.upgrades.strength = 25;
save.upgrades.crit = 40;
save.upgrades.aero = 25;
save.upgrades.bounce = 25;
const fly = (skills: SkillId[], seed = 1, q: Quality = "great", tapAt = 0.04, strong = 0) => {
  const s = { ...save, skills, streak: 5, rings: strong };
  const stats = computeStats(s);
  const f = new Flight(launchFor(q, 0, stats, new Rng(seed)), stats, seed, []);
  const fired: Record<string, number> = {};
  while (!f.done && f.time < 200) {
    f.step(PHYSICS.fixedDt);
    for (const e of f.events) if (e.t === "skill") fired[e.id] = (fired[e.id] ?? 0) + 1;
    f.events.length = 0;
    if (f.vy < 0 && !f.rolling && f.timeToGround() < tapAt) f.tap();
  }
  return { f, fired };
};
const all = SKILLS.map((s) => s.id);
const TOP = RANKS.at(-1)!.xp;

describe("skill trees", () => {
  it("are four connected trees with two signatures each", () => {
    for (const t of TREES) {
      const list = SKILLS.filter((s) => s.tree === t.id);
      expect(list.length).toBeGreaterThanOrEqual(8);
      expect(list.length).toBeLessThanOrEqual(12);
      expect(list.filter((s) => s.row === 3).length).toBe(2);
      expect(new Set(list.map((s) => `${s.row},${s.col}`)).size).toBe(list.length);
      for (const s of list)
        for (const n of s.needs) expect(list.find((x) => x.id === n)!.row).toBeLessThan(s.row);
      expect(
        legal(
          list.map((s) => s.id),
          99,
        ).length,
      ).toBe(list.length);
    }
  });
  it("never give enough points for everything", () => {
    expect(skillPoints(0)).toBe(0);
    expect(skillPoints(RANKS[1].xp)).toBe(3);
    expect(skillPoints(1e12)).toBe(skillPoints(TOP));
    expect(skillPoints(TOP)).toBeLessThan(spent(all) * 0.75);
  });
  it("respect what comes before, the points, and the signature gate", () => {
    expect(blocked([], "shockwave", 9)).toMatch(/Heavy Impact/);
    expect(blocked([], "heavyImpact", 0)).toMatch(/1 more/);
    expect(blocked(["heavyImpact", "shockwave", "chain"], "overdrive", 9)).toMatch(/2 more/);
    expect(legal(["overdrive", "shockwave", "nope", 3, "toString"], 99)).toEqual([]);
    expect(legal(["shockwave", "heavyImpact", "shockwave"], 99)).toEqual([
      "heavyImpact",
      "shockwave",
    ]);
  });
  it("can be learned, unlearned for free, and take what stood on them along", () => {
    const p = new Progress(new SaveManager(null));
    expect(p.learn("elastic")).toBe(false);
    p.data.xp = RANKS[2].xp;
    const n = p.skillPoints;
    expect(p.learn("elastic") && p.learn("skipper")).toBe(true);
    expect(p.learn("skipper")).toBe(false);
    p.forget(["elastic"]);
    expect(p.data.skills).toEqual([]);
    expect(p.skillPoints).toBe(n);
  });
  it("survive saving and an induction, and a cheated list is cut to size", () => {
    const p = new Progress(new SaveManager(null));
    p.data.xp = RANKS[4].xp;
    p.learn("treasure");
    p.data.hallReady = true;
    p.induct();
    expect(p.data.skills).toEqual(["treasure"]);
    expect(importSave(exportSave(p.data))!.skills).toEqual(["treasure"]);
    const bad = validate({ ...newSave(), xp: RANKS[1].xp, skills: all })!;
    expect(spent(bad.skills)).toBeLessThanOrEqual(skillPoints(RANKS[1].xp));
  });
  it("travel with a build", () => {
    const s = newSave();
    s.xp = TOP;
    s.skills = ["elastic"];
    builds.keep(s, "power");
    s.skills = ["treasure"];
    expect(builds.isOn(s, builds.buildOf(s, "power"))).toBe(false);
    builds.putOn(s, "power");
    expect(s.skills).toEqual(["elastic"]);
    expect(validate(s)!.builds.find((b) => b.goal === "power")!.skills).toEqual(["elastic"]);
  });
});

describe("skills in flight", () => {
  it("change nothing until learned", () => {
    for (let seed = 1; seed < 6; seed++) expect(fly([], seed).fired).toEqual({});
  });
  it("each one makes some difference", () => {
    // These act outside the flight, on the clock or on a mistake. Others below cover them.
    const outside: SkillId[] = [
      "reader",
      "rainCheck",
      "journey",
      "focus",
      "steady",
      "secondChance",
      "scout",
    ];
    for (const id of all.filter((x) => !outside.includes(x))) {
      let changed = false;
      const qualities: Quality[] = ["good", "legendary", "perfect"];
      for (let seed = 1; seed < 90 && !changed; seed++) {
        const q = qualities[seed % 3];
        // Taps at different moments: sweet, ordinary and far too soon.
        const tap = [0.03, 0.068, 0.5][seed % 3 === 0 ? seed % 2 : seed % 5 === 0 ? 2 : 1];
        const a = fly([], seed, q, tap, 30).f;
        const b = fly([id], seed, q, tap, 30).f;
        changed =
          a.x !== b.x || a.gems !== b.gems || a.coins !== b.coins || a.charges !== b.charges;
      }
      expect(changed, id).toBe(true);
    }
  });
  it("keep to their limits and always end, even all at once", () => {
    for (let seed = 1; seed < 25; seed++) {
      const { f, fired } = fly(all, seed, "legendary", 0.04, 60);
      expect(f.done).toBe(true);
      expect(f.time).toBeLessThan(115);
      expect(f.charges).toBeLessThanOrEqual(POWER_BOUNCE.maxCharges);
      expect(fired.overdrive ?? 0).toBeLessThanOrEqual(1);
      expect(fired.comeback ?? 0).toBeLessThanOrEqual(1);
      expect(fired.goldenCombo ?? 0).toBeLessThanOrEqual(3);
      expect(fired.collector ?? 0).toBeLessThanOrEqual(2);
    }
  });
  it("steady hands and solid contact fix weak swings", () => {
    const at = (skills: SkillId[], q: Quality) =>
      launchFor(q, 0, computeStats({ ...save, skills }), new Rng(3));
    expect(at(["steady"], "late").angle).toBeGreaterThan(at([], "late").angle);
    expect(at(["solid"], "good").speed).toBeGreaterThan(at([], "good").speed);
    expect(at(["solid"], "great").speed).toBe(at([], "great").speed);
  });
  it("fortune pays as described", () => {
    const { f } = fly([], 2);
    const label = (skills: SkillId[], best: number) => {
      const g = fly(skills, 2).f;
      return payout(g, { name: "Heater", bonus: 0.15 }, best, 15);
    };
    const plain = label([], f.feet * 100);
    expect(label(["rainCheck"], f.feet * 100).total).toBeGreaterThan(plain.total * 1.4);
    expect(label(["rainCheck"], f.feet).total).toBe(label([], f.feet).total);
    expect(label(["journey"], 1e9).total).toBeGreaterThan(plain.total);
    expect(label(["reader"], 1e9).total).toBeGreaterThan(plain.total);
  });
  it("scout brings more packs, but not many more", () => {
    const path: [number, number][] = Array.from({ length: 20 }, (_, i) => [100 + i * 10, 30]);
    const packs = (skills: SkillId[]) => {
      const stats = computeStats({ ...save, skills });
      const f = new Flight(launchFor("great", 0, stats, new Rng(1)), stats, 9, []);
      const inside = f as unknown as {
        packsPlaced: number;
        placePack(path: [number, number][], from: number): void;
      };
      let n = 0;
      for (let i = 0; i < 20_000; i++) {
        inside.packsPlaced = 0;
        inside.placePack(path, 0);
        n += inside.packsPlaced;
        f.objects.length = 0;
      }
      return n;
    };
    const [a, b] = [packs([]), packs(["scout"])];
    expect(b / a).toBeGreaterThan(1.3);
    expect(b / a).toBeLessThan(1.7);
  });
  it("second chance forgives one tap that came too soon", () => {
    const land = (skills: SkillId[]) => {
      const stats = computeStats({ ...save, skills });
      const f = new Flight(launchFor("great", 0, stats, new Rng(1)), stats, 1, []);
      let taps = 0;
      while (f.bounces < 2 && !f.done) {
        f.step(PHYSICS.fixedDt);
        f.events.length = 0;
        if (taps === f.bounces && f.vy < 0 && f.timeToGround() < 0.4) {
          f.tap();
          taps++;
        }
      }
      return f.powerBounces;
    };
    expect(land([])).toBe(0);
    expect(land(["secondChance"])).toBe(1);
  });
  it("focus covers the first three landings only", () => {
    const stats = computeStats({ ...save, skills: ["focus"] });
    const f = new Flight(launchFor("great", 0, stats, new Rng(1)), stats, 1, []);
    const at = new Set<number>();
    while (!f.done) {
      f.step(PHYSICS.fixedDt);
      f.events.length = 0;
      if (f.focused) at.add(f.bounces);
    }
    expect([...at].every((n) => n < 3)).toBe(true);
    expect(at.has(0)).toBe(true);
  });
});
