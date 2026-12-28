import type { SaveData } from "../state/save";
import { ACHIEVEMENTS } from "./achievements";
import { BIOMES } from "./biomes";
import { FEATS } from "./hall";
import { RANKS, rankAt } from "./ranks";
import { CARDS, type CardDef, PAGES } from "./cards";
import { RARITIES, type Rarity, STAT_NAMES, type StatKey, rankOf } from "./equipment";

/**
 * Dugout Packs: every price, chance, stat range and reward. Packs are bought with coins earned by
 * playing. There is no real money anywhere in this game, and nothing here expires.
 */
export type TierId = "rookie" | "minor" | "major" | "allstar" | "hof" | "cosmic";

export interface PackDef {
  id: TierId;
  name: string;
  short: string;
  blurb: string;
  /** All-time distance needed before it can be bought. Found and awarded packs open any time. */
  unlockFt: number;
  /** Price as a multiple of the distance payout at the player's record. */
  price: number;
  cards: number;
  /** Clubhouse Tokens in every pack, on top of the cards. */
  tokens: number;
  /** Percent chance of each rarity, per card. Must total 100. */
  odds: Record<Rarity, number>;
  /** After this many packs in a row without `rarity` or better, the next one includes it. */
  pity: { rarity: Rarity; within: number };
}

const odds = (...v: [number, number, number, number, number, number]): Record<Rarity, number> =>
  Object.fromEntries(RARITIES.map((r, i) => [r, v[i]])) as Record<Rarity, number>;

export const PACKS: PackDef[] = [
  {
    id: "rookie",
    name: "Rookie Pack",
    short: "Rookie",
    blurb: "A shoebox classic. Mostly common and uncommon.",
    unlockFt: 0,
    price: 1.2,
    cards: 3,
    tokens: 4,
    odds: odds(67, 28, 5, 0, 0, 0),
    pity: { rarity: "rare", within: 6 },
  },
  {
    id: "minor",
    name: "Minor League Pack",
    short: "Minor League",
    blurb: "The first real shot at rare gear and better.",
    unlockFt: 1000,
    price: 2.4,
    cards: 3,
    tokens: 8,
    odds: odds(45, 32, 17, 5.2, 0.8, 0),
    pity: { rarity: "epic", within: 7 },
  },
  {
    id: "major",
    name: "Major League Pack",
    short: "Major League",
    blurb: "Every card is uncommon or better.",
    unlockFt: 5280,
    price: 5,
    cards: 3,
    tokens: 16,
    odds: odds(0, 52, 32, 13, 2.7, 0.3),
    pity: { rarity: "legendary", within: 14 },
  },
  {
    id: "allstar",
    name: "All-Star Pack",
    short: "All-Star",
    blurb: "Every card is rare or better.",
    unlockFt: 52_800,
    price: 10,
    cards: 3,
    tokens: 32,
    odds: odds(0, 0, 66, 26.5, 6.5, 1),
    pity: { rarity: "legendary", within: 7 },
  },
  {
    id: "hof",
    name: "Hall of Fame Pack",
    short: "Hall of Fame",
    blurb: "Every card is epic or better.",
    unlockFt: 528_000,
    price: 20,
    cards: 3,
    tokens: 70,
    odds: odds(0, 0, 0, 80, 17, 3),
    pity: { rarity: "mythic", within: 14 },
  },
  {
    id: "cosmic",
    name: "Cosmic Pack",
    short: "Cosmic",
    blurb: "The only home of the strangest gear there is.",
    unlockFt: 5_000_000,
    price: 32,
    cards: 3,
    tokens: 120,
    odds: odds(0, 0, 0, 66, 27, 7),
    pity: { rarity: "mythic", within: 8 },
  },
];
export const PACK = Object.fromEntries(PACKS.map((p) => [p.id, p])) as Record<TierId, PackDef>;
/** Main colour of each wrapper, for models, effects and chips. */
export const PACK_COLORS: Record<TierId, string> = {
  rookie: "#c9a06a",
  minor: "#2fae5c",
  major: "#2f6fe0",
  allstar: "#9a4fe0",
  hof: "#f2b52a",
  cosmic: "#6a4bff",
};
export const TIERS = PACKS.map((p) => p.id);
export const tierRank = (t: TierId): number => TIERS.indexOf(t);

/** What a card turns out to be, once its rarity is known. Each row totals 100. */
export const KINDS: Record<Rarity, { gear: number; looks: number; tokens: number }> = {
  common: { gear: 72, looks: 12, tokens: 16 },
  uncommon: { gear: 74, looks: 12, tokens: 14 },
  rare: { gear: 76, looks: 12, tokens: 12 },
  epic: { gear: 86, looks: 14, tokens: 0 },
  legendary: { gear: 86, looks: 14, tokens: 0 },
  mythic: { gear: 90, looks: 10, tokens: 0 },
};
/** Every card a tier can hold at one rarity. */
export const pool = (tier: TierId, rarity: Rarity, cosmetic: boolean): CardDef[] =>
  CARDS.filter(
    (c) => c.rarity === rarity && c.cosmetic === cosmetic && tierRank(c.from) <= tierRank(tier),
  );

/** The same table for one tier: where it has no cosmetics of a rarity, gear takes their share. */
export const kindsFor = (tier: TierId, rarity: Rarity): (typeof KINDS)[Rarity] => {
  const k = KINDS[rarity];
  return pool(tier, rarity, true).length ? k : { ...k, gear: k.gear + k.looks, looks: 0 };
};

// ---------------------------------------------------------------- modifiers

/** Random modifiers per card. */
export const MOD_COUNT: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 4,
  mythic: 5,
};
/** Where in 0..1 of a modifier's maximum each rarity can roll. */
export const MOD_RANGE: Record<Rarity, [number, number]> = {
  common: [0.14, 0.28],
  uncommon: [0.24, 0.4],
  rare: [0.36, 0.54],
  epic: [0.5, 0.7],
  legendary: [0.64, 0.86],
  mythic: [0.8, 1],
};
/** Largest value of each modifier: a perfect mythic roll at level 0. */
export const MOD_MAX: Partial<Record<StatKey, number>> = {
  power: 0.036,
  batSpeed: 0.028,
  aero: 0.065,
  crit: 0.05,
  critPower: 0.35,
  bounce: 0.07,
  momentum: 0.22,
  earn: 0.06,
  precision: 0.15,
  boost: 0.2,
  tough: 0.2,
  env: 0.14,
};
export const MOD_KEYS = Object.keys(MOD_MAX) as StatKey[];
/** A set's favoured modifiers are this much more likely. */
export const LEAN_WEIGHT = 2.5;

/** How closely pack prices follow income as records grow: 1 keeps pace, 0 never moves. */
export const PACK_PRICE_RISE = 0.75;

/**
 * Ceiling on what pack gear can add to each stat, counting cards, levels and set bonuses together.
 * Gains count in full up to 60% of it and then taper, so no stack of cards breaks the physics.
 */
export const CAPS: Record<StatKey, number> = {
  power: 0.36,
  batSpeed: 0.17,
  precision: 0.9,
  control: 0.3,
  bounce: 0.5,
  aero: 0.5,
  momentum: 1.4,
  crit: 0.42,
  critPower: 2.6,
  luck: 0.1,
  earn: 3.8,
  boost: 0.8,
  tough: 0.75,
  env: 0.6,
};

// ----------------------------------------------------------------- crafting

export const MAX_LEVEL = 5;
export const LEVEL_GAIN = 0.04;
export const LOCKER_SIZE = 240;
/** Clubhouse Tokens. */
export const TOKENS: Record<
  Rarity,
  { scrap: number; craft: number; level: number; tune: number; bundle: number }
> = {
  common: { scrap: 5, craft: 40, level: 8, tune: 6, bundle: 12 },
  uncommon: { scrap: 12, craft: 90, level: 16, tune: 12, bundle: 28 },
  rare: { scrap: 30, craft: 220, level: 34, tune: 26, bundle: 65 },
  epic: { scrap: 75, craft: 560, level: 75, tune: 60, bundle: 0 },
  legendary: { scrap: 220, craft: 1600, level: 170, tune: 140, bundle: 0 },
  mythic: { scrap: 600, craft: 4500, level: 360, tune: 300, bundle: 0 },
};
/** Polishing closes this share of the gap between a modifier's roll and a perfect one. */
export const POLISH = 0.5;

// ---------------------------------------------------------------- the binder

/** Permanent earnings bonus for each finished binder page. */
export const PAGE_EARN = 0.04;
export const pageDone = (seen: Record<string, number>, page: (typeof PAGES)[number]): boolean =>
  page.cards.every((c) => seen[c.id] !== undefined);
export const pagesDone = (seen: Record<string, number>): number =>
  PAGES.filter((p) => pageDone(seen, p)).length;

// ------------------------------------------------------------------ rewards

/** Packs drifting in the world, by environment. */
export const PICKUPS: Record<string, TierId> = {
  field: "rookie",
  park: "rookie",
  suburbs: "minor",
  commercial: "minor",
  downtown: "major",
  highway: "major",
  forest: "allstar",
  mountains: "allstar",
  desert: "allstar",
  ocean: "allstar",
  future: "hof",
  atmosphere: "hof",
  space: "cosmic",
  moon: "cosmic",
  alien: "cosmic",
  interstellar: "cosmic",
};
/** Chance that each new arc of the ball's flight has a pack on it, and the most per hit. */
export const PICKUP = { chance: 0.022, most: 2 } as const;

export interface RewardDef {
  id: string;
  label: string;
  tier?: TierId;
  packs?: number;
  tokens?: number;
  when: (s: SaveData) => boolean;
}
const AWARD_PACKS: Record<string, TierId> = {
  perfect: "rookie",
  homer: "rookie",
  combo10: "minor",
  up25: "minor",
  swings25: "minor",
  legend: "major",
  bounce50: "major",
  smash100: "major",
  up100: "major",
  combo25: "allstar",
  swings100: "allstar",
  up250: "hof",
  hall: "hof",
};
const seenCount = (s: SaveData) => Object.keys(s.loot.seen).length;
/** One-time rewards. Each is claimed by itself the moment its condition is met. */
export const REWARDS: RewardDef[] = [
  { id: "welcome", label: "First swing", tier: "rookie", when: (s) => s.stats.attempts >= 1 },
  { id: "tier-minor", label: "1,000 feet", tier: "minor", when: (s) => s.allTimeFt >= 1000 },
  { id: "tier-major", label: "One mile", tier: "major", when: (s) => s.allTimeFt >= 5280 },
  { id: "tier-allstar", label: "Ten miles", tier: "allstar", when: (s) => s.allTimeFt >= 52_800 },
  { id: "tier-hof", label: "One hundred miles", tier: "hof", when: (s) => s.allTimeFt >= 528_000 },
  ...BIOMES.slice(1).map((b): RewardDef => ({
    id: "place-" + b.id,
    label: `Discovered ${b.name}`,
    // One step below what drifts there, so the tier milestones stay the big moments.
    tier: TIERS[Math.max(0, tierRank(PICKUPS[b.id]) - 1)],
    when: (s) => s.allTimeFt >= b.ft,
  })),
  ...ACHIEVEMENTS.filter((a) => AWARD_PACKS[a.id]).map((a): RewardDef => ({
    id: "award-" + a.id,
    label: a.name,
    tier: AWARD_PACKS[a.id],
    when: (s) => s.achievements.includes(a.id),
  })),
  ...RANKS.slice(1).map((r, i): RewardDef => ({
    id: `rank-${i + 2}`,
    label: `for reaching ${r.name}`,
    tier: r.tier,
    packs: r.packs,
    tokens: r.tokens,
    when: (s) => rankAt(s.xp) > i,
  })),
  ...FEATS.map((f): RewardDef => ({
    id: f.id,
    label: f.name,
    tier: f.tier,
    tokens: f.tokens,
    when: (s) => {
      const [n, goal] = f.at(s);
      return n >= goal;
    },
  })),
  ...PAGES.map((p): RewardDef => ({
    id: "page-" + p.id,
    label: `${p.name} page complete`,
    tier: "hof",
    tokens: 250,
    when: (s) => pageDone(s.loot.seen, p),
  })),
  ...(
    [
      [10, "minor", 40],
      [20, "major", 100],
      [30, "allstar", 250],
      [40, "hof", 500],
      [CARDS.length, "cosmic", 2000],
    ] as [number, TierId, number][]
  ).map(([n, tier, tokens]): RewardDef => ({
    id: "cards-" + n,
    label: `${n} different cards`,
    tier,
    tokens,
    packs: n === CARDS.length ? 3 : 1,
    when: (s) => seenCount(s) >= n,
  })),
];
/** Rewards that come round again. */
export const REPEATS: {
  id: string;
  label: string;
  every: number;
  value: (s: SaveData) => number;
  tier: (s: SaveData) => TierId;
}[] = [
  {
    id: "swings",
    label: "10 more hits",
    every: 10,
    value: (s) => s.stats.attempts,
    // One step below the best tier unlocked.
    tier: (s) => TIERS[Math.max(0, PACKS.filter((p) => s.allTimeFt >= p.unlockFt).length - 2)],
  },
  {
    id: "inductions",
    label: "Hall of Fame induction",
    every: 1,
    value: (s) => s.inductions,
    tier: () => "hof",
  },
];

// --------------------------------------------------------------- validation

/** Everything wrong with the tables above. Tests and the debug panel both require an empty list. */
export function configProblems(): string[] {
  const bad: string[] = [];
  const total = (o: object) => Object.values(o).reduce((a: number, b: number) => a + b, 0);
  for (const p of PACKS) {
    if (Math.abs(total(p.odds) - 100) > 1e-9) bad.push(`${p.id} odds total ${total(p.odds)}`);
    for (const r of RARITIES) {
      if (p.odds[r] < 0) bad.push(`${p.id} ${r} is negative`);
      if (p.odds[r] > 0 && !pool(p.id, r, false).length) bad.push(`${p.id} has no ${r} gear`);
    }
    if (!RARITIES.some((r) => rankOf(r) >= rankOf(p.pity.rarity) && p.odds[r] > 0))
      bad.push(`${p.id} can't honour its guarantee`);
  }
  for (const r of RARITIES) {
    if (Math.abs(total(KINDS[r]) - 100) > 1e-9) bad.push(`${r} kinds total ${total(KINDS[r])}`);
    if (KINDS[r].tokens > 0 && TOKENS[r].bundle <= 0) bad.push(`${r} token card is empty`);
    if (TOKENS[r].scrap >= TOKENS[r].craft) bad.push(`${r} crafting makes tokens`);
    if (MOD_COUNT[r] > MOD_KEYS.length) bad.push(`${r} has too many modifiers`);
  }
  if (new Set(CARDS.map((c) => c.id)).size !== CARDS.length) bad.push("duplicate card ids");
  for (const c of CARDS) {
    const gear = !c.cosmetic;
    if (gear && ["legendary", "mythic"].includes(c.rarity) !== !!c.unique)
      bad.push(`${c.id} unique ability does not fit its rarity`);
    for (const k of Object.keys(c.mods)) if (!(k in STAT_NAMES)) bad.push(`${c.id} has bad stat`);
  }
  for (const p of PAGES) if (!p.cards.length) bad.push(`${p.id} page is empty`);
  for (const b of BIOMES) if (!PICKUPS[b.id]) bad.push(`${b.id} has no pickup tier`);
  return bad;
}
