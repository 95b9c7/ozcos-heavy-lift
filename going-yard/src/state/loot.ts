import { CARD, type CardDef } from "../config/cards";
import { type Rarity, SLOTS, STARTERS, type StatKey, rankOf } from "../config/equipment";
import {
  LOCKER_SIZE,
  MAX_LEVEL,
  PACK,
  PACK_PRICE_RISE,
  POLISH,
  REPEATS,
  REWARDS,
  type TierId,
  TIERS,
  TOKENS,
} from "../config/packs";
import { EVOLVE, FORM, TOP_FORM } from "../config/evolve";
import { RANKS, rankAt } from "../config/ranks";
import type { Flight } from "../sim/flight";
import { Rng, hash2 } from "../core/rng";
import { payoutFor, tidy } from "../sim/economy";
import { type GearItem, itemMods, rating, rollMods, rollModifier, rollPack } from "../sim/gear";
import type { Build, Reveal, SaveData } from "./save";

/**
 * Every change to packs, copies and tokens. Each function checks, then applies the whole change to
 * the save in one go, and reports failure without touching anything. Callers commit afterwards.
 */

/** Advances the saved dice once per action, so results are fixed before anything is shown. */
function dice(s: SaveData): Rng {
  s.loot.dice = hash2(s.loot.dice, 0x5eed);
  return new Rng(s.loot.dice);
}
const earn = (s: SaveData, n: number) => {
  s.loot.tokens += n;
  s.loot.tokensEarned += n;
};
export const find = (s: SaveData, id: string): GearItem | undefined =>
  s.loot.items.find((i) => i.id === id);
export const cardOf = (g: GearItem): CardDef => CARD[g.card];
export const isWorn = (s: SaveData, g: GearItem): boolean => s.equipped[cardOf(g).slot] === g.id;
/** The first saved build that uses this copy. */
export const buildWith = (s: SaveData, g: GearItem): Build | undefined =>
  s.builds.find((b) => b.gear?.[cardOf(g).slot] === g.id);
/** Never used up by merging or dismantling. */
export const isSafe = (s: SaveData, g: GearItem): boolean =>
  !!g.fav || !!g.lock || !!g.stage || isWorn(s, g) || !!buildWith(s, g);
/** Too good to dismantle under the player's own locker rule. Merging copies is still fine. */
export const isGuarded = (s: SaveData, g: GearItem): boolean =>
  s.loot.guard !== null && rankOf(cardOf(g).rarity) >= rankOf(s.loot.guard);

function addItem(s: SaveData, card: string, mods: GearItem["mods"]): Reveal {
  const l = s.loot;
  const item: GearItem = {
    id: "g" + l.nextId++,
    card,
    mods,
    level: 0,
    at: Date.now(),
    fresh: true,
  };
  l.items.push(item);
  const first = l.seen[card] === undefined;
  if (first) l.seen[card] = item.at;
  return { item: item.id, first };
}

// -------------------------------------------------------------------- packs

export const packUnlocked = (s: SaveData, t: TierId): boolean => s.allTimeFt >= PACK[t].unlockFt;
/**
 * Starts at the payout where the pack unlocks and rises more slowly than income does, so a new
 * record always leaves packs easier to afford, never harder.
 */
export const packPrice = (s: SaveData, t: TierId): number => {
  const start = payoutFor(Math.max(PACK[t].unlockFt, 300));
  const now = payoutFor(Math.max(s.bestFt, PACK[t].unlockFt, 300));
  return tidy(PACK[t].price * start * (now / start) ** PACK_PRICE_RISE);
};
export const packCount = (s: SaveData): number => TIERS.reduce((n, t) => n + s.loot.packs[t], 0);

export function buyPack(s: SaveData, t: TierId): boolean {
  const price = packPrice(s, t);
  if (!packUnlocked(s, t) || s.coins < price) return false;
  s.coins -= price;
  s.stats.coinsSpent += price;
  s.loot.packs[t]++;
  return true;
}
/** How many of this tier can be opened now, given stock and room in the locker. */
export const openable = (s: SaveData, t: TierId, want = 1): number =>
  Math.max(
    0,
    Math.min(
      want,
      s.loot.packs[t],
      Math.floor((LOCKER_SIZE - s.loot.items.length) / PACK[t].cards),
    ),
  );
/** Contents are decided and stored here. The animation that follows only shows them. */
export function openPacks(s: SaveData, t: TierId, want = 1, force?: Rarity): boolean {
  const n = openable(s, t, want);
  if (n < 1 || s.loot.reveal) return false;
  const l = s.loot;
  const cards: Reveal[] = [];
  for (let i = 0; i < n; i++) {
    const { pulls, dry } = rollPack(t, l.dry[t], dice(s), force);
    l.packs[t]--;
    l.opened[t]++;
    l.dry[t] = dry;
    earn(s, PACK[t].tokens);
    for (const p of pulls) {
      if ("tokens" in p) {
        l.pulled[p.rarity]++;
        earn(s, p.tokens);
        cards.push(p);
      } else {
        l.pulled[CARD[p.card].rarity]++;
        cards.push(addItem(s, p.card, p.mods));
      }
    }
  }
  l.reveal = { tier: t, packs: n, cards };
  return true;
}

export interface Granted {
  label: string;
  tier?: TierId;
  packs: number;
  tokens: number;
}
/** Hands over every reward that is due. Safe to call at any time. */
export function claimRewards(s: SaveData): Granted[] {
  const out: Granted[] = [];
  const l = s.loot;
  const give = (g: Granted) => {
    if (g.tier) l.packs[g.tier] += g.packs;
    earn(s, g.tokens);
    out.push(g);
  };
  for (const r of REWARDS)
    if (!l.claimed.includes(r.id) && r.when(s)) {
      l.claimed.push(r.id);
      give({
        label: r.label,
        tier: r.tier,
        packs: r.tier ? (r.packs ?? 1) : 0,
        tokens: r.tokens ?? 0,
      });
    }
  for (const r of REPEATS) {
    const due = Math.floor(r.value(s) / r.every) - l.repeats[r.id];
    if (due > 0) {
      l.repeats[r.id] += due;
      give({ label: r.label, tier: r.tier(s), packs: due, tokens: 0 });
    }
  }
  return out;
}

// ------------------------------------------------------------------- copies

export function wear(s: SaveData, id: string): boolean {
  const g = find(s, id);
  if (!g) return false;
  s.equipped[cardOf(g).slot] = id;
  delete g.fresh;
  return true;
}
export function takeOff(s: SaveData, id: string): boolean {
  const g = find(s, id);
  if (!g || !isWorn(s, g)) return false;
  s.equipped[cardOf(g).slot] = STARTERS[cardOf(g).slot];
  return true;
}
export const scrapValue = (g: GearItem): number => {
  // Always less than the cheapest way of gaining those levels, by tokens or by merging.
  return Math.floor(TOKENS[cardOf(g).rarity].scrap * (1 + g.level * 0.5));
};
/** All or nothing: refuses if any copy is worn, kept, in a build, protected or missing. */
export function scrap(s: SaveData, ids: readonly string[]): number {
  const set = new Set(ids);
  const list = s.loot.items.filter((i) => set.has(i.id));
  if (!list.length || list.length !== set.size || list.some((g) => isSafe(s, g) || isGuarded(s, g)))
    return 0;
  const gain = list.reduce((n, g) => n + scrapValue(g), 0);
  s.loot.items = s.loot.items.filter((i) => !set.has(i.id));
  s.loot.scrapped += list.length;
  earn(s, gain);
  return gain;
}
/** Weaker copies safe to clear in one go: never worn, kept, new, in a build or protected. */
export function spares(s: SaveData, upTo: Rarity = s.loot.bulk): GearItem[] {
  const best = new Map<string, GearItem>();
  const better = (a: GearItem, b: GearItem) =>
    rating(itemMods(a)) > rating(itemMods(b)) || (isSafe(s, a) && !isSafe(s, b));
  for (const g of s.loot.items) {
    const b = best.get(g.card);
    if (!b || better(g, b)) best.set(g.card, g);
  }
  return s.loot.items.filter(
    (g) =>
      best.get(g.card) !== g &&
      !isSafe(s, g) &&
      !isGuarded(s, g) &&
      !g.fresh &&
      rankOf(cardOf(g).rarity) <= rankOf(upTo),
  );
}
const pay = (s: SaveData, n: number): boolean => {
  if (s.loot.tokens < n) return false;
  s.loot.tokens -= n;
  return true;
};
export const levelCost = (g: GearItem): number => TOKENS[cardOf(g).rarity].level * (g.level + 1);
export const canLevel = (g: GearItem): boolean => !cardOf(g).cosmetic && g.level < MAX_LEVEL;
export function levelUp(s: SaveData, id: string): boolean {
  const g = find(s, id);
  if (!g || !canLevel(g) || !pay(s, levelCost(g))) return false;
  g.level++;
  return true;
}
/** Other copies of the same card that can be merged into this one. Weakest first. */
export const mergeable = (s: SaveData, g: GearItem): GearItem[] =>
  s.loot.items
    .filter((o) => o !== g && o.card === g.card && !isSafe(s, o))
    .sort((a, b) => a.level - b.level || rating(itemMods(a)) - rating(itemMods(b)));
/** Uses up one spare copy for a free level. The better roll of each shared modifier is kept. */
export function merge(s: SaveData, id: string): boolean {
  const g = find(s, id);
  if (!g || !canLevel(g)) return false;
  const [fuel] = mergeable(s, g);
  if (!fuel) return false;
  for (const m of g.mods) {
    const same = fuel.mods.find((f) => f[0] === m[0]);
    if (same) m[1] = Math.max(m[1], same[1]);
  }
  g.level = Math.min(MAX_LEVEL, Math.max(g.level, fuel.level) + 1);
  s.loot.items = s.loot.items.filter((i) => i !== fuel);
  return true;
}
export interface Need {
  text: string;
  have: number;
  goal: number;
}
/** What the next form still needs. Null when there is none. */
export function evolveNeeds(s: SaveData, g: GearItem): Need[] | null {
  const c = cardOf(g);
  const at = g.stage ?? 0;
  if (!c.unique || at >= TOP_FORM) return null;
  const e = EVOLVE[c.unique];
  const list: Need[] = [
    { text: e.mission.text, have: g.feat ?? 0, goal: e.mission.goal[at] },
    { text: "Card level", have: g.level, goal: FORM.level[at] },
    { text: "Spare copy to merge in", have: mergeable(s, g).length, goal: FORM.copies[at] },
    {
      text: `Career rank: ${RANKS[FORM.rank[at] - 1].name}`,
      have: rankAt(s.xp) + 1,
      goal: FORM.rank[at],
    },
    { text: "Clubhouse Tokens", have: s.loot.tokens, goal: FORM.tokens[c.rarity]![at] },
  ];
  if (FORM.inductions[at])
    list.push({ text: "Hall of Fame inductions", have: s.inductions, goal: FORM.inductions[at] });
  return list;
}
/** Turns a copy into its next form. The copy, its level and every roll stay as they are. */
export function evolve(s: SaveData, id: string): boolean {
  const g = find(s, id);
  const needs = g && evolveNeeds(s, g);
  if (!g || !needs || needs.some((n) => n.have < n.goal)) return false;
  const c = cardOf(g);
  const at = g.stage ?? 0;
  const fuel = mergeable(s, g).slice(0, FORM.copies[at]);
  if (!pay(s, FORM.tokens[c.rarity]![at])) return false;
  s.loot.items = s.loot.items.filter((i) => !fuel.includes(i));
  const rng = dice(s);
  const key = rollModifier(
    c,
    rng,
    g.mods.map((m) => m[0]),
  );
  // Never a dud: an evolved card's new modifier starts in the better half.
  g.mods.push([key, Math.round((0.5 + rng.next() / 2) * 1000) / 1000]);
  g.stage = g.form = at + 1;
  return true;
}
/** Wears a form already reached. Free, and as often as you like. */
export function setForm(s: SaveData, id: string, form: number): boolean {
  const g = find(s, id);
  if (!g || form < 0 || form > (g.stage ?? 0)) return false;
  g.form = form;
  return true;
}
/** Counts a finished Classic hit towards the missions of everything worn. */
export function practise(s: SaveData, f: Flight, record: boolean): void {
  for (const ref of Object.values(s.equipped)) {
    const g = find(s, ref);
    const u = g && cardOf(g).unique;
    if (u) g.feat = (g.feat ?? 0) + EVOLVE[u].mission.of(f, record);
  }
}
export const tuneCost = (g: GearItem): number => TOKENS[cardOf(g).rarity].tune;
/** Swaps one modifier for a different one with a new roll. */
export function reroll(s: SaveData, id: string, index: number): StatKey | null {
  const g = find(s, id);
  if (!g?.mods[index] || !pay(s, tuneCost(g))) return null;
  const rng = dice(s);
  const key = rollModifier(
    cardOf(g),
    rng,
    g.mods.map((m) => m[0]),
  );
  g.mods[index] = [key, Math.round(rng.next() * 1000) / 1000];
  return key;
}
/** Moves one roll halfway to perfect. No luck involved. */
export function polish(s: SaveData, id: string, index: number): boolean {
  const m = find(s, id)?.mods[index];
  if (!m || m[1] > 0.99 || !pay(s, tuneCost(find(s, id)!))) return false;
  const next = m[1] + (1 - m[1]) * POLISH;
  m[1] = next > 0.97 ? 1 : Math.round(next * 1000) / 1000;
  return true;
}
/** Any card can be made once packs that hold it are unlocked. */
export const canCraft = (s: SaveData, c: CardDef): boolean => packUnlocked(s, c.from);
export const craftCost = (c: CardDef): number => TOKENS[c.rarity].craft;
export function craft(s: SaveData, cardId: string): string | null {
  const c = CARD[cardId];
  if (!c || !canCraft(s, c) || s.loot.items.length >= LOCKER_SIZE || !pay(s, craftCost(c)))
    return null;
  const r = addItem(s, cardId, rollMods(c, dice(s)));
  s.loot.crafted++;
  return "item" in r ? r.item : null;
}

/** Anything about the inventory that should be impossible. Used by tests and the debug panel. */
export function lootProblems(s: SaveData): string[] {
  const l = s.loot;
  const bad: string[] = [];
  const count = (o: object, name: string) => {
    for (const [k, v] of Object.entries(o))
      if (!Number.isInteger(v) || v < 0) bad.push(`${name}.${k} is ${v}`);
  };
  count(l.packs, "packs");
  count(l.dry, "dry");
  count(l.opened, "opened");
  count({ tokens: l.tokens, nextId: l.nextId }, "loot");
  if (!(s.coins >= 0)) bad.push(`coins are ${s.coins}`);
  if (new Set(l.items.map((i) => i.id)).size !== l.items.length) bad.push("repeated item id");
  for (const g of l.items) {
    if (!CARD[g.card]) bad.push(`${g.id} has no card`);
    else
      for (const v of Object.values(itemMods(g)))
        if (!Number.isFinite(v) || v < 0) bad.push(`${g.id} has a bad stat`);
    if (new Set(g.mods.map((m) => m[0])).size !== g.mods.length)
      bad.push(`${g.id} repeats a modifier`);
  }
  for (const { id } of SLOTS) {
    const g = find(s, s.equipped[id]);
    if (s.equipped[id].startsWith("g") && /^g\d+$/.test(s.equipped[id]) && !g)
      bad.push(`${id} wears a missing item`);
  }
  return bad;
}
