import { describe, expect, it } from "vitest";
import { CARD, CARDS, PAGES, SETS } from "../src/config/cards";
import { RARITIES, type Rarity, STARTERS, type StatKey, rankOf } from "../src/config/equipment";
import {
  CAPS,
  LOCKER_SIZE,
  MOD_COUNT,
  MOD_KEYS,
  PACK,
  PACKS,
  TOKENS,
  configProblems,
} from "../src/config/packs";
import { UPGRADES } from "../src/config/upgrades";
import { Rng } from "../src/core/rng";
import { autoplay } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { choosePitch, launchFor } from "../src/sim/hitting";
import { type GearItem, itemMods, rollMods, rollPack, wornGear } from "../src/sim/gear";
import { computeStats } from "../src/sim/stats";
import * as loot from "../src/state/loot";
import { Progress } from "../src/state/progress";
import {
  SAVE_VERSION,
  SaveManager,
  type SaveData,
  type Storage,
  exportSave,
  importSave,
  newSave,
  validate,
} from "../src/state/save";

const { craft, wear } = loot;

class Mem implements Storage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}
const rich = (): SaveData => {
  const s = newSave();
  s.loot.dice = 5;
  s.coins = 1e12;
  s.allTimeFt = s.bestFt = 6e6;
  s.loot.tokens = 1e6;
  return s;
};
const give = (s: SaveData, card: string, level = 0, roll = 0.5): GearItem => {
  const c = CARD[card];
  const g: GearItem = {
    id: "g" + s.loot.nextId++,
    card,
    mods: rollMods(c, new Rng(s.loot.nextId)).map(([k]) => [k, roll]),
    level,
    at: 1,
  };
  s.loot.items.push(g);
  s.loot.seen[card] ??= 1;
  return g;
};

describe("pack tables", () => {
  it("add up and hold what they promise", () => expect(configProblems()).toEqual([]));
  it("get better with every tier", () => {
    const quality = PACKS.map((p) => RARITIES.reduce((s, r, i) => s + p.odds[r] * i, 0));
    expect([...quality].sort((a, b) => a - b)).toEqual(quality);
  });
  it.each(PACKS.map((p) => p.id))("%s rolls match the listed odds", (tier) => {
    // The guarantee is held off, so this measures the table itself.
    const rng = new Rng(11);
    const n = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
    const packs = 6000;
    for (let i = 0; i < packs; i++)
      for (const c of rollPack(tier, 0, rng).pulls)
        n["tokens" in c ? c.rarity : CARD[c.card].rarity]++;
    const cards = packs * PACK[tier].cards;
    for (const r of RARITIES) {
      const p = PACK[tier].odds[r] / 100;
      if (!p) expect(n[r]).toBe(0);
      else
        expect(Math.abs(n[r] / cards - p), r).toBeLessThan(4.5 * Math.sqrt((p * (1 - p)) / cards));
    }
  });
  it.each(PACKS.map((p) => p.id))("%s keeps its guarantee", (tier) => {
    const { rarity, within } = PACK[tier].pity;
    const rng = new Rng(3);
    let dry = 0;
    let since = 0;
    for (let i = 0; i < 4000; i++) {
      const r = rollPack(tier, dry, rng);
      dry = r.dry;
      const hit = r.pulls.some(
        (c) => rankOf("tokens" in c ? c.rarity : CARD[c.card].rarity) >= rankOf(rarity),
      );
      since = hit ? 0 : since + 1;
      expect(since).toBeLessThan(within);
      expect(dry).toBe(since);
    }
  });
});

describe("cards", () => {
  it("roll the right number of different modifiers, and copies differ", () => {
    const rng = new Rng(1);
    for (const c of CARDS) {
      const rolls = Array.from({ length: 12 }, () => rollMods(c, rng));
      for (const m of rolls) {
        expect(m.length).toBe(c.cosmetic ? 0 : MOD_COUNT[c.rarity]);
        expect(new Set(m.map((x) => x[0])).size).toBe(m.length);
        for (const [k, v] of m) {
          expect(MOD_KEYS).toContain(k);
          expect(v >= 0 && v <= 1).toBe(true);
        }
      }
      if (!c.cosmetic) expect(new Set(rolls.map((r) => JSON.stringify(r))).size).toBeGreaterThan(6);
    }
  });
  it("cosmetics never change a stat", () => {
    const s = rich();
    const before = JSON.stringify(computeStats(s));
    s.loot.seen = {};
    for (const c of CARDS.filter((x) => x.cosmetic)) {
      const g = give(s, c.id);
      s.loot.seen = {};
      expect(loot.wear(s, g.id)).toBe(true);
    }
    expect(JSON.stringify(computeStats(s))).toBe(before);
  });
  it("no combination breaks the ceilings", () => {
    // Every slot filled with the best card, perfect rolls, top level, all on one stat.
    for (const stat of MOD_KEYS) {
      const s = rich();
      for (const slot of ["bat", "ball", "gloves", "cleats", "uniform", "helmet"]) {
        const c = CARDS.filter((x) => x.slot === slot).sort(
          (a, b) => rankOf(b.rarity) - rankOf(a.rarity),
        )[0];
        const g = give(s, c.id, 5, 1);
        if (!g.mods.some((m) => m[0] === stat)) g.mods[0] = [stat, 1];
        loot.wear(s, g.id);
      }
      const w = wornGear(s.equipped, s.loot.items);
      for (const [k, v] of Object.entries(w.pack) as [StatKey, number][]) {
        expect(v).toBeLessThan(CAPS[k]);
        expect(v).toBeGreaterThanOrEqual(0);
      }
      for (const v of Object.values(computeStats(s)))
        if (typeof v === "number") expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
  });
  it("set bonuses switch on at two and four pieces", () => {
    for (const set of SETS) {
      const s = rich();
      const pieces = CARDS.filter((c) => c.set === set.id);
      const slots = new Map(pieces.map((c) => [c.slot, c]));
      expect(slots.size).toBe(6);
      const seen: number[] = [];
      for (const c of slots.values()) {
        const before = computeStats(s);
        loot.wear(s, give(s, c.id).id);
        const w = wornGear(s.equipped, s.loot.items);
        seen.push(w.sets.find((x) => x.set === set)!.count);
        expect(computeStats(s)).not.toEqual(before);
      }
      expect(seen).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });
});

describe("opening packs", () => {
  it("banks everything before anything is shown, so a reload loses and repeats nothing", () => {
    const store = new Mem();
    const p = new Progress(new SaveManager(store));
    Object.assign(p.data, { coins: 1e9, allTimeFt: 2000, bestFt: 2000 });
    p.change(() => true); // Collect the awards this distance earns first.
    p.data.coins = 1e9;
    const price = loot.packPrice(p.data, "minor");
    expect(p.change((s) => loot.buyPack(s, "minor")).result).toBe(true);
    expect(p.data.coins).toBe(1e9 - price);
    const had = p.data.loot.packs.minor;
    expect(p.change((s) => loot.openPacks(s, "minor")).result).toBe(true);
    // The page dies here, before a single card is turned over.
    const again = new Progress(new SaveManager(store));
    expect(again.data.loot.packs.minor).toBe(had - 1);
    expect(again.data.loot.items).toEqual(p.data.loot.items);
    expect(again.data.loot.reveal).toEqual(p.data.loot.reveal);
    expect(again.data.loot.tokens).toBe(p.data.loot.tokens);
    // And the same pack can't be opened a second time while its cards are waiting.
    expect(again.change((s) => loot.openPacks(s, "minor")).result).toBe(false);
  });
  it("gives the same cards if an older copy of the save is loaded", () => {
    const s = rich();
    s.loot.packs.allstar = 1;
    const copy = importSave(exportSave(s))!;
    loot.openPacks(s, "allstar");
    loot.openPacks(copy, "allstar");
    const strip = (x: SaveData) => x.loot.items.map((i) => [i.card, i.mods]);
    expect(strip(copy)).toEqual(strip(s));
  });
  it("needs a pack, coins, distance and room", () => {
    const s = newSave();
    expect(loot.openPacks(s, "rookie")).toBe(false);
    expect(loot.buyPack(s, "rookie")).toBe(false);
    s.coins = 1e9;
    expect(loot.buyPack(s, "minor")).toBe(false);
    expect(loot.buyPack(s, "rookie")).toBe(true);
    expect(s.coins).toBeGreaterThan(0);
    while (s.loot.items.length < LOCKER_SIZE) give(s, "p-grips");
    expect(loot.openPacks(s, "rookie")).toBe(false);
    expect(s.loot.packs.rookie).toBe(1);
  });
  it("thousands of openings leave a sound inventory", () => {
    const s = rich();
    s.loot.guard = null;
    for (let i = 0; i < 1500; i++) {
      const t = PACKS[i % PACKS.length].id;
      expect(loot.buyPack(s, t)).toBe(true);
      expect(loot.openPacks(s, t)).toBe(true);
      s.loot.reveal = null;
      if (s.loot.items.length > 150) {
        for (const g of s.loot.items) delete g.fresh;
        loot.scrap(
          s,
          s.loot.items.slice(0, 120).map((g) => g.id),
        );
      }
    }
    expect(loot.lootProblems(s)).toEqual([]);
    expect(validate(JSON.parse(JSON.stringify(s)))!.loot).toEqual(s.loot);
  });
});

describe("tokens and crafting", () => {
  it("never scraps worn, favourite or locked cards, or part of a list that holds one", () => {
    const s = rich();
    const [a, b, c, d] = [0, 1, 2, 3].map(() => give(s, "p-grips"));
    loot.wear(s, a.id);
    b.fav = true;
    c.lock = true;
    const tokens = s.loot.tokens;
    for (const g of [a, b, c]) expect(loot.scrap(s, [d.id, g.id])).toBe(0);
    expect(s.loot.items.length).toBe(4);
    expect(s.loot.tokens).toBe(tokens);
    expect(loot.scrap(s, [d.id])).toBe(TOKENS.common.scrap);
    expect(loot.scrap(s, [d.id])).toBe(0);
  });
  it("spares never include the best copy, new cards, or anything legendary", () => {
    const s = rich();
    const best = give(s, "p-grips", 2);
    const plain = give(s, "p-grips");
    const fresh = give(s, "p-grips");
    fresh.fresh = true;
    give(s, "b-rubber");
    give(s, "b-rubber");
    expect(loot.spares(s)).toEqual([plain]);
    expect(loot.spares(s)).not.toContain(best);
  });
  it("can't be milked: levelling, merging or crafting then scrapping always loses tokens", () => {
    for (const r of RARITIES) {
      const c = CARDS.find((x) => x.rarity === r && !x.cosmetic)!;
      const s = rich();
      const start = s.loot.tokens;
      const id = loot.craft(s, c.id)!;
      const g = loot.find(s, id)!;
      delete g.fresh;
      while (loot.levelUp(s, id));
      expect(g.level).toBe(5);
      loot.scrap(s, [id]);
      expect(s.loot.tokens).toBeLessThan(start);
      const t = rich();
      const copies = Array.from({ length: 6 }, () => give(t, c.id));
      const apart = copies.reduce((n, x) => n + loot.scrapValue(x), 0);
      while (loot.merge(t, copies[0].id));
      expect(loot.scrapValue(copies[0])).toBeLessThan(apart);
    }
  });
  it("refuses what it can't afford and never goes negative", () => {
    const s = rich();
    s.loot.tokens = 5;
    const g = give(s, "p-thunder");
    expect(loot.levelUp(s, g.id)).toBe(false);
    expect(loot.polish(s, g.id, 0)).toBe(false);
    expect(loot.reroll(s, g.id, 0)).toBeNull();
    expect(loot.craft(s, "p-grips")).toBeNull();
    expect(s.loot.tokens).toBe(5);
    expect(g.level).toBe(0);
  });
  it("polishes to a perfect roll and rerolls into something else", () => {
    const s = rich();
    const g = give(s, "m-meteor", 0, 0);
    let n = 0;
    while (loot.polish(s, g.id, 0)) n++;
    expect(n).toBeLessThan(8);
    expect(g.mods[0][1]).toBe(1);
    const before = g.mods.map((m) => m[0]);
    const key = loot.reroll(s, g.id, 1)!;
    expect(before).not.toContain(key);
    expect(new Set(g.mods.map((m) => m[0])).size).toBe(5);
  });
  it("offers a sure way to make every card", () => {
    const s = rich();
    s.loot.tokens = 1e9;
    for (const c of CARDS) expect(loot.craft(s, c.id), c.id).toBeTruthy();
    expect(Object.keys(s.loot.seen).length).toBe(CARDS.length);
    const early = newSave();
    early.loot.tokens = 1e9;
    expect(loot.craft(early, "x-gravity")).toBeNull();
  });
});

describe("rewards", () => {
  it("arrive once each, and finishing a page pays for good", () => {
    const s = rich();
    s.loot.claimed = [];
    const first = loot.claimRewards(s);
    expect(first.length).toBeGreaterThan(5);
    expect(loot.claimRewards(s)).toEqual([]);
    const before = computeStats(s).earn;
    for (const c of PAGES[0].cards) s.loot.seen[c.id] = 1;
    expect(loot.claimRewards(s).some((r) => r.label.includes("page complete"))).toBe(true);
    expect(computeStats(s).earn).toBeGreaterThan(before);
  });
  it("survive the Hall of Fame", () => {
    const p = new Progress(new SaveManager(null));
    Object.assign(p.data, { bestFt: 2e6, allTimeFt: 2e6 });
    const g = give(p.data, "b-rubber", 2);
    loot.wear(p.data, g.id);
    p.data.loot.tokens = 77;
    p.data.loot.packs.major = 3;
    p.induct();
    expect(p.data.equipped.ball).toBe(g.id);
    expect(p.data.loot.tokens).toBeGreaterThanOrEqual(77);
    expect(p.data.loot.packs.major).toBeGreaterThanOrEqual(3);
    expect(loot.lootProblems(p.data)).toEqual([]);
  });
});

describe("older saves", () => {
  const old = () => {
    const s = JSON.parse(JSON.stringify(newSave())) as Record<string, never> & SaveData;
    delete (s as Partial<SaveData>).loot;
    for (const k of ["helmet", "trail", "impact", "flair"] as const)
      delete (s.equipped as Partial<SaveData["equipped"]>)[k];
    Object.assign(s, {
      version: 1,
      coins: 4321,
      bestFt: 90_000,
      allTimeFt: 90_000,
      biomes: 7,
      rings: 2,
      inductions: 1,
      achievements: ["perfect", "homer"],
      owned: [...Object.values(STARTERS).slice(0, 6), "bat-ti", "ball-aero", "acc-shades"],
    });
    s.equipped.bat = "bat-ti";
    s.equipped.ball = "ball-aero";
    s.upgrades.strength = 31;
    s.stats.attempts = 640;
    return s;
  };
  it("keep everything and gain a locker", () => {
    const s = validate(old())!;
    expect(s.version).toBe(SAVE_VERSION);
    expect(s).toMatchObject({ coins: 4321, bestFt: 90_000, rings: 2, inductions: 1, biomes: 7 });
    expect(s.upgrades.strength).toBe(31);
    expect(s.equipped).toMatchObject({ bat: "bat-ti", ball: "ball-aero", helmet: "helm-std" });
    expect(s.owned).toEqual(expect.arrayContaining(["bat-ti", "ball-aero", "acc-shades"]));
    expect(s.achievements).toEqual(["perfect", "homer"]);
  });
  it("receive the packs they had already earned, without a flood", () => {
    const store = new Mem();
    store.setItem("going-yard/save", JSON.stringify(old()));
    const p = new Progress(new SaveManager(store));
    const n = loot.packCount(p.data);
    expect(n).toBeGreaterThan(8);
    expect(n).toBeLessThan(25);
    expect(loot.packCount(new Progress(new SaveManager(store)).data)).toBe(n);
  });
  it("repair damaged locker data instead of dropping the save", () => {
    const s = JSON.parse(JSON.stringify(rich())) as SaveData;
    const good = give(s, "p-cannon");
    s.equipped.ball = good.id;
    s.equipped.bat = "g999";
    s.loot.items.push(
      { ...good, card: "gone" },
      { ...good },
      {
        id: "g50",
        card: "p-thunder",
        mods: [
          ["power", 9],
          ["power", 1],
          ["nope" as StatKey, 1],
        ],
        level: 99,
        at: 0,
      },
    );
    s.loot.nextId = 1;
    s.loot.tokens = -50;
    s.loot.packs.rookie = NaN;
    const v = validate(JSON.parse(JSON.stringify(s)))!;
    expect(v.loot.items.map((i) => i.id)).toEqual([good.id, "g50"]);
    expect(v.loot.items[1]).toMatchObject({ level: 5, mods: [["power", 1]] });
    expect(v.equipped.ball).toBe(good.id);
    expect(v.equipped.bat).toBe(STARTERS.bat);
    expect(v.loot.nextId).toBe(51);
    expect(v.loot.tokens).toBe(0);
    expect(loot.lootProblems(v)).toEqual([]);
    expect(Object.values(itemMods(v.loot.items[1])).every(Number.isFinite)).toBe(true);
  });
});

describe("builds", () => {
  it("has no set that is best at everything", () => {
    const hits = 24;
    const [level, record] = [25, 2e5];
    const run = (set: string) => {
      let ft = 0;
      let coins = 0;
      for (let i = 0; i < hits; i++) {
        const s = newSave();
        s.loot.dice = 1000 + Math.floor(i / 6);
        for (const u of UPGRADES) s.upgrades[u.id] = Math.min(u.max, level);
        s.bestFt = record;
        s.allTimeFt = 1e12;
        s.loot.tokens = 1e6;
        for (const c of CARDS.filter((x) => x.set === set)) wear(s, craft(s, c.id)!);
        const stats = computeStats(s);
        const rng = new Rng(5000 + i);
        const f = new Flight(launchFor("great", 0, stats, rng), stats, 9000 + i, []);
        autoplay(f, rng, 0.6);
        ft += Math.log(f.feet);
        coins += Math.log(payout(f, choosePitch(rng, record), record, 30).total);
      }
      return { ft, coins };
    };
    const r = Object.fromEntries(SETS.map((s) => [s.id, run(s.id)]));
    for (const s of SETS) {
      if (s.id === "gold") continue;
      expect(r.gold.coins, `gold earns more than ${s.id}`).toBeGreaterThan(r[s.id].coins);
      expect(r[s.id].ft, `${s.id} flies further than gold`).toBeGreaterThan(r.gold.ft);
    }
  }, 30_000);
});
