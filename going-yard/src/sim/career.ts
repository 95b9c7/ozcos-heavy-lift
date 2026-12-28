import { ABILITIES } from "../config/abilities";
import { PHYSICS } from "../config/balance";
import { CARD } from "../config/cards";
import { ITEMS, SLOTS, type Slot, type StatKey } from "../config/equipment";
import { TIERS, type TierId } from "../config/packs";
import { UPGRADES } from "../config/upgrades";
import { Rng } from "../core/rng";
import {
  buyPack,
  claimRewards,
  levelCost,
  evolve,
  levelUp,
  mergeable,
  merge,
  openPacks,
  packPrice,
  packUnlocked,
  scrap,
  spares,
  wear,
} from "../state/loot";
import { type SaveData, newSave } from "../state/save";
import { biomeIndexAt } from "./distance";
import { eventFor } from "./events";
import { itemPrice, payout, upgradeCost } from "./economy";
import { Flight } from "./flight";
import { type Mods, itemMods, resolve } from "./gear";
import { choosePitch, classify, launchFor } from "./hitting";
import { computeStats } from "./stats";
import { hitXp, total } from "./xp";

/**
 * What a bot does with its money. "upgrades" never opens a pack or buys gear. "shop" adds shop gear.
 * "free" also opens packs it finds and earns. "packs" spends a third of its income on more.
 */
export type Style = "upgrades" | "shop" | "free" | "packs";
export interface CareerOptions {
  style?: Style;
  attempts: number;
  /** Standard deviation of tap error, in seconds. */
  skill: number;
  /** Chance of nailing each Power Bounce. */
  bounceSkill: number;
  seed: number;
  save?: SaveData;
  /** False plays every hit in ordinary weather. */
  events?: boolean;
  /** Stop as soon as the career record reaches this many feet. */
  until?: number;
}
export interface AttemptLog {
  n: number;
  ft: number;
  best: number;
  earned: number;
  quality: string;
  seconds: number;
  bought: number;
  power: number;
  /** Packs opened so far, and the total still affordable of the best tier. */
  packs: number;
  packPrice: number;
}

/** Fly one attempt headlessly, using abilities the way a sensible player would. */
export function autoplay(
  f: Flight,
  rng: Rng,
  bounceSkill: number,
  dt: number = PHYSICS.fixedDt,
): void {
  let decided = -1;
  while (!f.done && f.time < 400) {
    f.step(dt);
    f.events.length = 0;
    if (!f.rolling && f.bounces !== decided && f.vy < 0 && f.timeToGround() < 0.1) {
      decided = f.bounces;
      if (rng.chance(bounceSkill)) f.tap();
    }
    if (f.time > 1.2) {
      f.use("double");
      f.use("magnet");
      if (f.vy < 0) f.use("gravity");
      if (f.bounces > 0) f.use("superBounce");
      if (f.bounces > 1) f.use("ghost");
      if (f.bounces > 1 && f.vy < 5) f.use("meteor");
      if (f.rolling || f.vx < 25) f.use("rocket");
    }
  }
}

/** Plays a whole career: swing, collect, buy the best value, repeat. */
export function simulateCareer(o: CareerOptions): { log: AttemptLog[]; save: SaveData } {
  const rng = new Rng(o.seed);
  const save = o.save ?? newSave();
  const style = o.style ?? "shop";
  save.loot.dice = o.seed;
  const purse = { packs: 0 };
  const log: AttemptLog[] = [];
  for (let n = 1; n <= o.attempts; n++) {
    const stats = computeStats(save);
    const pitch = choosePitch(rng, save.bestFt);
    let q = classify(0, 1);
    let err = 0;
    do {
      err = rng.gauss() * o.skill * (pitch.kind === "fastball" ? 1 : 1.2);
      q = classify(err, stats.precision);
    } while (q === "miss");
    const f = new Flight(launchFor(q, err, stats, rng), stats, rng.int(1, 1e9), save.loadout, {
      event: o.events === false ? null : eventFor(save),
    });
    autoplay(f, rng, o.bounceSkill);
    const pay = payout(f, pitch, save.bestFt, save.biomes);
    save.coins += pay.total;
    save.xp += total(hitXp(f, save.bestFt, save.allTimeFt));
    save.bestFt = Math.max(save.bestFt, f.feet);
    save.allTimeFt = Math.max(save.allTimeFt, f.feet);
    save.stats.attempts++;
    for (const t of f.packs) save.loot.packs[t]++;
    claimRewards(save);
    save.biomes = Math.max(save.biomes, biomeIndexAt(f.x));
    save.loadout = ABILITIES.filter((a) => a.unlockFt <= save.bestFt)
      .slice(-2)
      .map((a) => a.id);
    if (style === "packs") {
      purse.packs += pay.total / 3;
      const best = TIERS.filter((t) => packUnlocked(save, t)).at(-1)!;
      while (purse.packs >= packPrice(save, best) && buyPack(save, best))
        purse.packs -= packPrice(save, best);
    }
    if (style === "free" || style === "packs") spendLoot(save);
    const held = style === "packs" ? Math.min(save.coins, purse.packs) : 0;
    save.coins -= held;
    const bought = shop(save, style !== "upgrades");
    save.coins += held;
    log.push({
      n,
      ft: f.feet,
      best: save.bestFt,
      earned: pay.total,
      quality: q,
      seconds: f.time,
      bought,
      power: stats.power,
      packs: TIERS.reduce((t, k) => t + save.loot.opened[k], 0),
      packPrice: packPrice(save, TIERS.filter((t) => packUnlocked(save, t)).at(-1)!),
    });
    if (o.until && save.bestFt >= o.until) break;
  }
  return { log, save };
}

/** How much a bot values each stat. */
const VALUE: Mods = {
  power: 2,
  batSpeed: 2,
  aero: 1,
  bounce: 1,
  earn: 1,
  luck: 2,
  crit: 1,
  momentum: 0.4,
  precision: 0.5,
  control: 0.5,
  critPower: 0.2,
  boost: 0.3,
  tough: 0.3,
  env: 0.4,
};
export const worth = (m: Mods): number =>
  (Object.entries(m) as [StatKey, number][]).reduce((s, [k, v]) => s + v * (VALUE[k] ?? 0), 0);
const wornWorth = (save: SaveData, slot: Slot): number => {
  const r = resolve(save.loot.items, save.equipped[slot])!;
  return worth(r.item ? itemMods(r.item) : r.def.mods);
};

/** Opens everything, wears whatever is better, clears spares and levels what is worn. */
function spendLoot(save: SaveData): void {
  for (const t of TIERS as TierId[]) while (openPacks(save, t, 1)) save.loot.reveal = null;
  for (const g of save.loot.items) {
    delete g.fresh;
    const c = CARD[g.card];
    if (worth(itemMods(g)) > wornWorth(save, c.slot)) wear(save, g.id);
  }
  const worn = SLOTS.map((s) => save.loot.items.find((i) => i.id === save.equipped[s.id])).filter(
    (g) => g !== undefined,
  );
  for (const g of worn) while (mergeable(save, g).length && merge(save, g.id));
  const extra = spares(save);
  if (extra.length)
    scrap(
      save,
      extra.map((g) => g.id),
    );
  for (const g of worn) while (evolve(save, g.id));
  for (const g of worn) while (levelCost(g) <= save.loot.tokens && levelUp(save, g.id));
}

/** Greedy but human: grab gear once affordable, otherwise the cheapest upgrade. */
function shop(save: SaveData, gear: boolean): number {
  let bought = 0;
  for (const i of gear ? ITEMS : []) {
    if (i.rings || i.rank || save.owned.includes(i.id) || i.unlockFt > save.bestFt) continue;
    const price = itemPrice(i);
    if (price > save.coins) continue;
    save.coins -= price;
    save.owned.push(i.id);
    if (worth(i.mods) > wornWorth(save, i.slot)) save.equipped[i.slot] = i.id;
    bought++;
  }
  for (;;) {
    const next = UPGRADES.filter((u) => save.upgrades[u.id] < u.max)
      .map((u) => ({ u, cost: upgradeCost(u, save.upgrades[u.id]) }))
      .sort((a, b) => a.cost - b.cost)[0];
    if (!next || next.cost > save.coins) return bought;
    save.coins -= next.cost;
    save.upgrades[next.u.id]++;
    bought++;
  }
}
