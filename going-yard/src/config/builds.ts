import type { StatKey } from "./equipment";

export type GoalId = "distance" | "power" | "precision" | "bounce" | "fortune";

/** What each preset build is for. The advisor tries owned gear in the simulator and scores it by this. */
export interface GoalDef {
  id: GoalId;
  name: string;
  blurb: string;
  /** Stats worth trying first. Only used to choose candidates; the simulator has the last word. */
  leans: Partial<Record<StatKey, number>>;
}
export const BUILD_NAME = 18;
export const GOALS: GoalDef[] = [
  {
    id: "distance",
    name: "Maximum Distance",
    blurb: "The farthest typical hit",
    leans: { power: 2, batSpeed: 2, aero: 1.4, bounce: 1.2, crit: 0.8, env: 0.6, momentum: 0.4 },
  },
  {
    id: "power",
    name: "Power Hitter",
    blurb: "The hardest contact",
    leans: { power: 2, batSpeed: 2, crit: 1, critPower: 0.4, precision: 0.4 },
  },
  {
    id: "precision",
    name: "Precision",
    blurb: "The most perfect and critical hits",
    leans: { precision: 2, crit: 2, control: 0.6, critPower: 0.2 },
  },
  {
    id: "bounce",
    name: "Bounce Master",
    blurb: "The most ground covered after landing",
    leans: { bounce: 2, env: 1.2, momentum: 0.6, tough: 0.6, boost: 0.5, luck: 1 },
  },
  {
    id: "fortune",
    name: "Fortune Hunter",
    blurb: "The most coins per hit",
    leans: { earn: 2, luck: 1.5, power: 0.6, aero: 0.4, boost: 0.3 },
  },
];
