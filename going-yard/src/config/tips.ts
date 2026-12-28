import { hallBar } from "./balance";
import { MODES_AT } from "./modes";
import type { SaveData } from "../state/save";

export interface Tip {
  id: string;
  icon: string;
  text: string;
  /** Shown once, on the results screen, the first time this is true. */
  when: (s: SaveData) => boolean;
}
export const TIPS: Tip[] = [
  {
    id: "upgrade",
    icon: "up",
    text: "Spend coins on upgrades between hits. Strength goes furthest early on.",
    when: (s) => s.stats.attempts >= 1 && s.coins >= 40,
  },
  {
    id: "timing",
    icon: "precision",
    text: "Missing? Tap as the white ring closes onto the gold one. Your last call shows how early or late you were.",
    when: (s) => s.stats.misses >= 4 && s.stats.perfects === 0,
  },
  {
    id: "bounce",
    icon: "bounce",
    text: "Tap just before the ball lands for a Power Bounce. You start each hit with three.",
    when: (s) => s.stats.attempts >= 3 && s.stats.powerBounces === 0,
  },
  {
    id: "power",
    icon: "powers",
    text: "You have a power. Tap its button mid-flight, or change it under Powers.",
    when: (s) => s.loadout.length > 0,
  },
  {
    id: "combo",
    icon: "momentum",
    text: "Every 6 combo earns another Power Bounce, and your best combo multiplies the pay.",
    when: (s) => s.stats.bestCombo >= 5,
  },
  {
    id: "sweet",
    icon: "bounce",
    text: "Leave the tap until the last instant for a Sweet Bounce: more combo and more speed.",
    when: (s) => s.stats.powerBounces >= 8,
  },
  {
    id: "sets",
    icon: "gear",
    text: "Cards share sets. Wearing 2 or 4 from one set adds a bonus, shown at the top of your locker.",
    when: (s) => s.loot.items.length >= 4,
  },
  {
    id: "modes",
    icon: "modes",
    text: "Modes are open. There's a new daily challenge every day, on the home screen.",
    when: (s) => s.allTimeFt >= MODES_AT && s.stats.attempts >= 4,
  },
  {
    id: "builds",
    icon: "spark",
    text: "Too much gear to compare? Builds, under Gear, can test what you own and save the best outfit.",
    when: (s) => s.loot.items.length >= 9,
  },
  {
    id: "hall",
    icon: "hall",
    text: "You can enter the Hall of Fame. It restarts your career with permanent rings. There's no rush.",
    when: (s) => s.bestFt >= hallBar(s.inductions),
  },
];
