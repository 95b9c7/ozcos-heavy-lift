/** World events: one Classic hit in eight happens on a strange day. All balance numbers live here. */
export type EventId =
  "golden" | "meteor" | "hurricane" | "gravity" | "ufo" | "jackpot" | "supercharged" | "portal";

export interface EventDef {
  id: EventId;
  name: string;
  /** What it does, in one line. */
  text: string;
  icon: string;
  color: string;
  /** The longest hit ever needed before it can turn up. */
  unlockFt: number;
  /** Sky, horizon and light, and how strongly they take over (0 to 1). */
  sky: { top: number; horizon: number; light: number; mix: number };
}

export const EVENT_RULES = {
  /** One event in every block of this many hits, never in the first few of a block. */
  every: 8,
  rest: 2,
  /** No events before this many finished hits. */
  after: 8,
  golden: { worth: 2 },
  meteor: { most: 6, push: 3, pushRef: 0.12, lift: 8, liftRef: 0.08 },
  hurricane: { wind: 0.25, windRef: 0.005, gust: 0.6 },
  /** Weak for `light` seconds, then back to normal for `heavy`. Past the
   * clouds floating longer is no help, so there the weak spells pull the ball onward too. */
  gravity: { light: 3.5, heavy: 1.4, up: 0.55, down: 1.02, pull: 0.5, pullRef: 0.012 },
  ufo: { most: 7, push: 3, pushRef: 0.05 },
  jackpot: { most: 8 },
  supercharged: { charges: 2, power: 1.8 },
  portal: { most: 2, time: 0.5, speed: 130, speedRef: 2.2 },
} as const;

export const EVENTS: EventDef[] = [
  {
    id: "golden",
    name: "Golden Hour",
    text: "Coins and jackpots pay double",
    icon: "coin",
    color: "#b86e00",
    unlockFt: 0,
    sky: { top: 0xf08a4b, horizon: 0xffe0a0, light: 0xffc46a, mix: 0.75 },
  },
  {
    id: "hurricane",
    name: "Hurricane",
    text: "A gusty tailwind carries the ball",
    icon: "aero",
    color: "#5f8fb0",
    unlockFt: 0,
    sky: { top: 0x4a5f78, horizon: 0xa9bac6, light: 0xc8d6e4, mix: 0.72 },
  },
  {
    id: "supercharged",
    name: "Supercharged",
    text: "Two extra Power Bounces, all stronger",
    icon: "powers",
    color: "#8f6a00",
    unlockFt: 0,
    sky: { top: 0x3f6fe0, horizon: 0xfff3a8, light: 0xfff6c8, mix: 0.45 },
  },
  {
    id: "jackpot",
    name: "Jackpot Run",
    text: "Up to 8 extra jackpots on the ball's path",
    icon: "star",
    color: "#19a3b8",
    unlockFt: 1000,
    sky: { top: 0x2b8fb8, horizon: 0xb8f7ff, light: 0xffffff, mix: 0.4 },
  },
  {
    id: "meteor",
    name: "Meteor Shower",
    text: "Smash falling rocks to be flung onward",
    icon: "meteor",
    color: "#d8452a",
    unlockFt: 1000,
    sky: { top: 0x2b1d4a, horizon: 0xff8f5a, light: 0xffb08a, mix: 0.75 },
  },
  {
    id: "ufo",
    name: "UFO Invasion",
    text: "Saucers cross the ball's path. Bounce off them",
    icon: "ghost",
    color: "#2f9e5b",
    unlockFt: 2000,
    sky: { top: 0x14323a, horizon: 0x8ff0b0, light: 0xc8ffd8, mix: 0.65 },
  },
  {
    id: "gravity",
    name: "Gravity Storm",
    text: "Gravity lets go of the ball in long waves",
    icon: "gravity",
    color: "#7a4fd0",
    unlockFt: 5000,
    sky: { top: 0x3a2378, horizon: 0xd8a8ff, light: 0xe8d0ff, mix: 0.7 },
  },
  {
    id: "portal",
    name: "Portal Anomaly",
    text: "Up to two portals skip the ball ahead",
    icon: "spark",
    color: "#c23fa8",
    unlockFt: 5000,
    sky: { top: 0x401a5a, horizon: 0xff9de0, light: 0xffd8f4, mix: 0.6 },
  },
];
export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, EventDef>;
