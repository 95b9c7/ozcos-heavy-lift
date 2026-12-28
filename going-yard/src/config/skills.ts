import { RANKS } from "./ranks";

/**
 * Four skill trees. Each skill adds a rule to the flight, never a bigger number for something an
 * upgrade already does. The rules live in src/sim; every figure they use is in SK below.
 */
export type TreeId = "power" | "precision" | "momentum" | "fortune";
export type SkillId =
  | "heavyImpact"
  | "shockwave"
  | "explosive"
  | "solid"
  | "chain"
  | "crater"
  | "wrecker"
  | "overdrive"
  | "grandSlam"
  | "rhythm"
  | "sweetEye"
  | "critChain"
  | "secondChance"
  | "steady"
  | "reader"
  | "clutch"
  | "focus"
  | "onTheNose"
  | "elastic"
  | "slipstream"
  | "skipper"
  | "recovery"
  | "backspin"
  | "thermals"
  | "longRoll"
  | "endless"
  | "comeback"
  | "treasure"
  | "goldenCombo"
  | "lucky"
  | "collector"
  | "doubleOrb"
  | "scout"
  | "rainCheck"
  | "journey"
  | "motherlode";

export interface SkillDef {
  id: SkillId;
  tree: TreeId;
  name: string;
  text: string;
  icon: string;
  /** 0 at the root to 3 at the signatures, and left, middle or right. */
  row: number;
  col: number;
  cost: number;
  /** Any one of these must be learned first. */
  needs: SkillId[];
}
export interface TreeDef {
  id: TreeId;
  name: string;
  text: string;
  color: string;
  hex: number;
  icon: string;
}
export const TREES: TreeDef[] = [
  {
    id: "power",
    name: "Power",
    text: "Smash through, hit the ground hard",
    color: "#d8322f",
    hex: 0xff5a3c,
    icon: "strength",
  },
  {
    id: "precision",
    name: "Precision",
    text: "Get more out of good timing",
    color: "#2b62c9",
    hex: 0x5a9cff,
    icon: "precision",
  },
  {
    id: "momentum",
    name: "Momentum",
    text: "Keep the ball moving",
    color: "#1f8f4f",
    hex: 0x4dff9a,
    icon: "momentum",
  },
  {
    id: "fortune",
    name: "Fortune",
    text: "Find more on the way",
    color: "#a86400",
    hex: 0xffd24a,
    icon: "luck",
  },
];

/** Points a tree needs in it before either signature opens. */
export const SIGNATURE_AT = 5;

/** Every number the skills use. `ref` is the launch speed, so pushes keep pace with the hit. */
export const SK = {
  heavyImpact: { push: 0.4, ref: 0.008, most: 8 },
  shockwave: { reach: 26, most: 3 },
  explosive: { lift: 10, ref: 0.06 },
  solid: 0.93,
  chain: { every: 5, most: 2 },
  crater: { from: 45, push: 1, ref: 0.03, most: 3 },
  wrecker: 3,
  overdrive: { at: 14, seconds: 2.5, push: 4, ref: 0.045 },
  grandSlam: { kinds: 4, push: 6, lift: 12, ref: 0.06 },
  rhythm: { step: 0.03, most: 5 },
  sweetEye: 1.35,
  critChain: 2,
  steady: 31,
  reader: 3,
  clutch: 2.6,
  focus: { time: 0.32, slow: 0.45, most: 3 },
  elastic: 0.72,
  slipstream: { seconds: 1.4, drag: 0.7 },
  skipper: { from: 13, most: 2, up: 7, ref: 0.02 },
  recovery: 0.5,
  backspin: 0.22,
  thermals: { above: 35, drag: 0.8 },
  longRoll: 1.5,
  endless: 3,
  comeback: { below: 0.3, push: 4, ref: 0.07, lift: 7 },
  treasure: 13,
  goldenCombo: { every: 10, most: 3 },
  collector: { coins: 20, most: 2 },
  scout: 1.5,
  rainCheck: { below: 0.2, pay: 0.5 },
  journey: { each: 0.03, most: 10 },
  motherlode: 2,
} as const;

const s = (
  tree: TreeId,
  row: number,
  col: number,
  id: SkillId,
  name: string,
  icon: string,
  text: string,
  ...needs: SkillId[]
): SkillDef => ({ id, tree, name, text, icon, row, col, cost: row === 3 ? 2 : 1, needs });

export const SKILLS: SkillDef[] = [
  s(
    "power",
    0,
    1,
    "heavyImpact",
    "Heavy Impact",
    "strength",
    "Smashing things costs no speed, and each smash shoves the ball onward. Up to 8 a hit.",
  ),
  s(
    "power",
    1,
    0,
    "solid",
    "Solid Contact",
    "batSpeed",
    "A Good swing hits nearly as hard as a Great one.",
    "heavyImpact",
  ),
  s(
    "power",
    1,
    1,
    "shockwave",
    "Shockwave",
    "powers",
    "A Power Bounce shatters up to 3 things just ahead, and each adds to the combo.",
    "heavyImpact",
  ),
  s(
    "power",
    1,
    2,
    "explosive",
    "Explosive Landing",
    "superBounce",
    "The first landing of every hit kicks the ball back up with no speed lost.",
    "heavyImpact",
  ),
  s(
    "power",
    2,
    0,
    "wrecker",
    "Wrecking Ball",
    "scrap",
    "The first 3 obstacles that would stop the ball break instead.",
    "solid",
    "shockwave",
  ),
  s(
    "power",
    2,
    1,
    "chain",
    "Chain Reaction",
    "merge",
    "Every 5 things smashed earns a Power Bounce. Up to 2 a hit.",
    "shockwave",
  ),
  s(
    "power",
    2,
    2,
    "crater",
    "Crater",
    "meteor",
    "Falling from high up turns into speed on landing. Up to 3 a hit.",
    "explosive",
    "shockwave",
  ),
  s(
    "power",
    3,
    0,
    "overdrive",
    "Overdrive",
    "rocket",
    "Reach a 14 combo and the ball catches fire for 2.5 seconds, pushing hard. Once a hit.",
    "wrecker",
    "chain",
  ),
  s(
    "power",
    3,
    2,
    "grandSlam",
    "Grand Slam",
    "trophy",
    "Hit 4 different kinds of launcher in one flight and the last one sends it soaring. Once a hit.",
    "chain",
    "crater",
  ),

  s(
    "precision",
    0,
    1,
    "rhythm",
    "Perfect Rhythm",
    "precision",
    "Each Great or better swing in a row adds 3% launch power, up to 15%. A miss or a weak swing ends the streak.",
  ),
  s(
    "precision",
    1,
    0,
    "secondChance",
    "Second Chance",
    "heart",
    "Once a hit, a Power Bounce tapped too soon still counts.",
    "rhythm",
  ),
  s(
    "precision",
    1,
    1,
    "sweetEye",
    "Sweet Eye",
    "bounce",
    "The window for a Sweet Bounce is a third wider.",
    "rhythm",
  ),
  s(
    "precision",
    1,
    2,
    "steady",
    "Steady Hands",
    "control",
    "Early and Late swings still leave at a good angle.",
    "rhythm",
  ),
  s(
    "precision",
    2,
    0,
    "clutch",
    "Clutch Hitter",
    "spark",
    "Your last Power Bounce is far stronger.",
    "secondChance",
    "sweetEye",
  ),
  s(
    "precision",
    2,
    1,
    "critChain",
    "Critical Chain",
    "crit",
    "After a critical hit, a Sweet Bounce gives its charge back. Up to 2 a hit.",
    "sweetEye",
  ),
  s(
    "precision",
    2,
    2,
    "reader",
    "Read the Pitch",
    "calendar",
    "Bonuses for hitting harder pitches are tripled.",
    "steady",
    "sweetEye",
  ),
  s(
    "precision",
    3,
    0,
    "focus",
    "Absolute Focus",
    "settings",
    "Time slows as the ball comes down for the first 3 landings, giving you longer to tap.",
    "clutch",
    "critChain",
  ),
  s(
    "precision",
    3,
    2,
    "onTheNose",
    "On the Nose",
    "star",
    "A Legendary swing starts with every Power Bounce you can hold, a Perfect one with one more.",
    "critChain",
    "reader",
  ),

  s(
    "momentum",
    0,
    1,
    "elastic",
    "Elastic Landing",
    "bounce",
    "Ordinary bounces lose about a quarter less speed.",
  ),
  s(
    "momentum",
    1,
    0,
    "slipstream",
    "Slipstream",
    "aero",
    "Launchers leave the ball in still air: a third less drag for a moment.",
    "elastic",
  ),
  s(
    "momentum",
    1,
    1,
    "skipper",
    "Ground Skipper",
    "up",
    "When a fast ball starts to roll, it skips back up. Twice a hit.",
    "elastic",
  ),
  s(
    "momentum",
    1,
    2,
    "recovery",
    "Momentum Recovery",
    "tough",
    "Getting knocked gives back half the lost speed and keeps your combo.",
    "elastic",
  ),
  s(
    "momentum",
    2,
    0,
    "thermals",
    "Thermals",
    "secondWind",
    "High up, the air is thin: a fifth less drag.",
    "slipstream",
    "skipper",
  ),
  s(
    "momentum",
    2,
    1,
    "backspin",
    "Backspin",
    "gravity",
    "Spin from the bat lasts far longer, holding the ball up.",
    "slipstream",
    "skipper",
    "recovery",
  ),
  s(
    "momentum",
    2,
    2,
    "longRoll",
    "Long Roll",
    "momentum",
    "The ball rolls half as far again.",
    "recovery",
    "skipper",
  ),
  s(
    "momentum",
    3,
    0,
    "endless",
    "Endless Flight",
    "rocket",
    "The ball tires 3 seconds later than it should.",
    "thermals",
    "backspin",
  ),
  s(
    "momentum",
    3,
    2,
    "comeback",
    "Comeback",
    "superBounce",
    "When the ball has lost most of its speed, it finds one more burst. Once a hit.",
    "backspin",
    "longRoll",
  ),

  s(
    "fortune",
    0,
    1,
    "treasure",
    "Treasure Sense",
    "magnet",
    "Coins and jackpots close by drift into the ball.",
  ),
  s(
    "fortune",
    1,
    0,
    "lucky",
    "Lucky Encounter",
    "luck",
    "Nothing bad waits where the ball is about to land.",
    "treasure",
  ),
  s(
    "fortune",
    1,
    1,
    "goldenCombo",
    "Golden Combo",
    "star",
    "Every 10 combo counts as catching a jackpot. Up to 3 a hit.",
    "treasure",
  ),
  s(
    "fortune",
    1,
    2,
    "rainCheck",
    "Rain Check",
    "heart",
    "A hit that falls well short of your record pays half as much again.",
    "treasure",
  ),
  s(
    "fortune",
    2,
    0,
    "doubleOrb",
    "Double Play",
    "double",
    "A free power orb gives two powers instead of one.",
    "lucky",
    "goldenCombo",
  ),
  s(
    "fortune",
    2,
    1,
    "collector",
    "Collector",
    "coin",
    "Every 20 coins caught earns a Power Bounce. Up to 2 a hit.",
    "goldenCombo",
    "lucky",
  ),
  s(
    "fortune",
    2,
    2,
    "scout",
    "Scout",
    "pack",
    "Packs drift into your path half as often again.",
    "rainCheck",
    "goldenCombo",
  ),
  s(
    "fortune",
    3,
    0,
    "journey",
    "Golden Journey",
    "earnings",
    "Every place the ball gets to adds 3% to the pay, up to 30%.",
    "doubleOrb",
    "collector",
  ),
  s(
    "fortune",
    3,
    2,
    "motherlode",
    "Motherlode",
    "token",
    "The first jackpot you catch in a hit is worth three.",
    "collector",
    "scout",
  ),
];
export const SKILL = Object.fromEntries(SKILLS.map((x) => [x.id, x])) as Record<SkillId, SkillDef>;
export const TREE = Object.fromEntries(TREES.map((t) => [t.id, t])) as Record<TreeId, TreeDef>;

/** Two points for each rank after the first, and one halfway to the next. */
export const skillPoints = (xp: number): number => {
  let n = 0;
  for (let i = 1; i < RANKS.length; i++) {
    if (xp >= (RANKS[i - 1].xp + RANKS[i].xp) / 2) n++;
    if (xp >= RANKS[i].xp) n += 2;
  }
  return n;
};
export const spent = (list: readonly SkillId[]): number =>
  list.reduce((t, id) => t + SKILL[id].cost, 0);
const inTree = (list: readonly SkillId[], tree: TreeId) =>
  list.filter((id) => SKILL[id].tree === tree);

/** Why a skill can't be learned yet, or null if it can. */
export function blocked(list: readonly SkillId[], id: SkillId, points: number): string | null {
  const d = SKILL[id];
  if (d.needs.length && !d.needs.some((n) => list.includes(n)))
    return `Learn ${d.needs.map((n) => SKILL[n].name).join(" or ")} first`;
  if (d.row === 3) {
    const have = spent(inTree(list, d.tree));
    if (have < SIGNATURE_AT) return `Needs ${SIGNATURE_AT - have} more in this tree`;
  }
  if (spent(list) + d.cost > points)
    return `Needs ${spent(list) + d.cost - points} more skill ${spent(list) + d.cost - points === 1 ? "point" : "points"}`;
  return null;
}
/** The same skills, minus any that no longer stand: unknown, repeated, unsupported or unaffordable. */
export function legal(list: readonly unknown[], points: number): SkillId[] {
  const out: SkillId[] = [];
  const want = [...new Set(list)].filter(
    (x): x is SkillId => typeof x === "string" && Object.hasOwn(SKILL, x),
  );
  for (let again = true; again;) {
    again = false;
    for (const id of want)
      if (!out.includes(id) && blocked(out, id, points) === null) {
        out.push(id);
        again = true;
      }
  }
  return out;
}
