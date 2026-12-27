import { ABILITIES } from "../config/abilities";
import { PHYSICS } from "../config/balance";
import { ITEMS, type Slot } from "../config/equipment";
import { UPGRADES } from "../config/upgrades";
import { Rng } from "../core/rng";
import { type SaveData, newSave } from "../state/save";
import { biomeIndexAt } from "./distance";
import { itemPrice, payout, upgradeCost } from "./economy";
import { Flight } from "./flight";
import { choosePitch, classify, launchFor } from "./hitting";
import { computeStats } from "./stats";

export interface CareerOptions {
  attempts: number;
  /** Standard deviation of tap error, in seconds. */
  skill: number;
  /** Chance of nailing each Power Bounce. */
  bounceSkill: number;
  seed: number;
  save?: SaveData;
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
}

/** Fly one attempt headlessly, using abilities the way a sensible player would. */
export function autoplay(f: Flight, rng: Rng, bounceSkill: number): void {
  let decided = -1;
  while (!f.done && f.time < 400) {
    f.step(PHYSICS.fixedDt);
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
    const f = new Flight(launchFor(q, err, stats, rng), stats, rng.int(1, 1e9), save.loadout);
    autoplay(f, rng, o.bounceSkill);
    const pay = payout(f, pitch, save.bestFt, save.biomes);
    save.coins += pay.total;
    save.bestFt = Math.max(save.bestFt, f.feet);
    save.biomes = Math.max(save.biomes, biomeIndexAt(f.x));
    save.loadout = ABILITIES.filter((a) => a.unlockFt <= save.bestFt)
      .slice(-2)
      .map((a) => a.id);
    log.push({
      n,
      ft: f.feet,
      best: save.bestFt,
      earned: pay.total,
      quality: q,
      seconds: f.time,
      bought: shop(save),
      power: stats.power,
    });
  }
  return { log, save };
}

/** Greedy but human: grab gear once affordable, otherwise the cheapest upgrade. */
function shop(save: SaveData): number {
  let bought = 0;
  for (const i of ITEMS) {
    if (i.rings || save.owned.includes(i.id) || i.unlockFt > save.bestFt) continue;
    const price = itemPrice(i);
    if (price > save.coins) continue;
    save.coins -= price;
    save.owned.push(i.id);
    const worth = (id: string) => {
      const m = ITEMS.find((x) => x.id === id)!.mods;
      return (
        (m.power ?? 0) * 2 +
        (m.batSpeed ?? 0) * 2 +
        (m.aero ?? 0) +
        (m.bounce ?? 0) +
        (m.earn ?? 0) +
        (m.luck ?? 0) * 2 +
        (m.crit ?? 0) +
        (m.momentum ?? 0) * 0.4
      );
    };
    if (worth(i.id) > worth(save.equipped[i.slot as Slot])) save.equipped[i.slot as Slot] = i.id;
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
