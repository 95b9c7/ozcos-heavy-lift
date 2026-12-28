import {
  CARD,
  type CardDef,
  GEAR,
  SET,
  SETS,
  type SetDef,
  type SetId,
  type UniqueId,
} from "../config/cards";
import {
  ITEM,
  type ItemDef,
  type Rarity,
  RARITIES,
  type Slot,
  type StatKey,
  rankOf,
} from "../config/equipment";
import {
  CAPS,
  LEAN_WEIGHT,
  LEVEL_GAIN,
  MOD_COUNT,
  MOD_KEYS,
  MOD_MAX,
  MOD_RANGE,
  PACK,
  type TierId,
  kindsFor,
  TOKENS,
  pool,
} from "../config/packs";
import { FORM, formId } from "../config/evolve";
import { lerp } from "../core/math";
import type { Rng } from "../core/rng";

export type Mods = Partial<Record<StatKey, number>>;
/** One physical copy of a card. Rolls are stored as 0..1 within the rarity's range. */
export interface GearItem {
  /** Unique for the life of the save. */
  id: string;
  card: string;
  mods: [StatKey, number][];
  level: number;
  at: number;
  fav?: boolean;
  lock?: boolean;
  /** Not looked at yet. */
  fresh?: boolean;
  /** The highest evolved form reached, and the one in use. Missing means as found. */
  stage?: number;
  form?: number;
  /** Progress towards the item's own mission. */
  feat?: number;
}
/** The form a copy is worn in. */
export const formOf = (g: GearItem): number => Math.min(g.form ?? 0, g.stage ?? 0);
/** What a copy is called and looks like in its present form. */
export const shapeOf = (g: GearItem): CardDef => GEAR[formId(g.card, formOf(g))] as CardDef;
/** How many of its modifiers count: each form adds one. */
export const modsInUse = (g: GearItem): GearItem["mods"] =>
  g.mods.slice(0, MOD_COUNT[CARD[g.card].rarity] + formOf(g));
export type Pull = { card: string; mods: [StatKey, number][] } | { tokens: number; rarity: Rarity };

export const modValue = (rarity: Rarity, key: StatKey, roll: number, level = 0): number =>
  lerp(...MOD_RANGE[rarity], roll) * (MOD_MAX[key] ?? 0) * (1 + level * LEVEL_GAIN);

/** Fixed bonus and rolled modifiers together. */
export function itemMods(g: GearItem): Mods {
  const c = CARD[g.card];
  const out: Mods = {};
  for (const [k, v] of Object.entries(c.mods) as [StatKey, number][])
    out[k] = v * (1 + g.level * LEVEL_GAIN) * FORM.base[formOf(g)];
  for (const [k, roll] of modsInUse(g))
    out[k] = (out[k] ?? 0) + modValue(c.rarity, k, roll, g.level);
  return out;
}
/** A single number for sorting. Every stat counts equally at its own scale. */
export const rating = (mods: Mods): number =>
  Math.round(
    (Object.entries(mods) as [StatKey, number][]).reduce(
      (s, [k, v]) => s + v / (MOD_MAX[k] ?? 0.12),
      0,
    ) * 20,
  );

/** Any copy or shop item by the reference stored in `equipped`. */
export const resolve = (
  items: readonly GearItem[],
  ref: string,
): { def: ItemDef; item?: GearItem } | null => {
  if (ITEM[ref]) return { def: ITEM[ref] };
  const item = items.find((i) => i.id === ref);
  return item ? { def: shapeOf(item), item } : null;
};
/** What each slot looks like, as ids the renderer knows. */
export function outfit(save: {
  equipped: Record<Slot, string>;
  loot: { items: readonly GearItem[] };
}): Record<Slot, string> {
  const out = { ...save.equipped };
  for (const s of Object.keys(out) as Slot[])
    if (!GEAR[out[s]]) out[s] = resolve(save.loot.items, out[s])!.def.id;
  return out;
}

export interface WornGear {
  shop: Mods;
  /** Pack gear and set bonuses, after the ceilings. */
  pack: Mods;
  uniques: Set<UniqueId>;
  /** The evolved form of each ability worn. */
  forms: Partial<Record<UniqueId, number>>;
  sets: { set: SetDef; count: number }[];
  charges: number;
  /** Added to what coins and jackpots pay: 1 doubles them. */
  pickups: number;
  gravity: number;
  farGravity: number;
}
/** Counts in full to 60% of the ceiling, then approaches it without reaching it. */
export const taper = (v: number, cap: number): number => {
  const knee = cap * 0.6;
  return v <= knee ? v : knee + (cap - knee) * (1 - Math.exp(-(v - knee) / (cap - knee)));
};
export function wornGear(equipped: Record<Slot, string>, items: readonly GearItem[]): WornGear {
  const w: WornGear = {
    shop: {},
    pack: {},
    uniques: new Set(),
    forms: {},
    sets: [],
    charges: 0,
    pickups: 0,
    gravity: 0,
    farGravity: 0,
  };
  const add = (to: Mods, m: Mods) => {
    for (const [k, v] of Object.entries(m) as [StatKey, number][]) to[k] = (to[k] ?? 0) + v;
  };
  const counts = new Map<SetId, number>();
  for (const ref of Object.values(equipped)) {
    const r = resolve(items, ref);
    if (!r) continue;
    if (!r.item) {
      add(w.shop, r.def.mods);
      continue;
    }
    const c = r.def as CardDef;
    if (c.cosmetic) continue;
    add(w.pack, itemMods(r.item));
    if (c.unique) {
      w.uniques.add(c.unique);
      if (formOf(r.item)) w.forms[c.unique] = formOf(r.item);
    }
    if (c.set) counts.set(c.set, (counts.get(c.set) ?? 0) + 1);
  }
  for (const s of SETS) {
    const count = counts.get(s.id) ?? 0;
    if (!count) continue;
    w.sets.push({ set: s, count });
    for (const b of s.bonuses)
      if (count >= b.need) {
        if (b.mods) add(w.pack, b.mods);
        w.charges += b.charges ?? 0;
        w.pickups += b.pickups ?? 0;
        w.gravity += b.gravity ?? 0;
        w.farGravity += b.farGravity ?? 0;
      }
  }
  for (const k of Object.keys(w.pack) as StatKey[]) w.pack[k] = taper(w.pack[k]!, CAPS[k]);
  return w;
}

// ------------------------------------------------------------------ rolling

export function rollModifier(card: CardDef, rng: Rng, taken: readonly StatKey[]): StatKey {
  const leans = card.set ? SET[card.set].leans : [];
  const table: Mods = {};
  for (const k of MOD_KEYS) if (!taken.includes(k)) table[k] = leans.includes(k) ? LEAN_WEIGHT : 1;
  return rng.weighted(table)!;
}
const round = (v: number) => Math.round(v * 1000) / 1000;
export function rollMods(card: CardDef, rng: Rng): [StatKey, number][] {
  const mods: [StatKey, number][] = [];
  if (card.cosmetic) return mods;
  while (mods.length < MOD_COUNT[card.rarity])
    mods.push([
      rollModifier(
        card,
        rng,
        mods.map((m) => m[0]),
      ),
      round(rng.next()),
    ]);
  return mods;
}

/**
 * The contents of one pack. `dry` is how many packs of this tier have come up short of the
 * guarantee so far; the return value says what it is now.
 */
export function rollPack(
  tier: TierId,
  dry: number,
  rng: Rng,
  force?: Rarity,
): { pulls: Pull[]; dry: number } {
  const def = PACK[tier];
  const goal = rankOf(def.pity.rarity);
  const pulls: Pull[] = [];
  const picked = new Set<string>();
  let hit = false;
  for (let i = 0; i < def.cards; i++) {
    let table: Partial<Record<Rarity, number>> = def.odds;
    // The guarantee only ever steps in on the last card, and only if it is still needed.
    if (i === def.cards - 1 && !hit && dry >= def.pity.within - 1)
      table = Object.fromEntries(
        RARITIES.filter((r) => rankOf(r) >= goal).map((r) => [r, def.odds[r]]),
      );
    const rarity = force ?? rng.weighted(table)!;
    const kind = rng.weighted(kindsFor(tier, rarity))!;
    if (rankOf(rarity) >= goal) hit = true;
    if (kind === "tokens") {
      pulls.push({ tokens: TOKENS[rarity].bundle, rarity });
      continue;
    }
    let from = pool(tier, rarity, kind === "looks");
    if (!from.length) from = CARDS_OF(rarity);
    // Avoid the same card twice in one pack when there is a choice.
    const rest = from.filter((c) => !picked.has(c.id));
    const card = rng.pick(rest.length ? rest : from);
    picked.add(card.id);
    pulls.push({ card: card.id, mods: rollMods(card, rng) });
  }
  return { pulls, dry: hit ? 0 : dry + 1 };
}
/** Only reached when the debug panel forces a rarity the tier does not hold. */
const CARDS_OF = (r: Rarity) => Object.values(CARD).filter((c) => c.rarity === r && !c.cosmetic);
