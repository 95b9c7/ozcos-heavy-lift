import type { TierId } from "./packs";

/** The career ladder. Career XP is never lost or spent, so a Hall of Fame induction leaves rank alone. */
export interface RankDef {
  name: string;
  /** Career XP needed. */
  xp: number;
  color: string;
  /** What reaching it hands over. */
  tier?: TierId;
  packs?: number;
  tokens?: number;
  /** Gear that can only come from this rank. */
  item?: string;
}
export const RANKS: RankDef[] = [
  { name: "Little League", xp: 0, color: "#8b95a5" },
  { name: "High School", xp: 400, color: "#3fa65a", tier: "minor", packs: 1, tokens: 20 },
  { name: "College Prospect", xp: 1500, color: "#1f9e9a", item: "uni-varsity", tokens: 40 },
  { name: "Minor League", xp: 3500, color: "#2f7fd6", tier: "major", packs: 2, tokens: 60 },
  { name: "Major League", xp: 7000, color: "#4a54d8", tier: "allstar", packs: 1, tokens: 120 },
  { name: "All-Star", xp: 12_000, color: "#9a4fd8", item: "bat-allstar", tokens: 150 },
  { name: "MVP", xp: 20_000, color: "#d8439b", tier: "allstar", packs: 3, tokens: 250 },
  { name: "Hall of Famer", xp: 32_000, color: "#c98a00", tier: "hof", packs: 2, tokens: 400 },
  { name: "World Legend", xp: 50_000, color: "#dc2430", item: "helm-legend", tokens: 600 },
  { name: "Cosmic Legend", xp: 75_000, color: "#4a24a8", tier: "cosmic", packs: 3, tokens: 1000 },
];

/** Index of the rank held at this much Career XP. */
export const rankAt = (xp: number): number => {
  let n = 0;
  while (n + 1 < RANKS.length && xp >= RANKS[n + 1].xp) n++;
  return n;
};

/**
 * Where Career XP comes from. A clean swing and good bounces are worth far more than showing up, and
 * everything that repeats within a hit has a limit.
 */
export const XP = {
  hit: 6,
  quality: { miss: 0, poor: 0, early: 2, late: 2, good: 6, great: 14, perfect: 26, legendary: 40 },
  crit: 6,
  power: 4,
  sweet: 3,
  powerMost: 40,
  combo: 1,
  comboMost: 30,
  stunt: 1,
  stuntMost: 20,
  /** For each place the ball gets to. */
  place: 2,
  /** The first time ever. */
  discovery: 60,
  record: 15,
  achievement: 100,
  /** For each star of any mode run, and extra for each new star of a daily. */
  star: 40,
  dailyStar: 60,
  induction: 500,
} as const;
