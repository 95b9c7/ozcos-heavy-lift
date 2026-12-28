export type UpgradeId =
  | "strength"
  | "batSpeed"
  | "precision"
  | "control"
  | "bounce"
  | "aero"
  | "momentum"
  | "crit"
  | "luck"
  | "earnings";

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  blurb: string;
  max: number;
  base: number;
  growth: number;
  /** Raw value used by the simulation at a given level. */
  value: (level: number) => number;
  show: (value: number) => string;
}

const pct = (v: number) => `+${(v * 100).toFixed(v < 1 && (v * 1000) % 10 >= 1 ? 1 : 0)}%`;
/** Diminishing curve that approaches `cap`. */
const curve = (cap: number, half: number) => (l: number) => (cap * l) / (l + half);

export const UPGRADES: UpgradeDef[] = [
  {
    id: "strength",
    name: "Strength",
    blurb: "Raw hitting power",
    max: 100,
    base: 40,
    growth: 1.197,
    value: (l) => 0.03 * l + 0.0008 * l * l,
    show: pct,
  },
  {
    id: "batSpeed",
    name: "Bat Speed",
    blurb: "Launch velocity",
    max: 100,
    base: 60,
    growth: 1.197,
    value: (l) => 0.02 * l + 0.0005 * l * l,
    show: pct,
  },
  {
    id: "precision",
    name: "Precision",
    blurb: "Wider sweet spot",
    max: 40,
    base: 90,
    growth: 1.315,
    value: curve(1.4, 30),
    show: pct,
  },
  {
    id: "control",
    name: "Launch Control",
    blurb: "Holds the ideal angle",
    max: 30,
    base: 70,
    growth: 1.355,
    value: curve(0.95, 10),
    show: (v) => `${(v * 100).toFixed(0)}%`,
  },
  {
    id: "bounce",
    name: "Bounce",
    blurb: "Keeps speed on impact",
    max: 60,
    base: 75,
    growth: 1.25,
    value: curve(1.25, 30),
    show: pct,
  },
  {
    id: "aero",
    name: "Aerodynamics",
    blurb: "Cuts through the air",
    max: 80,
    base: 80,
    growth: 1.222,
    value: (l) => 0.05 * l,
    show: pct,
  },
  {
    id: "momentum",
    name: "Momentum",
    blurb: "Rolls on and on",
    max: 60,
    base: 55,
    growth: 1.235,
    value: (l) => 0.06 * l,
    show: pct,
  },
  {
    id: "crit",
    name: "Critical Hit",
    blurb: "Chance to crush it",
    max: 40,
    base: 120,
    growth: 1.305,
    value: curve(0.6, 26),
    show: pct,
  },
  {
    id: "luck",
    name: "Luck",
    blurb: "More trampolines, less mud",
    max: 40,
    base: 100,
    growth: 1.305,
    value: curve(0.5, 18),
    show: pct,
  },
  {
    id: "earnings",
    name: "Earnings",
    blurb: "Bigger paydays",
    max: 100,
    base: 85,
    growth: 1.235,
    value: (l) => 0.07 * l,
    show: pct,
  },
];
export const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<
  UpgradeId,
  UpgradeDef
>;
