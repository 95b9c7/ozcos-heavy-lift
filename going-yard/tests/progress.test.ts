import { describe, expect, it } from "vitest";
import { ITEM, ITEMS } from "../src/config/equipment";
import { UPGRADE } from "../src/config/upgrades";
import { abbreviate, feet } from "../src/core/format";
import { bulkCost, itemPrice, upgradeCost } from "../src/sim/economy";
import { Progress, nextMilestone } from "../src/state/progress";
import {
  SaveManager,
  type Storage,
  exportSave,
  importSave,
  newSave,
  validate,
} from "../src/state/save";

class Mem implements Storage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}
const KEY = "going-yard/save";

describe("saves", () => {
  it("survive a reload", () => {
    const store = new Mem();
    const p = new Progress(new SaveManager(store));
    p.data.coins = 2000;
    expect(p.buyUpgrade("strength", 10)).toBe(true);
    const again = new Progress(new SaveManager(store));
    expect(again.data.upgrades.strength).toBe(10);
    expect(again.data.coins).toBe(p.data.coins);
  });
  it("recover from the backup when the main save is damaged", () => {
    const store = new Mem();
    const m = new SaveManager(store);
    const s = newSave();
    s.coins = 5;
    m.save(s);
    s.coins = 9;
    m.save(s);
    store.setItem(KEY, "{broken");
    const fresh = new SaveManager(store);
    expect(fresh.load().coins).toBe(5);
    expect(fresh.recovered).toBe(true);
    // Saving again must not replace the good backup with the damaged file.
    fresh.save(s);
    expect(validate(JSON.parse(store.getItem(KEY + ".bak")!))!.coins).toBe(5);
  });
  it("clean up hostile or outdated values", () => {
    const s = validate({
      version: 1,
      coins: -5,
      upgrades: { strength: 1e9, luck: "x" },
      owned: ["nope", "bat-ti"],
      equipped: { bat: "ball-aero", ball: "bat-ti" },
      loadout: ["rocket", "rocket", "bad"],
      settings: { music: 40 },
      bestFt: Infinity,
    })!;
    expect(s.coins).toBe(0);
    expect(s.upgrades.strength).toBe(UPGRADE.strength.max);
    expect(s.upgrades.luck).toBe(0);
    expect(s.owned).toContain("bat-ti");
    expect(s.owned).not.toContain("nope");
    expect(s.equipped).toEqual(newSave().equipped);
    expect(s.loadout).toEqual(["rocket"]);
    expect(s.settings.music).toBe(1);
    expect(s.bestFt).toBe(0);
    for (const bad of [null, 3, [], {}, { version: 99, upgrades: {} }])
      expect(validate(bad)).toBeNull();
  });
  it("export and import round-trip", () => {
    const s = newSave();
    s.coins = 123;
    expect(importSave(exportSave(s))!.coins).toBe(123);
    expect(importSave("GY1.zzz")).toBeNull();
    expect(importSave("hello")).toBeNull();
  });
  it("work without storage", () => {
    const p = new Progress(new SaveManager(null));
    p.data.coins = 100;
    expect(p.buyUpgrade("strength", 1)).toBe(true);
  });
});

describe("shop", () => {
  it("prices bulk purchases as the sum of single ones", () => {
    const u = UPGRADE.strength;
    const sum = [3, 4, 5].reduce((t, l) => t + upgradeCost(u, l), 0);
    expect(bulkCost(u, 3, 3)).toEqual({ levels: 3, cost: sum });
    expect(bulkCost(u, 3, 99, sum + 1)).toEqual({ levels: 3, cost: sum });
    expect(bulkCost(u, u.max, 10).levels).toBe(0);
  });
  it("never overspends", () => {
    const p = new Progress(new SaveManager(null));
    p.data.coins = 39;
    expect(p.buyUpgrade("strength", 1)).toBe(false);
    expect(p.buyUpgrade("strength", "max")).toBe(false);
    p.data.coins = 777;
    expect(p.buyUpgrade("strength", "max")).toBe(true);
    expect(p.data.coins).toBeGreaterThanOrEqual(0);
  });
  it("locks gear until its distance is reached", () => {
    const p = new Progress(new SaveManager(null));
    p.data.coins = 1e9;
    expect(p.buyItem("bat-ti")).toBe(false);
    p.data.allTimeFt = 12_000;
    expect(p.buyItem("bat-ti")).toBe(true);
    expect(p.data.equipped.bat).toBe("bat-ti");
    expect(p.buyItem("bat-hall")).toBe(false);
  });
  it("gives every paid item a price and a purpose, and keeps trade-offs", () => {
    for (const i of ITEMS)
      if (i.unlockFt > 0) {
        expect(itemPrice(i)).toBeGreaterThan(0);
        expect(Object.keys(i.mods).length).toBeGreaterThan(0);
      }
    // No bat before the mythics beats another bat on every stat.
    const bats = ITEMS.filter((i) => i.slot === "bat" && !["common", "mythic"].includes(i.rarity));
    for (const a of bats)
      for (const b of bats)
        if (a !== b) {
          const keys = new Set([...Object.keys(a.mods), ...Object.keys(b.mods)]) as Set<
            keyof typeof a.mods
          >;
          expect(
            [...keys].every((k) => (a.mods[k] ?? 0) >= (b.mods[k] ?? 0)),
            `${a.id} dominates ${b.id}`,
          ).toBe(false);
        }
  });
});

describe("Hall of Fame", () => {
  it("resets the career and keeps what it promises", () => {
    const p = new Progress(new SaveManager(null));
    expect(p.induct()).toBe(false);
    Object.assign(p.data, {
      coins: 5e6,
      bestFt: 2e7,
      allTimeFt: 2e7,
      biomes: 13,
      loadout: ["meteor", "ghost"],
    });
    p.data.upgrades.strength = 50;
    p.data.owned.push("bat-ti", "acc-shades");
    p.data.achievements.push("homer");
    const rings = p.pendingRings;
    expect(rings).toBeGreaterThan(3);
    const earnBefore = p.stats.earn;
    expect(p.induct()).toBe(true);
    expect(p.data.rings).toBe(rings);
    expect(p.data.upgrades.strength).toBe(0);
    expect(p.data.bestFt).toBe(0);
    expect(p.data.allTimeFt).toBe(2e7);
    expect(p.data.owned).not.toContain("bat-ti");
    expect(p.data.owned).toEqual(expect.arrayContaining(["bat-hall", "acc-shades"]));
    expect(p.data.loadout).toEqual(["meteor", "ghost"]);
    expect(p.stats.earn).toBeGreaterThan(earnBefore);
    expect(ITEM["bat-hall"].rings).toBe(1);
  });
});

describe("display", () => {
  it("abbreviates without rounding up", () => {
    expect([0, 999, 1234, 4_567_890, 7.8e9, 999_999].map(abbreviate)).toEqual([
      "0",
      "999",
      "1.23K",
      "4.56M",
      "7.80B",
      "999K",
    ]);
    expect(abbreviate(1e40)).toMatch(/e40/);
    expect([NaN, Infinity].map(abbreviate)).toEqual(["0", "MAX"]);
    expect(feet(12_345.9)).toBe("12,345");
  });
  it("points at the next place, or the standing record", () => {
    expect(nextMilestone(100, 0).label).toBe("Ballpark Streets");
    expect(nextMilestone(100, 220)).toMatchObject({ label: "Your record", ft: 220 });
    const m = nextMilestone(1000, 0);
    expect(m.progress).toBeGreaterThan(0);
    expect(m.progress).toBeLessThan(1);
    expect(nextMilestone(6e8, 0).ft).toBe(1e9);
  });
});
