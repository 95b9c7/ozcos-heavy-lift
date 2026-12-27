import { ABILITY, type AbilityId } from "../config/abilities";
import { BIOMES } from "../config/biomes";
import { ITEM, STARTERS, type Slot } from "../config/equipment";
import { UPGRADES, type UpgradeId } from "../config/upgrades";

export const SAVE_VERSION = 1;
const KEY = "going-yard/save";
const BACKUP = "going-yard/save.bak";

export interface Settings {
  music: number;
  sfx: number;
  haptics: boolean;
  reducedMotion: boolean;
  /** Full-screen ink panels on critical hits. */
  impactFrames: boolean;
  quality: "auto" | "low" | "medium" | "high";
}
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
  totalCoins: number;
}
export interface SaveData {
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
  settings: Settings;
  tutorial: number;
}

export function newSave(): SaveData {
  return {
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
    },
    settings: {
      music: 0.6,
      sfx: 0.9,
      haptics: true,
      reducedMotion: false,
      impactFrames: true,
      quality: "auto",
    },
    tutorial: 0,
  };
}

/** Each entry upgrades a save from that version to the next. */
const MIGRATIONS: Record<number, (s: Record<string, unknown>) => void> = {};

const num = (v: unknown, fallback: number, max = 1e300) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : fallback;
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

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
  if (isObj(src.equipped))
    for (const slot of Object.keys(STARTERS) as Slot[]) {
      const id = src.equipped[slot];
      if (typeof id === "string" && ITEM[id]?.slot === slot && s.owned.includes(id))
        s.equipped[slot] = id;
    }
  if (Array.isArray(src.loadout))
    s.loadout = [
      ...new Set(src.loadout.filter((a): a is AbilityId => typeof a === "string" && a in ABILITY)),
    ].slice(0, 2);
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
  if (isObj(src.settings)) {
    const c = src.settings;
    s.settings.music = num(c.music, s.settings.music, 1);
    s.settings.sfx = num(c.sfx, s.settings.sfx, 1);
    if (typeof c.haptics === "boolean") s.settings.haptics = c.haptics;
    if (typeof c.impactFrames === "boolean") s.settings.impactFrames = c.impactFrames;
    if (typeof c.reducedMotion === "boolean") s.settings.reducedMotion = c.reducedMotion;
    if (["auto", "low", "medium", "high"].includes(c.quality as string))
      s.settings.quality = c.quality as Settings["quality"];
  }
  return s;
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
