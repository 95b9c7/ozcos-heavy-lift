import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../src/config/achievements";
import { BIOMES } from "../src/config/biomes";
import { CHALLENGES } from "../src/config/challenges";
import { DAILY_TWISTS } from "../src/config/modes";
import { RANKS } from "../src/config/ranks";
import { STADIUMS, homeSkin, stadiumNeeds } from "../src/config/stadiums";
import { Rng } from "../src/core/rng";
import { botRun } from "../src/sim/modebot";
import { challengePlan, makeRun } from "../src/sim/modes";
import { Progress } from "../src/state/progress";
import { SaveManager, exportSave, importSave, newSave, validate } from "../src/state/save";
import { PROPS } from "../src/render/models";

const top = RANKS.at(-1)!.xp;

describe("ballparks", () => {
  it("are nine, each with one way in, and the first is open to all", () => {
    expect(STADIUMS.length).toBe(9);
    for (const s of STADIUMS) {
      const ways = [s.rank, s.inductions, s.ft].filter(Boolean).length;
      expect(ways).toBe(s.id === "field" ? 0 : 1);
      expect(stadiumNeeds(s.id, { xp: top, inductions: 1, allTimeFt: 1e9 })).toBeNull();
      if (ways) expect(stadiumNeeds(s.id, newSave())).toBeTruthy();
    }
  });
  it("only use scenery that exists, and keep the field flat and fair", () => {
    for (const s of STADIUMS) {
      const skin = homeSkin(s.id);
      if (!skin) continue;
      for (const [id] of skin.props) expect(PROPS[id], id).toBeTruthy();
      for (const k of ["gravity", "drag", "roll", "edge", "surface", "objects", "air"] as const)
        expect(skin[k]).toEqual(BIOMES[0][k]);
    }
  });
  it("can be moved into once open, and the choice survives a save and an induction", () => {
    const p = new Progress(new SaveManager(null));
    expect(p.moveTo("highschool")).toBe(false);
    p.data.xp = RANKS[1].xp;
    expect(p.moveTo("highschool")).toBe(true);
    p.data.hallReady = true;
    p.induct();
    expect(importSave(exportSave(p.data))!.park).toBe("highschool");
    expect(p.moveTo("hall")).toBe(true);
    expect(importSave(exportSave(p.data))!.park).toBe("hall");
    expect(validate({ ...newSave(), park: "cosmic" })!.park).toBe("field");
    expect(validate({ ...newSave(), park: "constructor" })!.park).toBe("field");
  });
});

describe("career challenges", () => {
  it("come in twos from Minor League to the top, with rising goals", () => {
    for (let rank = 4; rank <= RANKS.length; rank++)
      expect(CHALLENGES.filter((c) => c.rank === rank).length).toBe(2);
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
    for (const c of CHALLENGES) {
      expect(c.goals[0] < c.goals[1] && c.goals[1] < c.goals[2]).toBe(true);
      expect(c.twist in DAILY_TWISTS[c.mode] || c.mode === "survival" || c.id === "bronze").toBe(
        true,
      );
    }
  });
  it("play the same every time", () => {
    const go = () => {
      const run = makeRun(challengePlan("callup"));
      botRun(run, new Rng(4), 0.04, 0.6);
      return JSON.stringify(run.log);
    };
    expect(go()).toBe(go());
  });
  it("pay each star once and leave everything else alone", () => {
    const p = new Progress(new SaveManager(null));
    p.data.xp = RANKS[3].xp;
    p.data.rankSeen = 4;
    const run = makeRun(challengePlan("bottle"));
    run.score = run.plan.goals[1];
    const before = structuredClone(p.data);
    const a = p.settleRun(run);
    expect([a.stars, a.newStars, a.coins, a.pack]).toEqual([2, 2, 0, null]);
    expect(a.tokens).toBeGreaterThan(0);
    const b = p.settleRun(run);
    expect([b.newStars, b.tokens, b.xp]).toEqual([0, 0, 0]);
    run.score = run.plan.goals[2];
    const c = p.settleRun(run);
    expect(c.newStars).toBe(1);
    expect(c.pack).toBeTruthy();
    expect(p.data.bestFt).toBe(before.bestFt);
    expect(p.data.modes).toEqual(before.modes);
    expect(p.data.stats.attempts).toBe(before.stats.attempts);
    expect(importSave(exportSave(p.data))!.trials).toEqual({ bottle: 3 });
    expect(validate({ ...newSave(), trials: { bottle: 99, nope: 3 } })!.trials).toEqual({
      bottle: 3,
    });
    expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
  });
});
