import { describe, expect, it } from "vitest";
import { MODE, MODE_IDS } from "../src/config/modes";
import { Rng } from "../src/core/rng";
import { botRun } from "../src/sim/modebot";
import {
  DerbyRun,
  SandboxRun,
  SurvivalRun,
  TRICKS,
  TargetRun,
  TrickRun,
  dailyPlan,
  dayKey,
  freePlan,
  makeRun,
  newSandbox,
} from "../src/sim/modes";
import { computeStats } from "../src/sim/stats";
import { DAYS_KEPT, settleRun, typicalHit } from "../src/state/modes";
import { Progress } from "../src/state/progress";
import { SaveManager, newSave, validate } from "../src/state/save";

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};
const played = (run: ReturnType<typeof makeRun>, skill = 0.05, seed = 1) => {
  botRun(run, new Rng(seed), skill, 0.5);
  return run;
};
const day = (n: number) => dayKey(new Date(2027, 0, 1 + n));

describe("daily challenge", () => {
  it("is the same all day, and plays out identically", () => {
    const a = played(makeRun(dailyPlan("2027-03-04")));
    const b = played(makeRun(dailyPlan("2027-03-04")));
    expect(dailyPlan("2027-03-04")).toEqual(dailyPlan("2027-03-04"));
    expect(a.score).toBe(b.score);
    expect(a.log).toEqual(b.log);
  });
  it("changes every day and covers every mode in five", () => {
    const plans = Array.from({ length: 30 }, (_, i) => dailyPlan(day(i)));
    expect(new Set(plans.map((p) => p.seed)).size).toBe(30);
    expect(new Set(plans.slice(0, 5).map((p) => p.mode)).size).toBe(5);
    expect(new Set(plans.map((p) => p.twist)).size).toBeGreaterThan(3);
    for (const p of plans) expect(p.goals[0] < p.goals[1] && p.goals[1] < p.goals[2]).toBe(true);
  });
  it("uses the device's own date, not UTC", () => {
    expect(dayKey(new Date(2027, 11, 9, 23, 59))).toBe("2027-12-09");
  });
  it("ignores the player's gear and upgrades", () => {
    const run = makeRun(dailyPlan(day(0)));
    expect(run.stats).toEqual(makeRun(dailyPlan(day(0))).stats);
    expect(run.stats.earn).toBeGreaterThan(0);
  });
  it("pays each star once, however often it is replayed", () => {
    const s = newSave();
    s.bestFt = s.allTimeFt = 5000;
    const run = makeRun(dailyPlan(day(0)));
    run.score = run.plan.goals[0];
    const first = settleRun(s, run);
    expect([first.newStars, first.tokens > 0, first.coins > 0]).toEqual([1, true, true]);
    const coins = s.coins;
    expect(settleRun(s, run).coins).toBe(0);
    expect(s.coins).toBe(coins);
    run.score = run.plan.goals[2];
    const rest = settleRun(s, run);
    expect(rest.newStars).toBe(2);
    expect(rest.pack).not.toBeNull();
    expect(settleRun(s, run)).toMatchObject({ coins: 0, tokens: 0, pack: null });
    expect(s.modes.dailies).toBe(1);
  });
  it("pays nothing for days already forgotten", () => {
    const s = newSave();
    for (let i = 10; i < 10 + DAYS_KEPT + 5; i++) {
      const run = makeRun(dailyPlan(day(i)));
      run.score = run.plan.goals[2];
      settleRun(s, run);
    }
    expect(Object.keys(s.modes.daily)).toHaveLength(DAYS_KEPT);
    const old = makeRun(dailyPlan(day(10)));
    old.score = old.plan.goals[2];
    expect(settleRun(s, old)).toMatchObject({ coins: 0, tokens: 0, pack: null });
  });
});

describe("modes", () => {
  it("finish for any player, and score better players higher", { timeout: 60_000 }, () => {
    for (const mode of MODE_IDS) {
      const mean = (skill: number) => {
        let t = 0;
        for (let i = 0; i < 12; i++)
          t += played(makeRun(freePlan(mode, 50 + i)), skill, i + 1).score;
        return t / 12;
      };
      const [bad, good] = [mean(0.09), mean(0.025)];
      if (mode === "trick") expect(good).toBeGreaterThanOrEqual(bad - 0.3);
      else expect(good, mode).toBeGreaterThan(bad);
    }
  });
  it("Derby counts only the air, and a miss breaks the streak", () => {
    const run = new DerbyRun(freePlan("derby", 4), makeRun(freePlan("derby", 4)).stats);
    const f = run.flight(run.launch("legendary", 0));
    while (!f.done) {
      f.step(1 / 120);
      run.tick(f);
    }
    expect(f.bounces).toBeLessThanOrEqual(1);
    run.settle(f);
    expect(run.streak).toBe(1);
    run.settle(null);
    expect([run.streak, run.used]).toEqual([0, 2]);
  });
  it("Target Practice drops the ball where the ring says", () => {
    const run = makeRun(freePlan("target", 9)) as TargetRun;
    for (const at of [50, 80, 120]) {
      const f = run.flight(run.launch("perfect", 0));
      let said = 0;
      while (!f.done) {
        f.step(1 / 120);
        run.tick(f);
        if (!f.dived && f.x >= at) {
          said = f.diveX();
          run.tap(f);
        }
      }
      expect(Math.abs(f.x - said)).toBeLessThan(0.6);
    }
  });
  it("Target Practice can always be reached, and never sits on the wall", () => {
    for (let seed = 0; seed < 40; seed++) {
      const run = makeRun(freePlan("target", seed)) as TargetRun;
      for (run.used = 0; run.used < run.swings; run.used++)
        for (const t of run.targets) {
          expect(Math.abs(t.x - 92)).toBeGreaterThan(8);
          expect(t.x + Math.abs(t.sway)).toBeLessThan(153);
        }
    }
  });
  it("Survival ends after three misses and the line keeps rising", () => {
    const run = makeRun(freePlan("survival", 1)) as SurvivalRun;
    const first = run.need;
    run.score = 5;
    expect(run.need).toBeGreaterThan(first * 3);
    for (let i = 0; i < 3; i++) run.settle(null);
    expect(run.over).toBe(true);
  });
  it("Trick Shot sets differ, never repeat a trick, and can be done", { timeout: 60_000 }, () => {
    const texts = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const run = makeRun(freePlan("trick", seed)) as TrickRun;
      expect(new Set(run.objectives.map((o) => o.text)).size).toBe(3);
      run.objectives.forEach((o) => texts.add(o.text));
    }
    expect(texts.size).toBe(TRICKS.length);
    const won = Array.from({ length: 16 }, (_, i) =>
      played(makeRun(freePlan("trick", i)), 0.05, i + 1),
    ).filter((r) => r.stars === 3).length;
    expect(won).toBeGreaterThan(7);
  });
  it("never drops packs or touches the Classic career", () => {
    const p = new Progress(new SaveManager(memory()));
    p.data.bestFt = p.data.allTimeFt = 40_000;
    p.commit();
    const before = structuredClone(p.data);
    for (const mode of MODE_IDS) {
      const run = played(makeRun(freePlan(mode, 3)));
      p.settleRun(run);
    }
    for (const k of [
      "bestFt",
      "allTimeFt",
      "stats",
      "upgrades",
      "biomes",
      "achievements",
      "equipped",
    ] as const)
      expect(p.data[k]).toEqual(
        // Coins earned counts every coin, wherever it came from.
        k === "stats" ? { ...before.stats, totalCoins: p.data.stats.totalCoins } : before[k],
      );
    expect(p.data.stats.totalCoins - before.stats.totalCoins).toBe(p.data.coins - before.coins);
  });
  it("pay less than Classic for the time they take", () => {
    const s = newSave();
    s.bestFt = s.allTimeFt = 200_000;
    for (const mode of MODE_IDS) {
      const run = makeRun(freePlan(mode, 3));
      run.score = run.plan.goals[2];
      const { coins } = settleRun(s, run);
      expect(coins).toBeLessThanOrEqual(typicalHit(s) * MODE[mode].pay + 1);
      expect(MODE[mode].pay).toBeLessThanOrEqual(2);
    }
  });
});

describe("sandbox", () => {
  it("leaves the save byte for byte as it was", () => {
    const p = new Progress(new SaveManager(memory()));
    p.data.bestFt = p.data.allTimeFt = 90_000;
    const before = JSON.stringify(p.data);
    const run = new SandboxRun(
      { ...newSandbox(), power: 5, start: 5000, endless: true },
      computeStats(p.data),
      8,
    );
    for (let i = 0; i < 3; i++) {
      const f = run.flight(run.launch("perfect", 0));
      while (!f.done && f.time < 200) {
        f.step(1 / 120);
        run.tick(f);
      }
      expect(f.packs).toHaveLength(0);
      run.settle(f);
    }
    expect(run.over).toBe(false);
    expect(JSON.stringify(p.data)).toBe(before);
  });
});

describe("mode results in the save", () => {
  it("arrive empty in a version 3 save and survive an induction", () => {
    const old = JSON.parse(JSON.stringify(newSave()));
    old.version = 3;
    old.bestFt = 2e6;
    old.coins = 55;
    delete old.modes;
    const s = validate(old)!;
    expect(s.coins).toBe(55);
    expect(s.modes.best.derby).toBe(0);
    const p = new Progress(new SaveManager(memory()));
    p.data = s;
    s.modes.best.derby = 4321;
    s.modes.daily["2027-01-01"] = { score: 9, stars: 2 };
    expect(p.induct()).toBe(true);
    expect(p.data.modes.best.derby).toBe(4321);
    expect(validate(JSON.parse(JSON.stringify(p.data)))!.modes).toEqual(p.data.modes);
  });
  it("drops nonsense", () => {
    const raw = JSON.parse(JSON.stringify(newSave()));
    raw.modes = {
      best: { derby: -4 },
      stars: { derby: 99 },
      daily: { x: 1, "2027-01-01": { score: "a", stars: 7 } },
    };
    const m = validate(raw)!.modes;
    expect([m.best.derby, m.stars.derby]).toEqual([0, 3]);
    expect(m.daily).toEqual({ "2027-01-01": { score: 0, stars: 3 } });
  });
});
