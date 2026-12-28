import { BIOMES } from "../config/biomes";
import { XP } from "../config/ranks";
import type { Flight } from "./flight";

export interface XpLine {
  label: string;
  xp: number;
}
/** Career XP for one Classic hit. `best` is the career record before it, `ever` the all-time one. */
export function hitXp(f: Flight, best: number, ever: number): XpLine[] {
  const fresh = BIOMES.filter((b) => b.ft > ever && b.ft <= f.feet).length;
  return [
    { label: "Swing", xp: XP.hit + XP.quality[f.launch.quality] + (f.launch.crit ? XP.crit : 0) },
    {
      label: "Bounces",
      xp: Math.min(XP.powerMost, f.powerBounces * XP.power + f.sweetBounces * XP.sweet),
    },
    {
      label: "Combo",
      xp:
        Math.min(XP.comboMost, f.maxCombo * XP.combo) +
        Math.min(XP.stuntMost, f.interactions * XP.stunt),
    },
    { label: "Distance", xp: f.furthestBiome * XP.place + (f.feet > best ? XP.record : 0) },
    { label: "New places", xp: fresh * XP.discovery },
  ].filter((l) => l.xp > 0);
}
export const total = (lines: XpLine[]): number => lines.reduce((t, l) => t + l.xp, 0);
