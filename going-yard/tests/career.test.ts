import { describe, expect, it } from "vitest";
import { PHYSICS } from "../src/config/balance";
import { ITEM, ITEMS } from "../src/config/equipment";
import { RANKS, XP, rankAt } from "../src/config/ranks";
import { Rng } from "../src/core/rng";
import { Flight } from "../src/sim/flight";
import { type Pitch, type Quality, launchFor } from "../src/sim/hitting";
import { freePlan, makeRun } from "../src/sim/modes";
import { computeStats } from "../src/sim/stats";
import { hitXp, total } from "../src/sim/xp";
import { Progress } from "../src/state/progress";
import { SaveManager, exportSave, importSave, newSave, validate } from "../src/state/save";
import { lifetime, promotion } from "../src/ui/career";

const pitch = {
  kind: "fastball",
  name: "Fastball",
  bonus: 0,
  flight: 1,
  bend: 0,
} as unknown as Pitch;
const stats = computeStats(newSave());
const hit = (q: Quality, seed: number, bounces: boolean): Flight => {
  const f = new Flight(launchFor(q, 0, stats, new Rng(seed)), stats, seed, ["rocket"]);
  while (!f.done && f.time < 200) {
    f.step(PHYSICS.fixedDt);
    f.events.length = 0;
    if (bounces && f.vy < 0 && f.timeToGround() < 0.06) f.tap();
    if (f.time > 1) f.use("rocket");
  }
  return f;
};
const fresh = () => new Progress(new SaveManager(null));

describe("career rank", () => {
  it("has a rising ladder where every step gives something real", () => {
    for (let i = 1; i < RANKS.length; i++) {
      expect(RANKS[i].xp).toBeGreaterThan(RANKS[i - 1].xp);
      expect(RANKS[i].tier || RANKS[i].item).toBeTruthy();
      if (RANKS[i].item) expect(ITEM[RANKS[i].item!].rank).toBe(i + 1);
      expect(rankAt(RANKS[i].xp - 1)).toBe(i - 1);
      expect(rankAt(RANKS[i].xp)).toBe(i);
    }
    expect(ITEMS.filter((i) => i.rank).length).toBe(RANKS.filter((r) => r.item).length);
  });
  it("rewards skill over showing up, with a limit on every hit", () => {
    let good = 0;
    let lazy = 0;
    for (let seed = 1; seed < 25; seed++) {
      good += total(hitXp(hit("perfect", seed, true), 1e9, 1e9));
      lazy += total(hitXp(hit("poor", seed, false), 1e9, 1e9));
    }
    expect(good).toBeGreaterThan(lazy * 2.5);
    const f = hit("legendary", 1, true);
    f.powerBounces = f.sweetBounces = f.maxCombo = f.interactions = 1e6;
    expect(total(hitXp(f, 1e9, 1e9))).toBeLessThan(180);
  });
  it("adds up what the results screen shows, and hands over each reward once", () => {
    const p = fresh();
    for (let i = 0; i < 12; i++) {
      const r = p.settle(hit("perfect", i + 1, true), pitch, 100);
      expect(p.data.xp).toBe(r.xpBefore + total(r.xp));
    }
    p.change((s) => ((s.xp = RANKS[2].xp), true));
    expect(p.data.owned).toContain("uni-varsity");
    const packs = { ...p.data.loot.packs };
    const { tokens } = p.data.loot;
    p.change(() => true);
    expect(p.data.loot.packs).toEqual(packs);
    expect(p.data.loot.tokens).toBe(tokens);
    expect(p.data.owned.filter((i) => i === "uni-varsity").length).toBe(1);
    expect(p.itemState(ITEM["bat-allstar"])).toBe("locked");
  });
  it("and lifetime figures survive an induction", () => {
    const p = fresh();
    p.settle(hit("perfect", 3, true), pitch, 100);
    p.data.xp = RANKS[5].xp;
    p.data.hallReady = true;
    p.data.stats.seconds = 99;
    const before = structuredClone(p.data);
    p.induct();
    expect(p.data.xp).toBeGreaterThanOrEqual(before.xp + XP.induction);
    expect(p.data.owned).toEqual(expect.arrayContaining(["uni-varsity", "bat-allstar"]));
    expect(p.data.bats).toEqual(before.bats);
    expect(p.data.powers).toEqual(before.powers);
    expect(p.data.stats.seconds).toBe(99);
  });
  it("counts mode stars, and a repeated daily gives nothing", () => {
    const p = fresh();
    const run = makeRun(freePlan("derby", 1));
    run.score = run.plan.goals[1];
    expect(p.settleRun(run).xp).toBe(2 * XP.star);
    const daily = makeRun({ ...freePlan("derby", 1), daily: "2026-12-28" });
    daily.score = daily.plan.goals[0];
    expect(p.settleRun(daily).xp).toBeGreaterThan(0);
    expect(p.settleRun(daily).xp).toBe(0);
  });
});

describe("lifetime figures", () => {
  it("track coins spent, powers and the bat in hand", () => {
    const p = fresh();
    p.settle(hit("perfect", 2, true), pitch, 100);
    expect(p.data.bats).toEqual({ "bat-wood": 1 });
    expect(p.data.powers.rocket).toBe(1);
    p.data.coins = 500;
    const { cost } = p.quote("strength", 1);
    p.buyUpgrade("strength", 1);
    expect(p.data.stats.coinsSpent).toBe(cost);
  });
  it("read sensibly on a brand new save and a full one", () => {
    const full = newSave();
    for (const k of Object.keys(full.stats) as (keyof typeof full.stats)[]) full.stats[k] = 1e7;
    full.xp = 1e9;
    for (const s of [newSave(), full])
      for (const [, rows] of lifetime(s))
        for (const [name, v] of rows) expect(v, name).not.toMatch(/NaN|undefined|Infinity/);
    expect(promotion(1, RANKS.length)).not.toMatch(/undefined/);
  });
});

describe("saves from before careers", () => {
  const old = () => {
    const s = JSON.parse(JSON.stringify(newSave()));
    for (const k of ["xp", "rankSeen", "bats", "powers"]) delete s[k];
    for (const k of ["coinsSpent", "sweets", "stunts", "seconds"]) delete s.stats[k];
    s.version = 4;
    Object.assign(s, { coins: 1234, bestFt: 60_000, allTimeFt: 900_000, rings: 4, inductions: 1 });
    Object.assign(s.stats, { attempts: 80, perfects: 20, powerBounces: 100 });
    s.achievements = ["perfect", "homer", "ft1000"];
    return s;
  };
  it("keep everything and start at the rank already earned", () => {
    const s = validate(old())!;
    expect(s).toMatchObject({ version: 5, coins: 1234, rings: 4, inductions: 1, rankSeen: 1 });
    expect(s.xp).toBeGreaterThan(RANKS[2].xp);
    expect(s.xp).toBeLessThan(RANKS[6].xp);
    // Read once more, the estimate must not be made again.
    s.xp += 7;
    expect(importSave(exportSave(s))!.xp).toBe(s.xp);
  });
  it("cope with damaged values", () => {
    const s = old();
    Object.assign(s, {
      version: 5,
      xp: -4,
      rankSeen: 99,
      bats: { "bat-wood": 3, nope: 4, "ball-std": 5 },
      powers: { rocket: "x", fake: 2 },
    });
    expect(validate(s)).toMatchObject({
      xp: 0,
      rankSeen: RANKS.length,
      bats: { "bat-wood": 3 },
      powers: { rocket: 0 },
    });
  });
});
