import type { AbilityId } from "./abilities";
import type { PlayerStats } from "../sim/stats";

/** Every way to play besides Classic. "long" only appears as a daily challenge. */
export type ModeId = "derby" | "target" | "survival" | "trick" | "long";
export const MODE_IDS: ModeId[] = ["derby", "target", "survival", "trick", "long"];

export interface ModeDef {
  id: ModeId;
  name: string;
  icon: string;
  blurb: string;
  how: string;
  /** What the score counts. */
  unit: string;
  /** Swings in a run. Survival counts lives instead. */
  swings: number;
  /** Scores for one, two and three stars. */
  goals: readonly [number, number, number];
  /** Three stars pay this many typical Classic hits. */
  pay: number;
}

/** A run opens once the first ball has cleared the wall. */
export const MODES_AT = 300;

export const MODES: ModeDef[] = [
  {
    id: "derby",
    name: "Home Run Derby",
    icon: "derby",
    blurb: "Ten swings. Add up every foot in the air.",
    how: "Only the distance in the air counts. Perfect contact and home runs in a row score extra.",
    unit: "ft",
    swings: 10,
    goals: [4500, 6000, 7500],
    pay: 0.8,
  },
  {
    id: "target",
    name: "Target Practice",
    icon: "precision",
    blurb: "Tap to drop the ball onto a target.",
    how: "Tap once in the air and the ball drops. The gold ring shows where. Farther targets score more, and every second ball they shrink.",
    unit: "pts",
    swings: 8,
    goals: [500, 800, 1050],
    pay: 0.6,
  },
  {
    id: "survival",
    name: "Survival",
    icon: "heart",
    blurb: "Beat the line. It keeps moving back.",
    how: "Each round needs a longer hit. Fall short three times and it's over. A Legendary hit wins back a life.",
    unit: "rounds",
    swings: 3,
    goals: [4, 6, 8],
    pay: 2,
  },
  {
    id: "trick",
    name: "Trick Shot",
    icon: "spark",
    blurb: "Four swings, three things to pull off.",
    how: "Everything you do counts, across all four swings. Finish all three and the next set gets harder.",
    unit: "done",
    swings: 4,
    goals: [1, 2, 3],
    pay: 1.5,
  },
  {
    id: "long",
    name: "Long Ball",
    icon: "up",
    blurb: "Three swings. Add up the distance.",
    how: "Full flights, bounces and all. The total of all three counts.",
    unit: "ft",
    swings: 3,
    goals: [12_000, 22_000, 36_000],
    pay: 1.5,
  },
];
export const MODE = Object.fromEntries(MODES.map((m) => [m.id, m])) as Record<ModeId, ModeDef>;

/** Club gear: the same for everybody, so a score only measures the hitting. */
export const KITS: Record<
  "derby" | "target" | "yard" | "road",
  { level: number; precision: number }
> = {
  derby: { level: 13, precision: 5 },
  target: { level: 16, precision: 8 },
  yard: { level: 13, precision: 9 },
  road: { level: 22, precision: 12 },
};

export type TwistId = "none" | "moon" | "thick" | "springs" | "tiny" | "busy" | "extra";
export interface Twist {
  id: TwistId;
  name: string;
  blurb: string;
  apply: (s: PlayerStats) => Partial<PlayerStats>;
}
export const TWISTS: Record<TwistId, Twist> = {
  none: { id: "none", name: "Clear day", blurb: "No surprises", apply: () => ({}) },
  moon: {
    id: "moon",
    name: "Light gravity",
    blurb: "Everything floats",
    apply: (s) => ({ gravity: s.gravity * 0.65 }),
  },
  thick: {
    id: "thick",
    name: "Heavy air",
    blurb: "The ball slows down sooner",
    apply: (s) => ({ aero: s.aero * 0.6 }),
  },
  springs: {
    id: "springs",
    name: "Springy ground",
    blurb: "Bounces keep their speed",
    apply: (s) => ({ bounce: Math.min(1.25, s.bounce + 0.4) }),
  },
  tiny: {
    id: "tiny",
    name: "Skinny bat",
    blurb: "A smaller sweet spot, and more power behind it",
    apply: (s) => ({ precision: s.precision * 0.65, power: s.power * 1.25 }),
  },
  busy: {
    id: "busy",
    name: "Crowded streets",
    blurb: "More to hit, and it hits back harder",
    apply: (s) => ({ luck: Math.min(0.75, s.luck + 0.25), env: s.env + 0.5 }),
  },
  extra: {
    id: "extra",
    name: "Bounce party",
    blurb: "Three extra Power Bounces",
    apply: (s) => ({ charges: s.charges + 3 }),
  },
};
/** Twists that make sense for each mode, with how much each one changes a typical score. */
export const DAILY_TWISTS: Record<ModeId, Partial<Record<TwistId, number>>> = {
  derby: { none: 1, moon: 1.55, thick: 0.9, tiny: 1.3 },
  target: { none: 1, thick: 0.95, tiny: 0.9 },
  survival: { none: 1, moon: 1.1, thick: 0.8, springs: 1, tiny: 1, busy: 1, extra: 1 },
  trick: { none: 1, springs: 1, busy: 1, extra: 1 },
  long: { none: 1, moon: 1.4, thick: 0.55, springs: 1.05, tiny: 1.3, busy: 1.4, extra: 1 },
};
/** Raise this when a change to physics or rules would alter a day's challenge. */
export const DAILY_VERSION = 1;
export const DAILY_POWERS: AbilityId[] = [
  "rocket",
  "magnet",
  "superBounce",
  "gravity",
  "secondWind",
  "ghost",
  "meteor",
];

/** Share of a mode's full pay for 0 to 3 stars. */
export const STAR_PAY = [0.15, 0.45, 0.7, 1] as const;
/** Tokens for reaching each star in a mode for the first time ever, and each day in the daily. */
export const FIRST_TOKENS = [15, 30, 60] as const;
export const DAILY_TOKENS = [8, 12, 20] as const;
/** Typical hits paid for each new star of a daily. */
export const DAILY_PAY = [0.7, 0.9, 1.4] as const;

export const DERBY = { perfect: 60, legendary: 120, streak: 30, streakCap: 6 } as const;
export const TARGET = {
  rings: [
    { name: "Bullseye", at: 0.3, points: 100 },
    { name: "Inner ring", at: 0.62, points: 60 },
    { name: "Outer ring", at: 1, points: 30 },
  ],
  /** Radius of the first layout, in world units, and how much each later one keeps. */
  radius: 9,
  shrink: 0.8,
  times: [1, 1.5, 2],
} as const;
export const SURVIVAL = { first: 900, growth: 1.45, lives: 3 } as const;
