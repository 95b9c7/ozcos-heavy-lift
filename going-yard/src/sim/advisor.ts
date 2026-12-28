import { ABILITIES, ABILITY, type AbilityId } from "../config/abilities";
import { type GoalId, GOALS } from "../config/builds";
import { type CardDef, SETS } from "../config/cards";
import { ITEM, ITEMS, SLOTS, type Slot, type StatKey } from "../config/equipment";
import { Rng } from "../core/rng";
import type { SaveData } from "../state/save";
import { autoplay } from "./career";
import { payout } from "./economy";
import { Flight } from "./flight";
import { type Mods, itemMods, resolve } from "./gear";
import { QUALITY, choosePitch, classify, launchFor } from "./hitting";
import { computeStats } from "./stats";

/**
 * Recommends gear by trying it. Rarity is never considered: every candidate outfit takes the same
 * simulated swings, by a decent but human batter, and is scored on what the build is for.
 */

export interface Outfit {
  gear: Record<Slot, string>;
  powers: AbilityId[];
}
export interface Trial {
  score: number;
  /** Typical results, as geometric means so one freak hit doesn't decide it. */
  feet: number;
  coins: number;
}
export interface Advice extends Outfit {
  before: Trial;
  after: Trial;
}

const STEP = 1 / 60;
const TIMING = 0.05;
const BOUNCES = 0.5;
const PLAYED = SLOTS.filter((s) => !s.cosmetic).map((s) => s.id);

/** Same seeds for every outfit, so differences come from the gear and not from luck. */
export function trial(save: SaveData, o: Outfit, goal: GoalId, hits: number, from = 0): Trial {
  const stats = computeStats({ ...save, equipped: o.gear });
  let feet = 0;
  let coins = 0;
  let score = 0;
  for (let i = from; i < from + hits; i++) {
    const rng = new Rng(7000 + i);
    const pitch = choosePitch(rng, save.bestFt);
    const err = rng.gauss() * TIMING;
    const q = classify(err, stats.precision);
    const launch = launchFor(q === "miss" ? "poor" : q, err, stats, new Rng(8000 + i));
    const f = new Flight(launch, stats, 9000 + i, o.powers);
    autoplay(f, new Rng(9500 + i), BOUNCES, STEP);
    const ft = Math.log(f.feet + 1);
    const pay = Math.log(payout(f, pitch, save.bestFt, save.biomes).total + 1);
    feet += ft;
    coins += pay;
    score +=
      goal === "distance"
        ? ft
        : goal === "fortune"
          ? pay
          : goal === "power"
            ? Math.log(launch.speed) + ft * 0.05
            : goal === "bounce"
              ? Math.log(1 + f.x - f.carryX) + ft * 0.05
              : (QUALITY[launch.quality].pay - 1) * 2 + (launch.crit ? 0.5 : 0) + ft * 0.05;
  }
  return {
    score: score / hits,
    feet: Math.exp(feet / hits) - 1,
    coins: Math.exp(coins / hits) - 1,
  };
}

/** A long job in small pieces: yields its progress from 0 to 1 after every outfit tried. */
export function* advise(save: SaveData, goal: GoalId): Generator<number, Advice> {
  const { leans } = GOALS.find((g) => g.id === goal)!;
  const worth = (m: Mods) =>
    (Object.entries(m) as [StatKey, number][]).reduce((n, [k, v]) => n + v * (leans[k] ?? 0.1), 0);
  const refs = (slot: Slot) => [
    ...ITEMS.filter((i) => i.slot === slot && save.owned.includes(i.id)).map((i) => i.id),
    ...save.loot.items
      .filter((g) => resolve(save.loot.items, g.id)!.def.slot === slot)
      .map((g) => g.id),
  ];
  const card = (ref: string) =>
    ITEM[ref] ? null : (resolve(save.loot.items, ref)!.def as CardDef);
  const value = (ref: string) => {
    const r = resolve(save.loot.items, ref)!;
    // Special abilities do not show up in the stats, so they always earn a trial.
    return worth(r.item ? itemMods(r.item) : r.def.mods) + (card(ref)?.unique ? 0.4 : 0);
  };
  const ranked = Object.fromEntries(
    PLAYED.map((s) => [s, refs(s).sort((a, b) => value(b) - value(a))]),
  ) as Record<Slot, string[]>;

  const powers = ABILITIES.filter((a) => save.allTimeFt >= a.unlockFt).map((a) => a.id);
  const now: Outfit = { gear: { ...save.equipped }, powers: [...save.loadout] };
  const base = powers.length <= 2 ? powers : now.powers.length ? now.powers : powers.slice(-2);
  const dress = (pick: (s: Slot) => string | undefined): Outfit => ({
    gear: {
      ...now.gear,
      ...Object.fromEntries(PLAYED.map((s) => [s, pick(s) ?? ranked[s][0] ?? now.gear[s]])),
    },
    powers: base,
  });

  // Starting points: what is worn, the best piece per slot, and every set with a bonus to offer.
  const starts = [now, dress(() => undefined)];
  for (const set of SETS) {
    const piece = (s: Slot) => ranked[s].find((r) => card(r)?.set === set.id);
    if (PLAYED.filter(piece).length >= 2) starts.push(dress(piece));
  }
  const swaps = PLAYED.flatMap((s) => ranked[s].slice(0, 3).map((ref) => ({ s, ref })));
  const total = starts.length + swaps.length + Math.min(powers.length, 8) * 2 + 4;
  let done = 0;
  const seen = new Map<string, number>();
  /** Two swings at a time, so a phone keeps drawing while it works. */
  const judge = function* (o: Outfit): Generator<number, number> {
    const key = [...PLAYED.map((s) => o.gear[s]), ...o.powers].join();
    const known = seen.get(key);
    if (known !== undefined) return known;
    let score = 0;
    for (let i = 0; i < 8; i += 2) {
      score += trial(save, o, goal, 2, i).score / 4;
      yield done / total;
    }
    seen.set(key, score);
    return score;
  };

  let best = now;
  let top = -Infinity;
  const consider = function* (o: Outfit): Generator<number> {
    const score = yield* judge(o);
    if (score > top + 1e-6) [best, top] = [o, score];
  };
  for (const o of starts) {
    yield* consider(o);
    yield ++done / total;
  }
  for (const { s, ref } of swaps) {
    if (best.gear[s] !== ref) yield* consider({ ...best, gear: { ...best.gear, [s]: ref } });
    yield ++done / total;
  }
  if (powers.length > 2)
    for (const at of [0, 1])
      for (const id of powers) {
        if (!best.powers.includes(id)) {
          const pair = [...best.powers];
          pair[at] = id;
          yield* consider({ ...best, powers: pair.filter((p) => p && ABILITY[p]) });
        }
        yield ++done / total;
      }

  // Fresh swings for the comparison, so a build that got lucky in the search is not oversold.
  const compare = function* (o: Outfit): Generator<number, Trial> {
    const sum = { score: 0, feet: 0, coins: 0 };
    const parts = 12;
    for (let i = 0; i < parts; i++) {
      const t = trial(save, o, goal, 2, 100 + i * 2);
      sum.score += t.score / parts;
      sum.feet += Math.log(t.feet + 1) / parts;
      sum.coins += Math.log(t.coins + 1) / parts;
      yield Math.min(1, (done += 2 / parts) / total);
    }
    return { score: sum.score, feet: Math.exp(sum.feet) - 1, coins: Math.exp(sum.coins) - 1 };
  };
  const before = yield* compare(now);
  const after = yield* compare(best);
  // Never suggest a change that does not hold up.
  return after.score > before.score + 1e-6
    ? { ...best, before, after }
    : { ...now, before, after: before };
}
