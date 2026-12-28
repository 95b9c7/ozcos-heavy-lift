import type { Flight } from "../sim/flight";
import { feetAt } from "../sim/distance";
import { CARDS, GEAR, type UniqueId } from "./cards";
import type { Look, Rarity } from "./equipment";

/**
 * Legendary and mythic gear can grow into two further forms. Each form makes the card's own ability
 * better and adds a modifier, and costs some of its fixed bonus. The copy, its level and its rolls
 * stay what they were, and any form already reached can be worn at any time.
 */
export const FORM = {
  /** Share of the slot's fixed bonus that each form keeps. */
  base: [1, 0.86, 0.72],
  /** What it takes to reach form 1 and form 2. */
  level: [5, 5],
  copies: [1, 1],
  rank: [4, 7],
  inductions: [0, 3],
  tokens: {
    legendary: [350, 900],
    mythic: [800, 1800],
  } as Partial<Record<Rarity, [number, number]>>,
} as const;
export const TOP_FORM = 2;

export interface Evolution {
  names: [string, string];
  /** The ability's strength in each form, starting with the card as found. */
  power: [number, number, number];
  texts: [string, string];
  /** What this item has to have done, and how much of it for each form. */
  mission: { text: string; goal: [number, number]; of: (f: Flight, record: boolean) => number };
  looks: [Partial<Look>, Partial<Look>];
}
const perfect = (f: Flight) =>
  f.launch.quality === "perfect" || f.launch.quality === "legendary" ? 1 : 0;

export const EVOLVE: Record<UniqueId, Evolution> = {
  thunder: {
    names: ["Thunderstick Ascended", "Cosmic Thunderstick"],
    power: [0.1, 0.13, 0.15],
    texts: [
      "Perfect hits set off a shockwave: 13% more launch speed.",
      "Perfect hits get 15% more launch speed, and lightning clears the way at the first landing.",
    ],
    mission: { text: "Perfect hits with it", goal: [15, 50], of: perfect },
    looks: [
      { main: 0x3a4a8a, accent: 0xfff27a, glow: 0x4a5a10 },
      { main: 0x24104f, accent: 0x9ff4ff, glow: 0x3a1a90 },
    ],
  },
  goldrush: {
    names: ["The Golden Standard", "Midas Prime"],
    power: [0.3, 0.42, 0.36],
    texts: [
      "Breaking your record pays 42% more for the whole hit.",
      "Breaking your record, or getting within 10% of it, pays 36% more for the whole hit.",
    ],
    mission: { text: "Records broken with it", goal: [5, 15], of: (_, record) => (record ? 1 : 0) },
    looks: [
      { main: 0xffd84a, accent: 0xffffff, glow: 0x7a5200 },
      { main: 0xfff0a8, accent: 0xff7ad0, glow: 0xa87410 },
    ],
  },
  rubber: {
    names: ["Rubber Core Overdrive", "Elastic Singularity"],
    power: [0.95, 1, 1],
    texts: [
      "Every third bounce springs back at full height.",
      "Every second bounce springs back at full height.",
    ],
    mission: { text: "Bounces with it", goal: [250, 900], of: (f) => f.bounces },
    looks: [
      { main: 0x5affa0, accent: 0x0a3a20, glow: 0x0c5a30 },
      { main: 0x1a0f3f, accent: 0x6affb0, glow: 0x0a6a4a },
    ],
  },
  windbreaker: {
    names: ["Windbreaker Mach 2", "Solar Windbreaker"],
    power: [0.75, 0.7, 0.75],
    texts: [
      "Nearly a third less air drag until the first bounce.",
      "A quarter less air drag until the second bounce.",
    ],
    mission: {
      text: "Hits that carry 1,000 ft or more",
      goal: [25, 90],
      of: (f) => (feetAt(f.carryX) >= 1000 ? 1 : 0),
    },
    looks: [
      { main: 0x2ac0e0, accent: 0xffffff, glow: 0x0a4a60 },
      { main: 0x2a1a6a, accent: 0xffc04a, glow: 0x3a2090 },
    ],
  },
  hawkeye: {
    names: ["Hawkeye Prime", "Far Seer"],
    power: [2, 2.4, 2.8],
    texts: [
      "Perfect hits are 2.4 times as likely to be critical.",
      "Perfect hits are 2.8 times as likely to be critical.",
    ],
    mission: { text: "Critical hits with it", goal: [12, 45], of: (f) => (f.launch.crit ? 1 : 0) },
    looks: [
      { main: 0x3a2a24, accent: 0xffb03c, glow: 0x4a2000 },
      { main: 0x1a0f3f, accent: 0x7df9ff, glow: 0x2a1a80 },
    ],
  },
  moonwalk: {
    names: ["Orbitwalkers", "Starwalkers"],
    power: [1, 1.5, 2],
    texts: [
      "Gravity drops further, for 1.5 seconds after each bounce, most of all beyond the clouds.",
      "Gravity drops further still, for 2 seconds after each bounce, most of all beyond the clouds.",
    ],
    mission: { text: "Bounces in them", goal: [250, 900], of: (f) => f.bounces },
    looks: [
      { main: 0xc4b8ff, accent: 0x5a3aff, glow: 0x3a3080 },
      { main: 0x1a1450, accent: 0xffe48a, glow: 0x4a30a0 },
    ],
  },
  gravityBreaker: {
    names: ["Gravity Shatterer", "Law Breaker"],
    power: [1, 1.25, 1.5],
    texts: [
      "After the second bounce, gravity drops by two thirds for 1.9 seconds, or 4.4 beyond the clouds.",
      "After the second bounce, gravity drops by two thirds for 2.3 seconds, or 5.3 beyond the clouds.",
    ],
    mission: {
      text: "Hits that bounce twice or more",
      goal: [30, 100],
      of: (f) => (f.bounces > 1 ? 1 : 0),
    },
    looks: [
      { main: 0x7a3fff, accent: 0xb0ffff, glow: 0x5a2ad0 },
      { main: 0x0f0828, accent: 0xff8af0, glow: 0x6a2ae0 },
    ],
  },
  phoenix: {
    names: ["Phoenix Reborn", "Eternal Phoenix"],
    power: [0.15, 0.18, 0.18],
    texts: [
      "Once per hit, as the ball is about to stop, it takes off with more of its launch speed.",
      "As the ball is about to stop, it takes off again. A second time at half strength.",
    ],
    mission: { text: "Hits with it", goal: [30, 100], of: () => 1 },
    looks: [
      { main: 0xff8a1e, accent: 0xffffff, glow: 0xd04800 },
      { main: 0x5a1a9a, accent: 0xffd06a, glow: 0x9030e0 },
    ],
  },
  meteorBat: {
    names: ["Meteor Bat: Impact", "Extinction Level"],
    power: [1, 1.2, 1.35],
    texts: [
      "After a perfect hit, the first landing erupts, 20% stronger than a meteor.",
      "After a perfect hit, the first landing erupts, 35% stronger than a meteor, and clears the way.",
    ],
    mission: { text: "Perfect hits with it", goal: [15, 50], of: perfect },
    looks: [
      { main: 0x3a1a14, accent: 0xffa01e, glow: 0x8a2400 },
      { main: 0x180a30, accent: 0xff5ad0, glow: 0x6a1090 },
    ],
  },
  quantum: {
    names: ["Entangled Baseball", "Everywhere Ball"],
    power: [1.12, 1.15, 1.15],
    texts: [
      "Passes straight through the first obstacle in its way and comes out 15% faster.",
      "Passes straight through the first two obstacles in its way, 15% faster each time.",
    ],
    mission: {
      text: "Things hit along the way",
      goal: [200, 700],
      of: (f) => f.interactions,
    },
    looks: [
      { main: 0x0f4a6a, accent: 0x9affff, glow: 0x0a7a98 },
      { main: 0x2a0f5a, accent: 0x5affd0, glow: 0x3a20b0 },
    ],
  },
  cosmicSlugger: {
    names: ["Galactic Slugger", "Universal Slugger"],
    power: [0.07, 0.08, 0.08],
    texts: [
      "Beyond the clouds, each new place gives the ball a stronger push.",
      "Gives the stronger push in each new place, and starts one place sooner.",
    ],
    mission: {
      text: "Places reached past the clouds",
      goal: [25, 90],
      of: (f) => Math.max(0, f.furthestBiome - 10),
    },
    looks: [
      { main: 0x2a1a6a, accent: 0xffa8f8, glow: 0x6a2ac0 },
      { main: 0x08041a, accent: 0xffe48a, glow: 0x8a4ae0 },
    ],
  },
};

/** Pieces worn in their last form each start an Infinite Yard hit with a Power Bounce, up to this. */
export const YARD_CHARGES = 2;

/** The id each form goes by wherever something is drawn. */
export const formId = (card: string, form: number): string => (form ? `${card}+${form}` : card);
export const baseId = (id: string): string => id.split("+")[0];
for (const c of CARDS)
  if (c.unique)
    EVOLVE[c.unique].names.forEach((name, i) => {
      const look: Look = { ...c.look, ...EVOLVE[c.unique!].looks[i], tier: i + 1 };
      GEAR[formId(c.id, i + 1)] = { ...c, id: formId(c.id, i + 1), name, look };
    });
