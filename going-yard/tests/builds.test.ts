import { describe, expect, it } from "vitest";
import { SOFT, hallBar, ringWeight, soften } from "../src/config/balance";
import { GOALS } from "../src/config/builds";
import { CARDS, SETS } from "../src/config/cards";
import { PACKS } from "../src/config/packs";
import { UPGRADES } from "../src/config/upgrades";
import { Rng } from "../src/core/rng";
import { type Advice, advise, trial } from "../src/sim/advisor";
import { autoplay } from "../src/sim/career";
import { Flight } from "../src/sim/flight";
import { launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import * as builds from "../src/state/builds";
import * as loot from "../src/state/loot";
import { Progress } from "../src/state/progress";
import {
  type SaveData,
  SaveManager,
  exportSave,
  importSave,
  newSave,
  validate,
  SAVE_VERSION,
} from "../src/state/save";

const rich = (level = 25): SaveData => {
  const s = newSave();
  s.loot.dice = 5;
  s.loot.tokens = 1e6;
  s.allTimeFt = 1e12;
  s.bestFt = 2e5;
  for (const u of UPGRADES) s.upgrades[u.id] = Math.min(u.max, level);
  return s;
};
const run = (s: SaveData, goal: (typeof GOALS)[number]["id"]): Advice => {
  const job = advise(s, goal);
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
    expect(r.value).toBeGreaterThanOrEqual(0);
    expect(r.value).toBeLessThanOrEqual(1);
  }
};
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe("builds", () => {
  it("save an outfit and put it back on, powers included", () => {
    const s = rich();
    const bat = loot.craft(s, CARDS.find((c) => c.slot === "bat")!.id)!;
    loot.wear(s, bat);
    s.loadout = ["rocket", "ghost"];
    expect(builds.keep(s, "power")).toBe(true);
    loot.takeOff(s, bat);
    s.loadout = ["magnet"];
    expect(builds.isOn(s, builds.buildOf(s, "power"))).toBe(false);
    expect(builds.putOn(s, "power")).toBe(true);
    expect(s.equipped.bat).toBe(bat);
    expect(s.loadout).toEqual(["rocket", "ghost"]);
    expect(builds.isOn(s, builds.buildOf(s, "power"))).toBe(true);
    expect(builds.putOn(s, "bounce")).toBe(false);
  });
  it("keep the copies they use from being dismantled or merged away", () => {
    const s = rich();
    const card = CARDS.find((c) => c.slot === "bat" && c.rarity === "common") ?? CARDS[0];
    const a = loot.craft(s, card.id)!;
    const b = loot.craft(s, card.id)!;
    loot.wear(s, a);
    builds.keep(s, "distance");
    loot.takeOff(s, a);
    expect(loot.scrap(s, [a])).toBe(0);
    expect(loot.mergeable(s, loot.find(s, b)!)).toEqual([]);
    expect(loot.scrap(s, [b])).toBeGreaterThan(0);
  });
  it("skip pieces that are gone instead of breaking", () => {
    const s = rich();
    s.owned.push("bat-ti");
    s.equipped.bat = "bat-ti";
    builds.keep(s, "power");
    s.owned = s.owned.filter((i) => i !== "bat-ti");
    s.equipped.bat = "bat-wood";
    expect(builds.outfitOf(s, builds.buildOf(s, "power")).missing).toEqual(["bat"]);
    const before = s.equipped.bat;
    builds.putOn(s, "power");
    expect(s.equipped.bat).toBe(before);
    expect(builds.keep(s, "power", { ...s.equipped, bat: "bat-ti" })).toBe(false);
  });
  it("survive saving, codes and an induction", () => {
    const p = new Progress(new SaveManager(null));
    p.data = rich();
    const id = loot.craft(p.data, CARDS[0].id)!;
    loot.wear(p.data, id);
    builds.keep(p.data, "fortune");
    expect(builds.rename(p.data, "fortune", "  Rent   money  ")).toBe(true);
    expect(builds.rename(p.data, "fortune", "   ")).toBe(false);
    expect(validate(copy(p.data))!.builds).toEqual(p.data.builds);
    expect(importSave(exportSave({ ...p.data }))!.builds).toEqual(p.data.builds);
    p.data.bestFt = 5e6;
    expect(p.induct()).toBe(true);
    expect(builds.buildOf(p.data, "fortune").name).toBe("Rent money");
    expect(builds.buildOf(p.data, "fortune").gear).not.toBeNull();
  });
  it("drop damaged data without losing the rest", () => {
    const s = copy(rich()) as unknown as Record<string, unknown>;
    s.builds = [
      {
        goal: "power",
        name: "<b>x</b>".repeat(9),
        gear: { bat: 7, ball: "bat-ti" },
        powers: ["no"],
      },
      { goal: "nope" },
      null,
    ];
    const v = validate(s)!;
    expect(v.builds.map((b) => b.goal)).toEqual(GOALS.map((g) => g.id));
    const b = builds.buildOf(v, "power");
    expect(b.name.length).toBeLessThanOrEqual(18);
    expect(b.powers).toEqual([]);
    expect(b.gear!.ball).toBe(newSave().equipped.ball);
  });
});

describe("the locker rule", () => {
  it("protects chosen rarities from single and bulk dismantling", () => {
    const s = rich();
    const card = CARDS.find((c) => c.rarity === "epic" && !c.cosmetic)!;
    const ids = [1, 2, 3].map(() => loot.craft(s, card.id)!);
    for (const g of s.loot.items) delete g.fresh;
    s.loot.guard = "epic";
    expect(loot.spares(s)).toEqual([]);
    expect(loot.scrap(s, [ids[0]])).toBe(0);
    s.loot.guard = null;
    s.loot.bulk = "rare";
    expect(loot.spares(s)).toEqual([]);
    s.loot.bulk = "epic";
    expect(loot.spares(s)).toHaveLength(2);
  });
});

describe("save version 3", () => {
  it("adds the new parts to older saves and keeps everything they had", () => {
    const s = rich();
    loot.wear(s, loot.craft(s, CARDS[0].id)!);
    s.rings = 9;
    s.inductions = 3;
    s.coins = 1234;
    const old = copy(s) as unknown as Record<string, unknown> & { loot: Record<string, unknown> };
    old.version = 2;
    for (const k of ["builds", "tips", "hallReady"]) delete old[k];
    delete old.loot.guard;
    delete old.loot.bulk;
    const v = validate(old)!;
    expect(v.version).toBe(SAVE_VERSION);
    for (const k of [
      "coins",
      "rings",
      "inductions",
      "upgrades",
      "owned",
      "equipped",
      "bestFt",
    ] as const)
      expect(v[k]).toEqual(s[k]);
    expect(v.loot).toEqual(s.loot);
    expect(v.builds.every((b) => b.gear === null)).toBe(true);
  });
  it("sets an unreadable save aside instead of losing it", () => {
    const m = new Map([["going-yard/save", '{"version":99,"upgrades":{},"coins":7}']]);
    const saves = new SaveManager({
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, v),
      removeItem: (k) => void m.delete(k),
    });
    const s = saves.load();
    saves.save(s);
    saves.save(s);
    expect([...m.values()].some((v) => v.includes('"coins":7'))).toBe(true);
  });
  it("lets a career that already qualified for the Hall use the old bar once", () => {
    const old = copy(newSave()) as unknown as Record<string, unknown>;
    Object.assign(old, { version: 2, bestFt: 1.2e6, allTimeFt: 1.2e6, inductions: 4 });
    const p = new Progress(new SaveManager(null));
    p.replace(validate(old)!);
    expect(p.hallBar).toBeGreaterThan(1.2e6);
    expect(p.canInduct).toBe(true);
    expect(p.induct()).toBe(true);
    p.data.bestFt = 1.2e6;
    expect(p.canInduct).toBe(false);
  });
});

describe("the advisor", () => {
  it("goes by results, not rarity", () => {
    const s = rich();
    // A mythic cannot beat its way in on color alone: every choice must hold up in the simulator.
    for (const c of CARDS.filter(
      (c) => !c.cosmetic && ["common", "rare", "mythic"].includes(c.rarity),
    ))
      loot.craft(s, c.id);
    const r = run(s, "distance");
    expect(r.after.feet).toBeGreaterThan(r.before.feet);
    expect(builds.keep(s, "distance", r.gear, r.powers)).toBe(true);
  }, 60_000);
  it("answers different goals differently and earns the most when asked to", () => {
    const s = rich();
    for (const c of CARDS.filter((c) => c.set === "gold" || c.set === "power")) loot.craft(s, c.id);
    const far = run(s, "distance");
    const paid = run(s, "fortune");
    expect(paid.gear).not.toEqual(far.gear);
    expect(paid.after.coins).toBeGreaterThan(far.after.coins);
    expect(far.after.feet).toBeGreaterThan(paid.after.feet);
  }, 60_000);
  it("gives the same answer twice and leaves the save alone", () => {
    const s = rich();
    for (const c of CARDS.filter((c) => c.set === "bounce")) loot.craft(s, c.id);
    const before = copy(s);
    expect(run(s, "bounce")).toEqual(run(s, "bounce"));
    expect(copy(s)).toEqual(before);
  }, 60_000);
});

describe("balance rules", () => {
  it("Golden Glove out-earns every other full set at every stage", () => {
    for (const [level, record] of [
      [8, 5e3],
      [25, 2e5],
      [45, 5e6],
    ]) {
      const pay = SETS.map((set) => {
        const s = rich(level);
        s.bestFt = record;
        for (const c of CARDS.filter((c) => c.set === set.id)) loot.wear(s, loot.craft(s, c.id)!);
        return {
          id: set.id,
          coins: trial(s, { gear: s.equipped, powers: [] }, "fortune", 24).coins,
        };
      }).sort((a, b) => b.coins - a.coins);
      expect(pay[0].id).toBe("gold");
    }
  }, 60_000);
  it("tapering keeps every level and ring worth something", () => {
    for (let i = 1; i < 300; i++) {
      expect(ringWeight(i + 1)).toBeGreaterThan(ringWeight(i));
      expect(ringWeight(i)).toBeLessThanOrEqual(i);
      expect(soften(i + 1, SOFT.power)).toBeGreaterThan(soften(i, SOFT.power));
    }
    expect(ringWeight(5)).toBe(5);
    expect(hallBar(0)).toBe(1e6);
    for (let i = 0; i < 40; i++) expect(hallBar(i + 1)).toBeGreaterThan(hallBar(i));
  });
  it("a new record never makes packs harder to afford", () => {
    const s = newSave();
    s.allTimeFt = 1e12;
    for (const p of PACKS) {
      let last = Infinity;
      for (const ft of [1e3, 1e4, 1e5, 1e6, 1e8]) {
        if (ft < p.unlockFt) continue;
        s.bestFt = ft;
        const hits = loot.packPrice(s, p.id) / ft ** 0.565;
        expect(hits).toBeLessThan(last * 1.03);
        last = hits;
      }
    }
  });
});

describe("a flight's story", () => {
  it("accounts for all the ground it covered", () => {
    const s = rich(30);
    const st = computeStats(s);
    for (let i = 0; i < 12; i++) {
      const rng = new Rng(i);
      const f = new Flight(launchFor("great", 0, st, rng), st, i + 1, ["rocket", "meteor"]);
      autoplay(f, rng, 0.6);
      const sum = Object.values(f.reach).reduce((a, b) => a + b, 0);
      expect(Math.abs(sum - f.x)).toBeLessThan(4);
    }
  });
  it("rewards a last-instant Power Bounce over an early one", () => {
    const fly = (lead: number) => {
      const st = computeStats(rich(12));
      const f = new Flight(launchFor("great", 0, st, new Rng(1)), st, 3, []);
      while (!f.done && (f.vy > 0 || f.timeToGround() > lead)) {
        f.objects.length = 0;
        f.step(1 / 120);
      }
      expect(f.tap()).toBe("power");
      while (!f.done && !f.powerBounces) f.step(1 / 120);
      return f;
    };
    const late = fly(0.03);
    const early = fly(0.15);
    expect(late.sweetBounces).toBe(1);
    expect(early.sweetBounces).toBe(0);
    expect(late.vx).toBeGreaterThan(early.vx);
  });
  it("still ends in good time where gravity is weak", () => {
    const st = computeStats(rich(70));
    for (let i = 0; i < 6; i++) {
      const rng = new Rng(40 + i);
      const f = new Flight(launchFor("legendary", 0, st, rng), st, 50 + i, ["rocket", "gravity"]);
      autoplay(f, rng, 0.9);
      expect(f.time).toBeLessThan(85);
    }
  });
});
