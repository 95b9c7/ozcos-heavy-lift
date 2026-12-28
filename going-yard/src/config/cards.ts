import { ITEM, type ItemDef, type Look, type Rarity, type Slot, type StatKey } from "./equipment";
import type { TierId } from "./packs";

export type SetId = "power" | "precision" | "bounce" | "distance" | "gold" | "cosmic";
export type UniqueId =
  | "thunder"
  | "goldrush"
  | "rubber"
  | "windbreaker"
  | "hawkeye"
  | "moonwalk"
  | "gravityBreaker"
  | "phoenix"
  | "meteorBat"
  | "quantum"
  | "cosmicSlugger";

/** Special rules carried by one card each. The rules themselves live in src/sim. */
export const UNIQUES: Record<UniqueId, { name: string; text: string; color: number }> = {
  thunder: {
    name: "Thunderclap",
    text: "Perfect hits set off a shockwave: 10% more launch speed.",
    color: 0xffd93a,
  },
  goldrush: {
    name: "Gold Rush",
    text: "Breaking your record pays 30% more for the whole hit.",
    color: 0xffc83d,
  },
  rubber: {
    name: "Live Wire",
    text: "Every third bounce springs back at almost full height.",
    color: 0x4dff9a,
  },
  windbreaker: {
    name: "Slipstream",
    text: "A quarter less air drag until the first bounce.",
    color: 0x9fe6ff,
  },
  hawkeye: {
    name: "Eagle Eye",
    text: "Perfect hits are twice as likely to be critical.",
    color: 0xff8a3c,
  },
  moonwalk: {
    name: "Moonwalk",
    text: "Gravity drops for a second after each bounce, most of all beyond the clouds.",
    color: 0xc9d6ff,
  },
  gravityBreaker: {
    name: "Break Gravity",
    text: "After the second bounce, gravity drops by two thirds for 1.5 seconds, or 3.5 beyond the clouds.",
    color: 0xa27dff,
  },
  phoenix: {
    name: "Rise Again",
    text: "Once per hit, as the ball is about to stop, it takes off with part of its launch speed.",
    color: 0xff7a2b,
  },
  meteorBat: {
    name: "Extinction Event",
    text: "After a perfect hit, the first landing erupts like a meteor.",
    color: 0xff5a1e,
  },
  quantum: {
    name: "Tunneling",
    text: "Passes straight through the first obstacle in its way and comes out 12% faster.",
    color: 0x5af2ff,
  },
  cosmicSlugger: {
    name: "Home Field: Space",
    text: "Beyond the clouds, each new place gives the ball a push.",
    color: 0xc77dff,
  },
};

export interface SetBonus {
  need: number;
  text: string;
  mods?: Partial<Record<StatKey, number>>;
  /** Extra Power Bounces per hit. */
  charges?: number;
  /** Added to what coins and jackpots pay: 1 doubles them. */
  pickups?: number;
  /** Fraction of gravity removed everywhere, and beyond the clouds. */
  gravity?: number;
  farGravity?: number;
}
export interface SetDef {
  id: SetId;
  name: string;
  color: string;
  blurb: string;
  /** Modifiers that turn up more often on this set's cards. */
  leans: StatKey[];
  bonuses: SetBonus[];
}
export const SETS: SetDef[] = [
  {
    id: "power",
    name: "Power Hitter",
    color: "#e8452c",
    blurb: "Hit it harder.",
    leans: ["power", "batSpeed", "critPower"],
    bonuses: [
      { need: 2, text: "+4% launch speed", mods: { batSpeed: 0.04 } },
      { need: 4, text: "+5% power", mods: { power: 0.05 } },
    ],
  },
  {
    id: "precision",
    name: "Precision",
    color: "#2f7fd6",
    blurb: "More perfect hits, more crits.",
    leans: ["precision", "crit", "critPower"],
    bonuses: [
      { need: 2, text: "+30% sweet spot", mods: { precision: 0.3 } },
      { need: 4, text: "+20% crit chance, +36% crit power", mods: { crit: 0.2, critPower: 1.2 } },
    ],
  },
  {
    id: "bounce",
    name: "Bounce Master",
    color: "#2c9a58",
    blurb: "Live off the landscape.",
    leans: ["bounce", "env", "tough"],
    bonuses: [
      { need: 2, text: "+16% bounce", mods: { bounce: 0.16 } },
      {
        need: 4,
        text: "+25% world boosts, 2 extra Power Bounces",
        mods: { env: 0.25 },
        charges: 2,
      },
    ],
  },
  {
    id: "distance",
    name: "Distance King",
    color: "#22a7c9",
    blurb: "Never slow down.",
    leans: ["aero", "momentum", "tough"],
    bonuses: [
      { need: 2, text: "+6% aerodynamics", mods: { aero: 0.06 } },
      { need: 4, text: "+3% aerodynamics, +20% roll", mods: { aero: 0.03, momentum: 0.2 } },
    ],
  },
  {
    id: "gold",
    name: "Golden Glove",
    color: "#d99a00",
    blurb: "Get paid.",
    leans: ["earn", "boost", "crit"],
    bonuses: [
      { need: 2, text: "+30% earnings", mods: { earn: 0.3 } },
      {
        need: 4,
        text: "+175% earnings, coins and jackpots pay triple",
        mods: { earn: 1.75 },
        pickups: 2,
      },
    ],
  },
  {
    id: "cosmic",
    name: "Cosmic",
    color: "#7a3fd0",
    blurb: "Bend gravity. Best beyond the clouds.",
    leans: ["boost", "aero", "env"],
    bonuses: [
      { need: 2, text: "3% less gravity beyond the clouds", farGravity: 0.03 },
      { need: 4, text: "Another 2% less gravity beyond the clouds", farGravity: 0.02 },
    ],
  },
];
export const SET = Object.fromEntries(SETS.map((s) => [s.id, s])) as Record<SetId, SetDef>;

/** A collectible from packs. Its fixed bonus comes from the slot and rarity; the rest is rolled. */
export interface CardDef extends ItemDef {
  set?: SetId;
  unique?: UniqueId;
  /** The first pack tier that can hold it. */
  from: TierId;
  cosmetic: boolean;
}

/** Fixed bonus of each slot at full strength (a mythic). Lower rarities get a share of it. */
const SLOT_BASE: Partial<Record<Slot, Partial<Record<StatKey, number>>>> = {
  bat: { power: 0.23 },
  ball: { aero: 0.26, bounce: 0.18, momentum: 0.4 },
  gloves: { precision: 0.36, crit: 0.07 },
  cleats: { control: 0.16, precision: 0.12, power: 0.04 },
  uniform: { earn: 0.2, boost: 0.2 },
  helmet: { tough: 0.4, env: 0.2 },
};
export const BASE_SHARE: Record<Rarity, number> = {
  common: 0.2,
  uncommon: 0.34,
  rare: 0.5,
  epic: 0.68,
  legendary: 0.86,
  mythic: 1,
};

const card = (
  id: string,
  slot: Slot,
  name: string,
  rarity: Rarity,
  from: TierId,
  look: Look,
  blurb: string,
  extra: { set?: SetId; unique?: UniqueId } = {},
): CardDef => {
  const mods: CardDef["mods"] = {};
  for (const [k, v] of Object.entries(SLOT_BASE[slot] ?? {}) as [StatKey, number][])
    mods[k] = Math.round(v * BASE_SHARE[rarity] * 1000) / 1000;
  const cosmetic = !SLOT_BASE[slot];
  return {
    id,
    slot,
    name,
    rarity,
    from,
    look,
    blurb,
    mods,
    unlockFt: Infinity,
    cosmetic,
    ...extra,
  };
};

export const CARDS: CardDef[] = [
  // Power Hitter
  card(
    "p-thunder",
    "bat",
    "Thunderstick",
    "legendary",
    "major",
    { main: 0x2a3350, accent: 0xffd93a, glow: 0x3a3a08, kind: "bolt" },
    "Leaves a smell of rain and burnt pine.",
    { set: "power", unique: "thunder" },
  ),
  card(
    "p-cannon",
    "ball",
    "Cannonball",
    "rare",
    "rookie",
    { main: 0x3a3f4c, accent: 0xff7a3c, kind: "rivets" },
    "Technically a baseball. Technically.",
    { set: "power" },
  ),
  card(
    "p-grips",
    "gloves",
    "Iron Grips",
    "common",
    "rookie",
    { main: 0x6a7180, accent: 0xe8452c },
    "For opening jars and long at-bats.",
    { set: "power" },
  ),
  card(
    "p-anchor",
    "cleats",
    "Anchor Cleats",
    "uncommon",
    "rookie",
    { main: 0x8a1f2d, accent: 0x20242e },
    "Nothing moves until you say so.",
    { set: "power" },
  ),
  card(
    "p-sleeves",
    "uniform",
    "Cutoff Reds",
    "common",
    "rookie",
    { main: 0xd8322f, accent: 0xfff6e3, kind: "plain" },
    "Sun's out.",
    { set: "power" },
  ),
  card(
    "p-bull",
    "helmet",
    "Bull Helmet",
    "epic",
    "minor",
    { main: 0x7a1420, accent: 0xfff0d2, kind: "horns" },
    "Charges first, asks questions later.",
    { set: "power" },
  ),
  // Precision
  card(
    "c-fungo",
    "bat",
    "Fungo Wand",
    "common",
    "rookie",
    { main: 0xe9c88f, accent: 0x2f7fd6, kind: "wood" },
    "Skinny, honest and very picky.",
    { set: "precision" },
  ),
  card(
    "c-corner",
    "ball",
    "Painted Corner",
    "epic",
    "minor",
    { main: 0xf4f6fb, accent: 0x2f7fd6, glow: 0x0a1a30, kind: "target" },
    "Finds the bat, somehow.",
    { set: "precision" },
  ),
  card(
    "c-surgeon",
    "gloves",
    "Surgeon's Gloves",
    "rare",
    "rookie",
    { main: 0x7fd6e8, accent: 0xffffff },
    "Steady, sterile, slightly smug.",
    { set: "precision" },
  ),
  card(
    "c-plates",
    "cleats",
    "Balance Plates",
    "uncommon",
    "rookie",
    { main: 0xf0f3f8, accent: 0x2f7fd6 },
    "Level to a tenth of a degree.",
    { set: "precision" },
  ),
  card(
    "c-chalk",
    "uniform",
    "Chalk Stripes",
    "common",
    "rookie",
    { main: 0xe6ecf5, accent: 0x2f5fa8, kind: "stripes" },
    "Neatest kit on the team.",
    { set: "precision" },
  ),
  card(
    "c-hawkeye",
    "helmet",
    "Hawkeye Visor",
    "legendary",
    "allstar",
    { main: 0x1c2436, accent: 0xff8a3c, glow: 0x2a1000, kind: "visor" },
    "Reads the stitches from sixty feet.",
    { set: "precision", unique: "hawkeye" },
  ),
  // Bounce Master
  card(
    "b-spring",
    "bat",
    "Springwood Bat",
    "uncommon",
    "rookie",
    { main: 0x9ed36a, accent: 0x2c6a3a, kind: "wood" },
    "Cut from a tree that never sat still.",
    { set: "bounce" },
  ),
  card(
    "b-rubber",
    "ball",
    "Rubber Core Baseball",
    "legendary",
    "minor",
    { main: 0x35d07f, accent: 0x0f4a2a, glow: 0x06301a, kind: "bands" },
    "Banned from three gymnasiums.",
    { set: "bounce", unique: "rubber" },
  ),
  card(
    "b-tumble",
    "gloves",
    "Tumble Mitts",
    "common",
    "rookie",
    { main: 0x57a84a, accent: 0xfff6e3 },
    "Padded in case you follow the ball.",
    { set: "bounce" },
  ),
  card(
    "b-pogo",
    "cleats",
    "Pogo Cleats",
    "rare",
    "rookie",
    { main: 0x2c9a58, accent: 0xffd24a },
    "Walking to first takes practice.",
    { set: "bounce" },
  ),
  card(
    "b-trampo",
    "uniform",
    "Trampoline Kit",
    "epic",
    "minor",
    { main: 0x15663a, accent: 0xb6ff7a, glow: 0x04200e, kind: "sash" },
    "Woven from retired trampolines.",
    { set: "bounce" },
  ),
  card(
    "b-bumper",
    "helmet",
    "Bumper Cap",
    "common",
    "rookie",
    { main: 0x3fae6a, accent: 0xffffff, kind: "ridge" },
    "Go on, knock.",
    { set: "bounce" },
  ),
  // Distance King
  card(
    "d-glider",
    "bat",
    "Glider Bat",
    "rare",
    "rookie",
    { main: 0xdff4ff, accent: 0x22a7c9, kind: "metal" },
    "Hollow, light, barely there.",
    { set: "distance" },
  ),
  card(
    "d-dart",
    "ball",
    "Dart Ball",
    "uncommon",
    "rookie",
    { main: 0x22a7c9, accent: 0xffffff, kind: "dimples" },
    "Prefers straight lines.",
    { set: "distance" },
  ),
  card(
    "d-drivers",
    "gloves",
    "Long-Haul Gloves",
    "epic",
    "minor",
    { main: 0x0f5a72, accent: 0x9fe6ff, glow: 0x032028 },
    "Ten and two, all the way.",
    { set: "distance" },
  ),
  card(
    "d-runners",
    "cleats",
    "Mile Markers",
    "common",
    "rookie",
    { main: 0x3c9ec0, accent: 0xfff6e3 },
    "One for every mile so far.",
    { set: "distance" },
  ),
  card(
    "d-wind",
    "uniform",
    "Windbreaker",
    "legendary",
    "major",
    { main: 0x1f8fb0, accent: 0xe9fbff, glow: 0x052a38, kind: "chevrons" },
    "The breeze goes around.",
    { set: "distance", unique: "windbreaker" },
  ),
  card(
    "d-aerolid",
    "helmet",
    "Teardrop Lid",
    "uncommon",
    "rookie",
    { main: 0x8fdcf0, accent: 0x0f5a72, kind: "fin" },
    "Borrowed from a cyclist.",
    { set: "distance" },
  ),
  // Golden Glove
  card(
    "g-slugger",
    "bat",
    "The Golden Slugger",
    "legendary",
    "minor",
    { main: 0xf7c331, accent: 0x8a1f2d, glow: 0x5a3a00, kind: "gold" },
    "Record books keep a page open for it.",
    { set: "gold", unique: "goldrush" },
  ),
  card(
    "g-token",
    "ball",
    "Souvenir Ball",
    "common",
    "rookie",
    { main: 0xf3e2b8, accent: 0xb8780a },
    "Signed by someone, illegibly.",
    { set: "gold" },
  ),
  card(
    "g-glove",
    "gloves",
    "Gold Glove",
    "epic",
    "major",
    { main: 0xf2b52a, accent: 0xfff0c0, glow: 0x4a3000 },
    "Award-winning. It'll tell you.",
    { set: "gold" },
  ),
  card(
    "g-wing",
    "cleats",
    "Wingtips",
    "rare",
    "minor",
    { main: 0x4a2d1c, accent: 0xf7c331 },
    "Dress code, but make it cleats.",
    { set: "gold" },
  ),
  card(
    "g-suit",
    "uniform",
    "Owner's Box Suit",
    "uncommon",
    "rookie",
    { main: 0x24304f, accent: 0xf7c331, kind: "stripes" },
    "Two buttons. One bat.",
    { set: "gold" },
  ),
  card(
    "g-visor",
    "helmet",
    "High Roller",
    "uncommon",
    "rookie",
    { main: 0x1d6b45, accent: 0xf7c331, kind: "ridge" },
    "Deals itself in.",
    { set: "gold" },
  ),
  // Cosmic
  card(
    "x-comet",
    "bat",
    "Comet Tail",
    "epic",
    "hof",
    { main: 0x2c2f7a, accent: 0x9fe6ff, glow: 0x101a5a, kind: "plasma" },
    "Swings by every seventy-six years.",
    { set: "cosmic" },
  ),
  card(
    "x-pulsar",
    "ball",
    "Pulsar Ball",
    "epic",
    "hof",
    { main: 0x38208a, accent: 0xff8af0, glow: 0x2a1078, kind: "orbit" },
    "Blinks 716 times a second.",
    { set: "cosmic" },
  ),
  card(
    "x-gravity",
    "gloves",
    "Gravity Breaker",
    "mythic",
    "cosmic",
    { main: 0x5a2fd6, accent: 0x7df9ff, glow: 0x3a1a90 },
    "Down is a suggestion.",
    { set: "cosmic", unique: "gravityBreaker" },
  ),
  card(
    "x-moon",
    "cleats",
    "Moonwalkers",
    "legendary",
    "hof",
    { main: 0xdfe4f2, accent: 0x7a5cff, glow: 0x2a2f48 },
    "One small step, several long ones.",
    { set: "cosmic", unique: "moonwalk" },
  ),
  card(
    "x-nova",
    "uniform",
    "Supernova Kit",
    "epic",
    "hof",
    { main: 0x23104f, accent: 0xff6ad1, glow: 0x18083a, kind: "stars" },
    "Visible in daylight.",
    { set: "cosmic" },
  ),
  card(
    "x-saturn",
    "helmet",
    "Ringed Helm",
    "epic",
    "hof",
    { main: 0x3a2a7a, accent: 0xffd36a, glow: 0x140a3a, kind: "ring" },
    "Mind the rings in doorways.",
    { set: "cosmic" },
  ),
  // Mythic one-offs
  card(
    "m-meteor",
    "bat",
    "Meteor Bat",
    "mythic",
    "major",
    { main: 0x2a1512, accent: 0xff6a1e, glow: 0x5a1400, kind: "meteor" },
    "Still warm.",
    { set: "power", unique: "meteorBat" },
  ),
  card(
    "m-phoenix",
    "ball",
    "Phoenix Baseball",
    "mythic",
    "allstar",
    { main: 0xff5a1e, accent: 0xffe08a, glow: 0xb03000, kind: "flame" },
    "You can't lose it. People have tried.",
    { set: "distance", unique: "phoenix" },
  ),
  card(
    "m-quantum",
    "ball",
    "Quantum Baseball",
    "mythic",
    "hof",
    { main: 0x0f2a4a, accent: 0x5af2ff, glow: 0x0a5a78, kind: "quantum" },
    "Fair and foul until observed.",
    { set: "bounce", unique: "quantum" },
  ),
  card(
    "m-cosmic",
    "bat",
    "Cosmic Slugger",
    "mythic",
    "cosmic",
    { main: 0x1a0f3f, accent: 0xff8af0, glow: 0x4a1a9a, kind: "galaxy" },
    "Homesick for somewhere far away.",
    { set: "cosmic", unique: "cosmicSlugger" },
  ),

  // Looks only
  card(
    "t-chalk",
    "trail",
    "Chalk Line",
    "uncommon",
    "rookie",
    { main: 0xfff6e3, accent: 0xd9c9a0, kind: "dust" },
    "Straight down the baseline.",
  ),
  card(
    "t-flame",
    "trail",
    "Afterburner",
    "rare",
    "minor",
    { main: 0xff6a2b, accent: 0xffd24a, kind: "sparks", colors: [0xffe08a, 0xff7a2b, 0xc92a10] },
    "Do not touch the ball.",
  ),
  card(
    "t-rainbow",
    "trail",
    "Rain Delay",
    "epic",
    "major",
    {
      main: 0xff5a5a,
      accent: 0x5a8aff,
      kind: "ribbon",
      colors: [0xff5a5a, 0xffb03a, 0xffee5a, 0x4dd07a, 0x4a9aff, 0xa06aff],
    },
    "Worth the wait.",
  ),
  card(
    "t-gilded",
    "trail",
    "Golden Arc",
    "legendary",
    "allstar",
    { main: 0xffd24a, accent: 0xfff2b8, kind: "sparks", colors: [0xfff2b8, 0xffc83d, 0xb8780a] },
    "Every hit a highlight.",
  ),
  card(
    "t-galaxy",
    "trail",
    "Milky Way",
    "mythic",
    "cosmic",
    {
      main: 0x9a6bff,
      accent: 0x7df9ff,
      kind: "stars",
      colors: [0xffffff, 0x7df9ff, 0x9a6bff, 0xff6ad1],
    },
    "About a hundred billion sparkles.",
  ),
  card(
    "i-dust",
    "impact",
    "Dust-Up",
    "common",
    "rookie",
    { main: 0xc98a4b, accent: 0xf0cf86, kind: "puff" },
    "Somebody rake that.",
  ),
  card(
    "i-confetti",
    "impact",
    "Parade Day",
    "rare",
    "rookie",
    {
      main: 0xff5a5a,
      accent: 0x5a8aff,
      kind: "confetti",
      colors: [0xff5a5a, 0xffd24a, 0x4dd07a, 0x4a9aff, 0xffffff],
    },
    "Every swing is the last out.",
  ),
  card(
    "i-frost",
    "impact",
    "Cold Snap",
    "epic",
    "major",
    { main: 0x9fe6ff, accent: 0xffffff, kind: "shards", colors: [0x9fe6ff, 0xffffff, 0x5ac8ff] },
    "Brrr-eaking ball.",
  ),
  card(
    "i-jackpot",
    "impact",
    "Cash Register",
    "legendary",
    "allstar",
    { main: 0xffc83d, accent: 0xfff2b8, kind: "coins", colors: [0xffc83d, 0xfff2b8, 0xd99a00] },
    "Purely decorative money.",
  ),
  card(
    "i-supernova",
    "impact",
    "Supernova",
    "mythic",
    "cosmic",
    {
      main: 0xff6ad1,
      accent: 0x7df9ff,
      kind: "nova",
      colors: [0xffffff, 0x7df9ff, 0xff6ad1, 0x9a6bff],
    },
    "A star went out for this.",
  ),
  card(
    "f-eyeblack",
    "flair",
    "Eye Black",
    "common",
    "rookie",
    { main: 0x1b1d26, accent: 0x1b1d26, kind: "eyeblack" },
    "Twice the glare, half the glare.",
  ),
  card(
    "f-stache",
    "flair",
    "Seventies Stache",
    "uncommon",
    "rookie",
    { main: 0x4a2d1c, accent: 0x4a2d1c, kind: "stache" },
    "Bats .300 on its own.",
  ),
  card(
    "f-gum",
    "flair",
    "Bubble Gum",
    "rare",
    "minor",
    { main: 0xff8ac0, accent: 0xffc0de, kind: "gum" },
    "Third pack since breakfast.",
  ),
  card(
    "f-beard",
    "flair",
    "Playoff Beard",
    "epic",
    "major",
    { main: 0x8a3f1c, accent: 0x8a3f1c, kind: "beard" },
    "Unshaven since April.",
  ),
  card(
    "f-wings",
    "flair",
    "Rally Wings",
    "legendary",
    "hof",
    { main: 0xfff6e3, accent: 0xffd24a, glow: 0x3a3010, kind: "wings" },
    "Not aerodynamic. Very inspiring.",
  ),
];
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c])) as Record<string, CardDef>;
/** Everything wearable, from the shop or from packs, by id. */
export const GEAR: Record<string, ItemDef> = { ...ITEM, ...CARD };

/** The binder's pages. */
export const PAGES: { id: string; name: string; color: string; cards: CardDef[] }[] = [
  ...SETS.map((s) => ({
    id: s.id as string,
    name: s.name,
    color: s.color,
    cards: CARDS.filter((c) => c.set === s.id),
  })),
  { id: "looks", name: "Show-Offs", color: "#d3568f", cards: CARDS.filter((c) => c.cosmetic) },
];
