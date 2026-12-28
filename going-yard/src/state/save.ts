import { MODE_IDS, type ModeId } from "../config/modes";
import { ABILITY, type AbilityId } from "../config/abilities";
import { BIOMES } from "../config/biomes";
import { CARD } from "../config/cards";
import {
  ITEM,
  RARITIES,
  type Rarity,
  STARTERS,
  type Slot,
  type StatKey,
} from "../config/equipment";
import {
  LOCKER_SIZE,
  MAX_LEVEL,
  MOD_COUNT,
  MOD_KEYS,
  REPEATS,
  TIERS,
  type TierId,
} from "../config/packs";
import { PRESTIGE } from "../config/balance";
import { BUILD_NAME, GOALS, type GoalId } from "../config/builds";
import { UPGRADES, type UpgradeId } from "../config/upgrades";
import { RANKS, XP } from "../config/ranks";
import { STADIUM, type StadiumId, stadiumNeeds } from "../config/stadiums";
import { CHALLENGES } from "../config/challenges";
import { type SkillId, legal, skillPoints } from "../config/skills";
import {
  EMBLEMS,
  type Emblem,
  type FinishId,
  type Plaque,
  finishOpen,
  worldOpen,
} from "../config/hall";
import { PLACES, WORLDS, type WorldId } from "../config/places";
import { TOP_FORM } from "../config/evolve";
import type { GearItem } from "../sim/gear";
import { type Ghost, readGhost } from "../sim/ghost";
import { EVENT, type EventId } from "../config/events";

export const SAVE_VERSION = 5;
const KEY = "going-yard/save";
const BACKUP = "going-yard/save.bak";
/** A save this version cannot read, damaged or from a newer game. Kept as it was, never overwritten by play. */
const ASIDE = "going-yard/save.unreadable";

export interface Settings {
  music: number;
  sfx: number;
  /** Mutes, apart from the volumes so turning sound back on restores them. */
  musicOn: boolean;
  sfxOn: boolean;
  /** Fly alongside the record hit. */
  ghost: boolean;
  /** Off plays the ballpark arrangement everywhere. */
  adaptiveMusic: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  /** Full-screen ink panels on critical hits. */
  impactFrames: boolean;
  quality: "auto" | "low" | "medium" | "high";
  /** Timing, launch and bounce figures on the results screen. */
  details: boolean;
}
/** The on/off settings. The settings screen and the loader both go by this list. */
export const SWITCHES = [
  "musicOn",
  "sfxOn",
  "adaptiveMusic",
  "ghost",
  "haptics",
  "details",
  "impactFrames",
  "reducedMotion",
] as const satisfies (keyof Settings)[];
export type Switch = (typeof SWITCHES)[number];
export interface LifetimeStats {
  attempts: number;
  misses: number;
  perfects: number;
  legendaries: number;
  homeRuns: number;
  crits: number;
  smashes: number;
  powerBounces: number;
  bestCombo: number;
  topMph: number;
  topAltitude: number;
  totalFt: number;
  /** Coins earned from hits, runs and awards. */
  totalCoins: number;
  coinsSpent: number;
  sweets: number;
  stunts: number;
  /** Seconds with the game open and running. */
  seconds: number;
}
/** One revealed card: a copy already in the locker, or tokens already banked. */
export type Reveal = { item: string; first: boolean } | { tokens: number; rarity: Rarity };
/** Everything about packs and collected gear. Hall of Fame inductions leave it alone. */
export interface LootSave {
  packs: Record<TierId, number>;
  items: GearItem[];
  nextId: number;
  tokens: number;
  /** Packs opened in a row without reaching each tier's guarantee. */
  dry: Record<TierId, number>;
  opened: Record<TierId, number>;
  /** Cards pulled, by rarity. */
  pulled: Record<Rarity, number>;
  /** When each card was first found. Survives dismantling. */
  seen: Record<string, number>;
  /** One-time rewards already given. */
  claimed: string[];
  /** Repeating rewards already given. */
  repeats: Record<string, number>;
  /** An opened pack whose cards have not all been shown. Its contents are already in the locker. */
  reveal: { tier: TierId; packs: number; cards: Reveal[] } | null;
  /** State of the pack dice, so a reload can't change the next pull. */
  dice: number;
  crafted: number;
  scrapped: number;
  tokensEarned: number;
  /** Cards of this rarity and better can never be dismantled. Null protects nothing extra. */
  guard: Rarity | null;
  /** The best rarity that "dismantle spares" may touch. */
  bulk: Rarity;
}
/** A saved outfit: gear and looks for every slot, plus powers. */
export interface Build {
  goal: GoalId;
  name: string;
  /** References as in `equipped`. Null until something has been saved. */
  gear: Record<Slot, string> | null;
  powers: AbilityId[];
  /** Null when the build leaves skills alone. */
  skills: SkillId[] | null;
}
export interface ModesSave {
  /** Best score in each mode. For Trick Shot, sets cleared. */
  best: Record<ModeId, number>;
  /** Most stars ever, so each first-time reward is paid once. */
  stars: Record<ModeId, number>;
  runs: Record<ModeId, number>;
  /** Best result for each date. */
  daily: Record<string, { score: number; stars: number }>;
  /** Different days played. */
  dailies: number;
}
export interface SaveData {
  /** The way out that Classic hits take. */
  world: WorldId;
  /** Places seen in other worlds. */
  visited: string[];
  /** Places crossed in the Infinite Yard, all hits together. Only ever goes up. */
  yard: number;
  plaque: Plaque;
  version: number;
  savedAt: number;
  coins: number;
  upgrades: Record<UpgradeId, number>;
  owned: string[];
  equipped: Record<Slot, string>;
  loadout: AbilityId[];
  /** Best of the current career. Hall of Fame resets it. */
  bestFt: number;
  /** Best ever. Never resets. */
  allTimeFt: number;
  /** Highest environment index reached this career. */
  biomes: number;
  achievements: string[];
  rings: number;
  inductions: number;
  worldSeed: number;
  stats: LifetimeStats;
  /** Career XP. Only ever goes up. */
  xp: number;
  /** The highest rank already celebrated, counted from 1. */
  rankSeen: number;
  /** The home field. */
  park: StadiumId;
  /** Learned skills, in an order that can be learned. They can be changed at any time, for free. */
  skills: SkillId[];
  /** Great or better swings in a row, for Perfect Rhythm. */
  streak: number;
  /** Stars won in career challenges. */
  trials: Record<string, number>;
  /** Classic hits with each bat, by its definition, and uses of each power. Never reset. */
  bats: Record<string, number>;
  powers: Partial<Record<AbilityId, number>>;
  settings: Settings;
  tutorial: number;
  loot: LootSave;
  builds: Build[];
  /** This career already qualified for the Hall before the bar began to rise with each induction. */
  hallReady: boolean;
  /** One-time tips already shown. */
  tips: string[];
  /** The record hit of this career, to fly against. */
  ghost: Ghost | null;
  /** Hits finished during each world event. Never resets. */
  events: Partial<Record<EventId, number>>;
  /** Results outside Classic. Hall of Fame inductions leave them alone. */
  modes: ModesSave;
}
const zeros = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
export const newLoot = (): LootSave => ({
  packs: zeros(TIERS),
  items: [],
  nextId: 1,
  tokens: 0,
  dry: zeros(TIERS),
  opened: zeros(TIERS),
  pulled: zeros(RARITIES),
  seen: {},
  claimed: [],
  repeats: zeros(REPEATS.map((r) => r.id)),
  reveal: null,
  dice: Math.floor(Math.random() * 2 ** 32),
  crafted: 0,
  scrapped: 0,
  tokensEarned: 0,
  guard: "mythic",
  bulk: "epic",
});
export const newModes = (): ModesSave => ({
  best: zeros(MODE_IDS),
  stars: zeros(MODE_IDS),
  runs: zeros(MODE_IDS),
  daily: {},
  dailies: 0,
});
export const newBuilds = (): Build[] =>
  GOALS.map((g) => ({ goal: g.id, name: g.name, gear: null, powers: [], skills: null }));

export function newSave(): SaveData {
  return {
    world: "earth",
    visited: [],
    yard: 0,
    plaque: { finish: "bronze", emblem: "hall" },
    version: SAVE_VERSION,
    savedAt: 0,
    coins: 0,
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])) as Record<UpgradeId, number>,
    owned: Object.values(STARTERS),
    equipped: { ...STARTERS },
    loadout: [],
    bestFt: 0,
    allTimeFt: 0,
    biomes: 0,
    achievements: [],
    rings: 0,
    inductions: 0,
    worldSeed: 7,
    stats: {
      attempts: 0,
      misses: 0,
      perfects: 0,
      legendaries: 0,
      homeRuns: 0,
      crits: 0,
      smashes: 0,
      powerBounces: 0,
      bestCombo: 0,
      topMph: 0,
      topAltitude: 0,
      totalFt: 0,
      totalCoins: 0,
      coinsSpent: 0,
      sweets: 0,
      stunts: 0,
      seconds: 0,
    },
    xp: 0,
    rankSeen: 1,
    park: "field",
    skills: [],
    streak: 0,
    trials: {},
    bats: {},
    powers: {},
    settings: {
      music: 0.6,
      sfx: 0.9,
      musicOn: true,
      sfxOn: true,
      adaptiveMusic: true,
      ghost: true,
      haptics: true,
      reducedMotion: false,
      impactFrames: true,
      quality: "auto",
      details: false,
    },
    tutorial: 0,
    loot: newLoot(),
    builds: newBuilds(),
    hallReady: false,
    ghost: null,
    events: {},
    tips: [],
    modes: newModes(),
  };
}

/** Career XP for what was played before XP existed. Leans low on anything that wasn't recorded. */
function pastXp(s: Record<string, unknown>): number {
  const stats = isObj(s.stats) ? s.stats : {};
  const n = (k: string) => num(stats[k], 0, 1e6);
  const stars =
    isObj(s.modes) && isObj(s.modes.stars)
      ? Object.values(s.modes.stars).reduce((t: number, v) => t + num(v, 0, 3), 0)
      : 0;
  const ever = Math.max(num(s.bestFt, 0), num(s.allTimeFt, 0));
  return Math.floor(
    n("attempts") * (XP.hit + 20) +
      n("perfects") * XP.quality.perfect +
      n("legendaries") * XP.quality.legendary +
      n("crits") * XP.crit +
      n("powerBounces") * XP.power +
      BIOMES.filter((b) => b.ft > 0 && b.ft <= ever).length * XP.discovery +
      (Array.isArray(s.achievements) ? Math.min(99, s.achievements.length) : 0) * XP.achievement +
      num(s.inductions, 0, 1e4) * XP.induction +
      stars * XP.star,
  );
}

/** Each entry upgrades a save from that version to the next. */
const MIGRATIONS: Record<number, (s: Record<string, unknown>) => void> = {
  // Packs arrive. One-time rewards already earned are handed over on load. Repeating ones start
  // from here, so a long career does not come back to dozens of packs.
  1: (s) => {
    const stats = isObj(s.stats) ? s.stats : {};
    s.loot = {
      repeats: {
        swings: Math.floor(num(stats.attempts, 0) / 10),
        inductions: num(s.inductions, 0),
      },
    };
  },
  // Builds arrive empty. The Hall's bar starts to rise, but nobody loses an induction they had earned.
  2: (s) => {
    s.hallReady = num(s.bestFt, 0) >= PRESTIGE.unlockFt;
  },
  // Modes arrive with nothing played. An empty record is exactly right.
  3: () => {},
  // Career ranks arrive. Everything already done counts, estimated from the lifetime figures.
  4: (s) => {
    s.xp = pastXp(s);
  },
};

const num = (v: unknown, fallback: number, max = 1e300) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : fallback;
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const whole = (v: unknown, fallback = 0, max = 1e9) => Math.floor(num(v, fallback, max));
function validateItem(raw: unknown): GearItem | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !/^g\d+$/.test(raw.id)) return null;
  const card = typeof raw.card === "string" ? CARD[raw.card] : undefined;
  if (!card) return null;
  const stage = card.unique ? whole(raw.stage, 0, TOP_FORM) : 0;
  const mods: GearItem["mods"] = [];
  if (Array.isArray(raw.mods) && !card.cosmetic)
    for (const m of raw.mods) {
      if (!Array.isArray(m) || mods.length >= MOD_COUNT[card.rarity] + stage) continue;
      const key = m[0] as StatKey;
      if (MOD_KEYS.includes(key) && !mods.some((x) => x[0] === key))
        mods.push([key, num(m[1], 0, 1)]);
    }
  const g: GearItem = {
    id: raw.id,
    card: card.id,
    mods,
    level: card.cosmetic ? 0 : whole(raw.level, 0, MAX_LEVEL),
    at: num(raw.at, 0),
  };
  if (stage) {
    g.stage = stage;
    g.form = whole(raw.form, stage, stage);
  }
  if (card.unique && raw.feat) g.feat = whole(raw.feat);
  for (const k of ["fav", "lock", "fresh"] as const) if (raw[k] === true) g[k] = true;
  return g;
}
function validateLoot(raw: unknown): LootSave {
  const l = newLoot();
  if (!isObj(raw)) return l;
  const counts = <K extends string>(to: Record<K, number>, from: unknown) => {
    if (isObj(from)) for (const k of Object.keys(to) as K[]) to[k] = whole(from[k]);
  };
  counts(l.packs, raw.packs);
  counts(l.dry, raw.dry);
  counts(l.opened, raw.opened);
  counts(l.pulled, raw.pulled);
  counts(l.repeats, raw.repeats);
  const ids = new Set<string>();
  if (Array.isArray(raw.items))
    // A little over the limit is allowed: nothing a player owns is ever thrown away to fit.
    for (const r of raw.items.slice(0, LOCKER_SIZE * 2)) {
      const g = validateItem(r);
      if (g && !ids.has(g.id)) {
        ids.add(g.id);
        l.items.push(g);
      }
    }
  // Ids are never reused, even if the counter was damaged.
  l.nextId = Math.max(whole(raw.nextId, 1), ...l.items.map((i) => Number(i.id.slice(1)) + 1));
  l.tokens = whole(raw.tokens, 0, 1e12);
  l.tokensEarned = whole(raw.tokensEarned, 0, 1e12);
  l.crafted = whole(raw.crafted);
  l.scrapped = whole(raw.scrapped);
  l.dice = whole(raw.dice, l.dice, 2 ** 32 - 1);
  if (raw.guard === null || RARITIES.includes(raw.guard as Rarity)) l.guard = raw.guard as Rarity;
  if (RARITIES.includes(raw.bulk as Rarity)) l.bulk = raw.bulk as Rarity;
  if (isObj(raw.seen))
    for (const [id, at] of Object.entries(raw.seen)) if (CARD[id]) l.seen[id] = num(at, 0);
  for (const i of l.items) l.seen[i.card] ??= i.at;
  if (Array.isArray(raw.claimed))
    l.claimed = [...new Set(raw.claimed.filter((c): c is string => typeof c === "string"))];
  const r = raw.reveal;
  if (isObj(r) && TIERS.includes(r.tier as TierId) && Array.isArray(r.cards)) {
    const cards = r.cards.filter(
      (c): c is Reveal =>
        isObj(c) &&
        ((typeof c.item === "string" && ids.has(c.item)) ||
          (typeof c.tokens === "number" && RARITIES.includes(c.rarity as Rarity))),
    );
    if (cards.length)
      l.reveal = { tier: r.tier as TierId, packs: Math.max(1, whole(r.packs, 1)), cards };
  }
  return l;
}

const abilityList = (v: unknown): AbilityId[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((a): a is AbilityId => typeof a === "string" && a in ABILITY))].slice(
        0,
        2,
      )
    : [];
/** Gear a build refers to may be gone. The reference stays, and putting the build on skips it. */
function validateBuilds(raw: unknown): Build[] {
  const out = newBuilds();
  if (!Array.isArray(raw)) return out;
  for (const b of out) {
    const r = raw.find((x) => isObj(x) && x.goal === b.goal);
    if (!isObj(r)) continue;
    if (typeof r.name === "string" && r.name.trim()) b.name = r.name.trim().slice(0, BUILD_NAME);
    b.powers = abilityList(r.powers);
    // Points are checked when the build is put on.
    if (Array.isArray(r.skills)) b.skills = legal(r.skills, Infinity);
    if (!isObj(r.gear)) continue;
    const gear = { ...STARTERS };
    for (const slot of Object.keys(STARTERS) as Slot[]) {
      const id = r.gear[slot];
      if (typeof id === "string" && (/^g\d+$/.test(id) || ITEM[id]?.slot === slot)) gear[slot] = id;
    }
    b.gear = gear;
  }
  return out;
}

function validateModes(raw: unknown): ModesSave {
  const m = newModes();
  if (!isObj(raw)) return m;
  for (const id of MODE_IDS) {
    if (isObj(raw.best)) m.best[id] = whole(raw.best[id]);
    if (isObj(raw.stars)) m.stars[id] = whole(raw.stars[id], 0, 3);
    if (isObj(raw.runs)) m.runs[id] = whole(raw.runs[id]);
  }
  if (isObj(raw.daily))
    for (const [day, r] of Object.entries(raw.daily))
      if (/^\d{4}-\d\d-\d\d$/.test(day) && isObj(r))
        m.daily[day] = { score: whole(r.score), stars: whole(r.stars, 0, 3) };
  m.dailies = whole(raw.dailies);
  return m;
}

/** Turns anything into a valid save, or returns null if it is not one of ours. */
export function validate(raw: unknown): SaveData | null {
  if (
    !isObj(raw) ||
    typeof raw.version !== "number" ||
    raw.version > SAVE_VERSION ||
    !isObj(raw.upgrades)
  )
    return null;
  const src = structuredClone(raw);
  for (let v = raw.version; v < SAVE_VERSION; v++) MIGRATIONS[v]?.(src);
  const s = newSave();
  s.savedAt = num(src.savedAt, 0);
  s.coins = num(src.coins, 0);
  const levels = src.upgrades as Record<string, unknown>;
  for (const u of UPGRADES) s.upgrades[u.id] = Math.floor(num(levels[u.id], 0, u.max));
  if (Array.isArray(src.owned))
    s.owned = [
      ...new Set([
        ...s.owned,
        ...src.owned.filter((i): i is string => typeof i === "string" && i in ITEM),
      ]),
    ];
  s.loot = validateLoot(src.loot);
  if (isObj(src.equipped))
    for (const slot of Object.keys(STARTERS) as Slot[]) {
      const id = src.equipped[slot];
      if (typeof id !== "string") continue;
      const copy = s.loot.items.find((i) => i.id === id);
      if (copy ? CARD[copy.card].slot === slot : ITEM[id]?.slot === slot && s.owned.includes(id))
        s.equipped[slot] = id;
    }
  s.loadout = abilityList(src.loadout);
  s.builds = validateBuilds(src.builds);
  s.hallReady = src.hallReady === true;
  s.modes = validateModes(src.modes);
  s.ghost = validateGhost(src.ghost);
  if (isObj(src.events))
    for (const k of Object.keys(EVENT) as EventId[])
      if (src.events[k]) s.events[k] = Math.floor(num(src.events[k], 0, 1e9));
  if (Array.isArray(src.tips))
    s.tips = [...new Set(src.tips.filter((t): t is string => typeof t === "string"))].slice(0, 99);
  s.bestFt = num(src.bestFt, 0);
  s.allTimeFt = Math.max(s.bestFt, num(src.allTimeFt, 0));
  s.biomes = Math.floor(num(src.biomes, 0, BIOMES.length - 1));
  if (Array.isArray(src.achievements))
    s.achievements = [
      ...new Set(src.achievements.filter((a): a is string => typeof a === "string")),
    ];
  s.rings = Math.floor(num(src.rings, 0, 1e6));
  s.inductions = Math.floor(num(src.inductions, 0, 1e6));
  s.worldSeed = Math.floor(num(src.worldSeed, 7, 1e9));
  s.tutorial = Math.floor(num(src.tutorial, 0, 9));
  if (isObj(src.stats))
    for (const k of Object.keys(s.stats) as (keyof LifetimeStats)[])
      s.stats[k] = num(src.stats[k], 0);
  s.xp = whole(src.xp, 0, 1e12);
  s.rankSeen = Math.min(RANKS.length, Math.max(1, whole(src.rankSeen, 1)));
  if (Array.isArray(src.skills)) s.skills = legal(src.skills, skillPoints(s.xp));
  if (isObj(src.trials))
    for (const c of CHALLENGES) {
      const n = whole((src.trials as Record<string, unknown>)[c.id], 0, 3);
      if (n) s.trials[c.id] = n;
    }
  if (typeof src.park === "string" && Object.hasOwn(STADIUM, src.park)) {
    const park = src.park as StadiumId;
    if (!stadiumNeeds(park, s)) s.park = park;
  }
  if (Array.isArray(src.visited))
    s.visited = PLACES.map((p) => p.id).filter((id) => (src.visited as unknown[]).includes(id));
  s.yard = whole(src.yard);
  if (WORLDS.some((w) => w.id === src.world) && worldOpen(src.world as WorldId, s.inductions))
    s.world = src.world as WorldId;
  if (isObj(src.plaque)) {
    const { finish, emblem } = src.plaque;
    if (finishOpen(finish as FinishId, s.inductions)) s.plaque.finish = finish as FinishId;
    if (EMBLEMS.includes(emblem as Emblem)) s.plaque.emblem = emblem as Emblem;
  }
  s.streak = whole(src.streak, 0, 99);
  if (isObj(src.bats))
    for (const [id, n] of Object.entries(src.bats))
      if ((ITEM[id] ?? CARD[id])?.slot === "bat") s.bats[id] = whole(n);
  if (isObj(src.powers))
    for (const [id, n] of Object.entries(src.powers))
      if (id in ABILITY) s.powers[id as AbilityId] = whole(n);
  if (isObj(src.settings)) {
    const c = src.settings;
    s.settings.music = num(c.music, s.settings.music, 1);
    s.settings.sfx = num(c.sfx, s.settings.sfx, 1);
    for (const k of SWITCHES) if (typeof c[k] === "boolean") s.settings[k] = c[k];
    if (["auto", "low", "medium", "high"].includes(c.quality as string))
      s.settings.quality = c.quality as Settings["quality"];
  }
  return s;
}

function validateGhost(v: unknown): Ghost | null {
  if (!isObj(v) || typeof v.path !== "string" || typeof v.marks !== "string") return null;
  const event = typeof v.event === "string" && v.event in EVENT ? (v.event as EventId) : null;
  const g: Ghost = { ft: num(v.ft, 0), path: v.path, marks: v.marks, event };
  return readGhost(g) ? g : null;
}

const parse = (text: string | null): SaveData | null => {
  if (!text) return null;
  try {
    return validate(JSON.parse(text));
  } catch {
    return null;
  }
};

export type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** Local persistence with a rolling backup. Works (without persisting) when storage is blocked. */
export class SaveManager {
  /** Set when the main save was damaged and the backup was used. */
  recovered = false;
  available = true;
  constructor(private readonly store: Storage | null) {}

  static browser(): SaveManager {
    try {
      const s = window.localStorage;
      s.setItem("going-yard/probe", "1");
      s.removeItem("going-yard/probe");
      return new SaveManager(s);
    } catch {
      const m = new SaveManager(null);
      m.available = false;
      return m;
    }
  }

  load(): SaveData {
    try {
      const main = this.store?.getItem(KEY) ?? null;
      const save = parse(main);
      if (save) return save;
      if (main) this.store?.setItem(ASIDE, main);
      const backup = parse(this.store?.getItem(BACKUP) ?? null);
      if (backup) {
        this.recovered = main !== null;
        return backup;
      }
    } catch {
      this.available = false;
    }
    return newSave();
  }

  save(data: SaveData): void {
    data.savedAt = Date.now();
    try {
      // Only a save that still parses may become the backup.
      const previous = this.store?.getItem(KEY) ?? null;
      if (parse(previous)) this.store?.setItem(BACKUP, previous!);
      this.store?.setItem(KEY, JSON.stringify(data));
    } catch {
      this.available = false;
    }
  }

  reset(): SaveData {
    try {
      this.store?.removeItem(KEY);
      this.store?.removeItem(BACKUP);
    } catch {
      this.available = false;
    }
    return newSave();
  }
}

export const exportSave = (s: SaveData): string => "GY1." + btoa(JSON.stringify(s));
export function importSave(code: string): SaveData | null {
  const body = code.trim();
  if (!body.startsWith("GY1.")) return null;
  try {
    return validate(JSON.parse(atob(body.slice(4))));
  } catch {
    return null;
  }
}
