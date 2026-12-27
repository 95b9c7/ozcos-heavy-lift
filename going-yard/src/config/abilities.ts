export type AbilityId =
  "rocket" | "superBounce" | "gravity" | "ghost" | "double" | "magnet" | "meteor" | "secondWind";

export interface AbilityDef {
  id: AbilityId;
  name: string;
  blurb: string;
  unlockFt: number;
  /** Uses per attempt. */
  charges: number;
  cooldown: number;
  duration: number;
  color: string;
  /** Fires by itself when needed. */
  auto?: boolean;
}

export const ABILITIES: AbilityDef[] = [
  {
    id: "rocket",
    name: "Rocket Boost",
    blurb: "A hard burn forward, wherever the ball is",
    unlockFt: 600,
    charges: 1,
    cooldown: 4,
    duration: 0.7,
    color: "#ff5a36",
  },
  {
    id: "magnet",
    name: "Magnet",
    blurb: "Pulls in every coin nearby for 8 seconds",
    unlockFt: 1500,
    charges: 1,
    cooldown: 6,
    duration: 8,
    color: "#e0355b",
  },
  {
    id: "superBounce",
    name: "Super Bounce",
    blurb: "The next bounce goes sky high",
    unlockFt: 4000,
    charges: 1,
    cooldown: 4,
    duration: 0,
    color: "#28b463",
  },
  {
    id: "double",
    name: "Double Earnings",
    blurb: "This hit pays double. Use it on a good one",
    unlockFt: 12_000,
    charges: 1,
    cooldown: 0,
    duration: 0,
    color: "#f2a916",
  },
  {
    id: "gravity",
    name: "Gravity Shift",
    blurb: "A third of the gravity for 5 seconds",
    unlockFt: 40_000,
    charges: 1,
    cooldown: 6,
    duration: 5,
    color: "#7a5cff",
  },
  {
    id: "secondWind",
    name: "Second Wind",
    blurb: "Kicks in by itself as the ball is dying",
    unlockFt: 120_000,
    charges: 1,
    cooldown: 0,
    duration: 0,
    color: "#22a7c9",
    auto: true,
  },
  {
    id: "ghost",
    name: "Ghost Ball",
    blurb: "Slips past every obstacle and keeps its bounce for 10 seconds",
    unlockFt: 400_000,
    charges: 1,
    cooldown: 6,
    duration: 10,
    color: "#8fa8c4",
  },
  {
    id: "meteor",
    name: "Meteor Strike",
    blurb: "Slams down, then erupts off the ground",
    unlockFt: 2_000_000,
    charges: 1,
    cooldown: 5,
    duration: 0,
    color: "#ff8a1e",
  },
];
export const ABILITY = Object.fromEntries(ABILITIES.map((a) => [a.id, a])) as Record<
  AbilityId,
  AbilityDef
>;
