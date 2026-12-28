import type { SaveData } from "../state/save";
import { ROUTES, SLOT, WORLDS, type WorldId } from "./places";
import type { TierId } from "./packs";

/** What more inductions bring. Each tier opens a world, a plaque finish, or both. */
export interface HallTier {
  inductions: number;
  name: string;
  world?: WorldId;
  finish: FinishId;
}
export type FinishId = "bronze" | "neon" | "prism" | "solar" | "infinite";
export const FINISHES: Record<FinishId, { name: string; metal: [string, string]; ink: string }> = {
  bronze: { name: "Bronze", metal: ["#d69a55", "#8a5424"], ink: "#ffd89a" },
  neon: { name: "Neon", metal: ["#ff4fb8", "#35e8ff"], ink: "#ffc4ec" },
  prism: { name: "Prism", metal: ["#c48aff", "#8ae4ff"], ink: "#eadcff" },
  solar: { name: "Solar", metal: ["#fff0b0", "#f08a1c"], ink: "#ffe48a" },
  infinite: { name: "Infinite", metal: ["#6af0c8", "#f0c43a"], ink: "#d4fff0" },
};
export const HALL: HallTier[] = [
  { inductions: 1, name: "The Immortal", finish: "bronze" },
  { inductions: 3, name: "Parallel Earth", world: "parallel", finish: "neon" },
  { inductions: 5, name: "The Multiverse", world: "multiverse", finish: "prism" },
  { inductions: 10, name: "Beyond Reality", world: "beyond", finish: "solar" },
  { inductions: 25, name: "Infinite Yard", world: "infinite", finish: "infinite" },
];
/** The mark in the middle of the plaque. */
export const EMBLEMS = [
  "hall",
  "star",
  "trophy",
  "derby",
  "rocket",
  "ghost",
  "meteor",
  "crit",
] as const;
export type Emblem = (typeof EMBLEMS)[number];
export interface Plaque {
  finish: FinishId;
  emblem: Emblem;
}
export const finishOpen = (id: FinishId, inductions: number): boolean =>
  HALL.some((t) => t.finish === id && t.inductions <= inductions);
export const worldOpen = (id: WorldId, inductions: number): boolean =>
  WORLDS.some((w) => w.id === id && w.inductions <= inductions);

/** The five places each fixed world adds. */
export const placesOf = (id: WorldId): string[] => {
  if (id === "earth" || id === "infinite") return [];
  const order = ["earth", "parallel", "multiverse", "beyond"] as const;
  const before = ROUTES[order[order.indexOf(id) - 1]].map((b) => b.id);
  return ROUTES[id].map((b) => b.id).filter((b) => SLOT[b] && !before.includes(b));
};

/** Rewards for seeing it all, and for going ever deeper into the Infinite Yard. */
export interface FeatDef {
  id: string;
  name: string;
  tokens: number;
  tier?: TierId;
  at: (s: Pick<SaveData, "visited" | "yard">) => [number, number];
}
const tour = (id: WorldId, name: string, tokens: number, tier: TierId): FeatDef => ({
  id: "tour-" + id,
  name,
  tokens,
  tier,
  at: (s) => {
    const all = placesOf(id);
    return [all.filter((p) => s.visited.includes(p)).length, all.length];
  },
});
const depth = (n: number, tokens: number, tier?: TierId): FeatDef => ({
  id: "yard-" + n,
  name: `${n} places deep`,
  tokens,
  tier,
  at: (s) => [Math.min(n, s.yard), n],
});
export const TOURS: FeatDef[] = [
  tour("parallel", "All of Parallel Earth", 400, "hof"),
  tour("multiverse", "All of the Multiverse", 700, "cosmic"),
  tour("beyond", "All of Beyond Reality", 1200, "cosmic"),
];
export const DEPTHS: FeatDef[] = [
  depth(25, 300, "hof"),
  depth(75, 500, "cosmic"),
  depth(150, 800, "cosmic"),
  depth(300, 1200, "cosmic"),
  depth(600, 2000, "cosmic"),
  depth(1000, 3000, "cosmic"),
];
export const FEATS: FeatDef[] = [...TOURS, ...DEPTHS];
export const FEAT = Object.fromEntries(FEATS.map((f) => [f.id, f])) as Record<string, FeatDef>;
/** How far the Infinite Yard has changed. It grows stranger at each milestone. */
export const depthOf = (yard: number): number =>
  DEPTHS.filter((d) => d.at({ visited: [], yard })[0] >= d.at({ visited: [], yard })[1]).length;
