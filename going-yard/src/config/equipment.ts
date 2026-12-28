export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type Slot =
  | "bat"
  | "ball"
  | "gloves"
  | "cleats"
  | "uniform"
  | "helmet"
  | "accessory"
  | "trail"
  | "impact"
  | "flair";
export type StatKey =
  | "power"
  | "batSpeed"
  | "precision"
  | "control"
  | "bounce"
  | "aero"
  | "momentum"
  | "crit"
  | "critPower"
  | "luck"
  | "earn"
  | "boost"
  | "tough"
  | "env";

export const STAT_NAMES: Record<StatKey, string> = {
  power: "Power",
  batSpeed: "Launch speed",
  precision: "Sweet spot",
  control: "Launch control",
  bounce: "Bounce",
  aero: "Aerodynamics",
  momentum: "Roll",
  crit: "Crit chance",
  critPower: "Crit power",
  luck: "Luck",
  earn: "Earnings",
  boost: "Power-ups",
  tough: "Obstacle resistance",
  env: "World boosts",
};

export const GEAR_KEYS = Object.keys(STAT_NAMES) as StatKey[];

export const RARITY: Record<Rarity, { name: string; color: string; priceFactor: number }> = {
  common: { name: "Common", color: "#8b95a5", priceFactor: 1 },
  uncommon: { name: "Uncommon", color: "#3fa65a", priceFactor: 1.4 },
  rare: { name: "Rare", color: "#2f7fd6", priceFactor: 2 },
  epic: { name: "Epic", color: "#9a4fd8", priceFactor: 3 },
  legendary: { name: "Legendary", color: "#eda200", priceFactor: 4.5 },
  mythic: { name: "Mythic", color: "#dc2430", priceFactor: 6 },
};
export const RARITIES = Object.keys(RARITY) as Rarity[];
export const rankOf = (r: Rarity): number => RARITIES.indexOf(r);

/** Cosmetic slots change how things look and never carry stats. */
export const SLOTS: { id: Slot; name: string; one: string; job: string; cosmetic?: boolean }[] = [
  { id: "bat", name: "Bats", one: "Bat", job: "Hitting power" },
  { id: "ball", name: "Balls", one: "Ball", job: "Air, bounce and roll" },
  { id: "gloves", name: "Gloves", one: "Gloves", job: "Timing and crits" },
  { id: "cleats", name: "Cleats", one: "Cleats", job: "Stance and launch angle" },
  { id: "uniform", name: "Kits", one: "Kit", job: "Earnings and power-ups" },
  { id: "helmet", name: "Helmets", one: "Helmet", job: "Obstacles and world boosts" },
  { id: "accessory", name: "Extras", one: "Extra", job: "A bit of everything" },
  { id: "trail", name: "Trails", one: "Ball trail", job: "Looks only", cosmetic: true },
  { id: "impact", name: "Effects", one: "Hit effect", job: "Looks only", cosmetic: true },
  { id: "flair", name: "Flair", one: "Flair", job: "Looks only", cosmetic: true },
];
export const SLOT = Object.fromEntries(SLOTS.map((s) => [s.id, s])) as Record<
  Slot,
  (typeof SLOTS)[number]
>;

export interface Look {
  main: number;
  accent: number;
  glow?: number;
  /** Shape or pattern variant. */
  kind?: string;
  /** Extra colours for trails and hit effects. */
  colors?: number[];
  /** Evolved gear: 1 or 2. Adds pieces that circle it. */
  tier?: number;
}
export interface ItemDef {
  id: string;
  slot: Slot;
  name: string;
  rarity: Rarity;
  blurb: string;
  mods: Partial<Record<StatKey, number>>;
  /** Personal record needed before it can be bought. */
  unlockFt: number;
  /** Awarded only by Hall of Fame inductions. */
  rings?: number;
  /** Awarded only by reaching this career rank, counted from 1. */
  rank?: number;
  /** Awarded only by finishing this feat, from config/hall.ts. */
  feat?: string;
  look: Look;
}

const item = (
  slot: Slot,
  id: string,
  name: string,
  rarity: Rarity,
  unlockFt: number,
  mods: ItemDef["mods"],
  look: Look,
  blurb: string,
  rings?: number,
  rank?: number,
): ItemDef => ({ slot, id, name, rarity, unlockFt, mods, look, blurb, rings, rank });
/** Looks from other worlds. */
const souvenir = (
  feat: string,
  slot: Slot,
  id: string,
  name: string,
  look: Look,
  blurb: string,
): ItemDef => ({ slot, id, name, rarity: "mythic", unlockFt: 0, mods: {}, look, blurb, feat });

export const ITEMS: ItemDef[] = [
  item(
    "bat",
    "bat-wood",
    "Wooden Bat",
    "common",
    0,
    {},
    { main: 0xd9a05b, accent: 0x7a4a22, kind: "wood" },
    "Found in the garage. Still swings.",
  ),
  item(
    "bat",
    "bat-alu",
    "Aluminum Bat",
    "common",
    500,
    { batSpeed: 0.12 },
    { main: 0xc9d3de, accent: 0x2b62c9, kind: "metal" },
    "That ping you can hear three streets away.",
  ),
  item(
    "bat",
    "bat-comp",
    "Composite Bat",
    "uncommon",
    2500,
    { batSpeed: 0.08, precision: 0.25, control: 0.1 },
    { main: 0x20242e, accent: 0xf04b3a, kind: "metal" },
    "Forgiving barrel for steady hands.",
  ),
  item(
    "bat",
    "bat-ti",
    "Titanium Bat",
    "rare",
    12_000,
    { power: 0.3, precision: -0.1 },
    { main: 0x9fb0c4, accent: 0xf7c331, kind: "metal" },
    "Heavy hitter with a smaller sweet spot.",
  ),
  item(
    "bat",
    "bat-carbon",
    "Carbon Fiber Bat",
    "rare",
    60_000,
    { batSpeed: 0.24, crit: 0.08 },
    { main: 0x15181f, accent: 0x36d1a0, kind: "metal" },
    "Weighs less than the ball.",
  ),
  item(
    "bat",
    "bat-plasma",
    "Plasma Bat",
    "epic",
    350_000,
    { power: 0.25, crit: 0.14, critPower: 0.2 },
    { main: 0x3a2a7a, accent: 0xff5ad1, glow: 0xff3fc8, kind: "plasma" },
    "Contained lightning. Mostly contained.",
  ),
  item(
    "bat",
    "bat-grav",
    "Gravity Bat",
    "legendary",
    3_000_000,
    { power: 0.18, aero: 0.5, control: 0.15 },
    { main: 0x14203f, accent: 0x5ad7ff, glow: 0x35b8ff, kind: "rings" },
    "The ball forgets which way is down.",
  ),
  item(
    "bat",
    "bat-cosmic",
    "Cosmic Bat",
    "mythic",
    30_000_000,
    { power: 0.5, batSpeed: 0.2, luck: 0.06 },
    { main: 0x2b1055, accent: 0xffd35a, glow: 0x9a6bff, kind: "rings" },
    "Turned from the heart of a small star.",
  ),
  item(
    "bat",
    "bat-hall",
    "The Immortal",
    "mythic",
    0,
    { power: 0.35, earn: 0.35, crit: 0.08 },
    { main: 0xf7c331, accent: 0xffffff, glow: 0xb8780a, kind: "metal" },
    "Solid gold. For inductees only.",
    1,
  ),
  item(
    "bat",
    "bat-allstar",
    "All-Star Lumber",
    "epic",
    0,
    { batSpeed: 0.18, precision: 0.2, crit: 0.08 },
    { main: 0x7a2230, accent: 0xf7c331, kind: "wood" },
    "Voted in. Turned from a single perfect ash tree.",
    undefined,
    6,
  ),

  item(
    "ball",
    "ball-std",
    "Standard Baseball",
    "common",
    0,
    {},
    { main: 0xfdfaf2, accent: 0xd8322f },
    "108 stitches of possibility.",
  ),
  item(
    "ball",
    "ball-rein",
    "Reinforced Baseball",
    "uncommon",
    1200,
    { momentum: 0.35 },
    { main: 0xe8dcc0, accent: 0x2d3340 },
    "Dense core. Rolls through anything.",
  ),
  item(
    "ball",
    "ball-bounce",
    "High-Bounce Baseball",
    "rare",
    8000,
    { bounce: 0.4, aero: -0.1 },
    { main: 0x47d17c, accent: 0xffffff },
    "Rubber heart, a little draggy in the air.",
  ),
  item(
    "ball",
    "ball-aero",
    "Aerodynamic Baseball",
    "rare",
    25_000,
    { aero: 0.6, bounce: -0.1 },
    { main: 0x3f8fe8, accent: 0xffffff },
    "Dimpled like it wandered off a golf course.",
  ),
  item(
    "ball",
    "ball-anti",
    "Anti-Gravity Baseball",
    "epic",
    180_000,
    { aero: 0.4, bounce: 0.25 },
    { main: 0x8c6bff, accent: 0xd8ffef, glow: 0x4a2fd0 },
    "Falls when it feels like it.",
  ),
  item(
    "ball",
    "ball-plasma",
    "Plasma Baseball",
    "legendary",
    1_500_000,
    { power: 0.2, crit: 0.1, earn: 0.15 },
    { main: 0xff6a2b, accent: 0xffe08a, glow: 0xff4a10 },
    "Handle with oven gloves.",
  ),
  item(
    "ball",
    "ball-cosmic",
    "Cosmic Baseball",
    "mythic",
    60_000_000,
    { aero: 0.6, bounce: 0.3, luck: 0.08 },
    { main: 0x1a1140, accent: 0x7df9ff, glow: 0x5a2fd6 },
    "Contains one (1) galaxy.",
  ),

  item(
    "gloves",
    "glove-worn",
    "Hand-Me-Down Gloves",
    "common",
    0,
    {},
    { main: 0xb98555, accent: 0x7a4a22 },
    "Your cousin's. He went pro in accounting.",
  ),
  item(
    "gloves",
    "glove-tack",
    "Pine Tar Grips",
    "uncommon",
    900,
    { control: 0.12, precision: 0.1 },
    { main: 0x3b2a20, accent: 0xe07a2c },
    "Technically legal.",
  ),
  item(
    "gloves",
    "glove-steady",
    "Steady Hands",
    "rare",
    20_000,
    { precision: 0.45 },
    { main: 0x1f7a6d, accent: 0xffffff },
    "For players who live on perfect.",
  ),
  item(
    "gloves",
    "glove-gambler",
    "Gambler's Wraps",
    "epic",
    150_000,
    { crit: 0.12, critPower: 0.35, control: -0.1 },
    { main: 0x8a1f3d, accent: 0xf7c331 },
    "Feast or famine.",
  ),
  item(
    "gloves",
    "glove-midas",
    "Midas Mitts",
    "legendary",
    5_000_000,
    { earn: 0.6 },
    { main: 0xf7c331, accent: 0xb8780a, glow: 0x7a5200 },
    "Everything they touch.",
  ),

  item(
    "cleats",
    "cleat-old",
    "Sandlot Sneakers",
    "common",
    0,
    {},
    { main: 0xf0ede4, accent: 0xd8322f },
    "One lace. Two feet.",
  ),
  item(
    "cleats",
    "cleat-spike",
    "Spiked Cleats",
    "uncommon",
    1800,
    { power: 0.08 },
    { main: 0x20242e, accent: 0xf7c331 },
    "Dig in and drive.",
  ),
  item(
    "cleats",
    "cleat-spring",
    "Spring Loaders",
    "rare",
    35_000,
    { bounce: 0.25, power: 0.06 },
    { main: 0x3fbf6a, accent: 0x15402a },
    "Good vibrations, passed on to the ball.",
  ),
  item(
    "cleats",
    "cleat-lucky",
    "Lucky Strikes",
    "epic",
    250_000,
    { luck: 0.12, earn: 0.1 },
    { main: 0x7a3fd0, accent: 0x7dffb0 },
    "Four-leaf clover in each heel.",
  ),
  item(
    "cleats",
    "cleat-rocket",
    "Rocket Boots",
    "legendary",
    8_000_000,
    { power: 0.22, momentum: 0.4 },
    { main: 0xe8452c, accent: 0xffffff, glow: 0x7a1500 },
    "Please swing outdoors.",
  ),

  item(
    "uniform",
    "uni-home",
    "Home Whites",
    "common",
    0,
    {},
    { main: 0xfdfaf2, accent: 0xd8322f, kind: "plain" },
    "Clean. For now.",
  ),
  item(
    "uniform",
    "uni-stripe",
    "Pinstripes",
    "uncommon",
    3000,
    { earn: 0.15 },
    { main: 0xf4f6fb, accent: 0x22335c, kind: "stripes" },
    "Dress for the payday you want.",
  ),
  item(
    "uniform",
    "uni-road",
    "Road Warriors",
    "rare",
    50_000,
    { momentum: 0.3, aero: 0.15 },
    { main: 0x56657d, accent: 0xff7a3c, kind: "sash" },
    "Built for distance.",
  ),
  item(
    "uniform",
    "uni-astro",
    "Flight Suit",
    "epic",
    1_000_000,
    { aero: 0.4, power: 0.08 },
    { main: 0xff8a3c, accent: 0x1d2a4d, kind: "sash" },
    "Rated to 60,000 feet. Then you're on your own.",
  ),
  item(
    "uniform",
    "uni-nebula",
    "Nebula Kit",
    "legendary",
    20_000_000,
    { luck: 0.08, crit: 0.08, bounce: 0.2 },
    { main: 0x4a24a8, accent: 0x7df9ff, glow: 0x1a0a50, kind: "stripes" },
    "Woven from background radiation.",
  ),
  item(
    "uniform",
    "uni-hall",
    "Hall of Famer",
    "mythic",
    0,
    { earn: 0.4, power: 0.2 },
    { main: 0x1a1d26, accent: 0xf7c331, kind: "sash" },
    "Black and gold. Second induction.",
    2,
  ),
  item(
    "uniform",
    "uni-varsity",
    "Varsity Blues",
    "rare",
    0,
    { precision: 0.1, bounce: 0.1, earn: 0.1 },
    { main: 0x2346a8, accent: 0xffd35a, kind: "stripes" },
    "Letters are earned on the field.",
    undefined,
    3,
  ),

  item(
    "accessory",
    "acc-none",
    "Just the Helmet",
    "common",
    0,
    {},
    { main: 0, accent: 0, kind: "none" },
    "Safety first.",
  ),
  item(
    "accessory",
    "acc-shades",
    "Flip-Up Shades",
    "uncommon",
    700,
    { luck: 0.03 },
    { main: 0x20242e, accent: 0xff7a3c, kind: "shades" },
    "The sun never stood a chance.",
  ),
  item(
    "accessory",
    "acc-chain",
    "Rope Chain",
    "rare",
    15_000,
    { earn: 0.12 },
    { main: 0xf7c331, accent: 0xf7c331, kind: "chain" },
    "It's about sending a message.",
  ),
  item(
    "accessory",
    "acc-cape",
    "Rally Cape",
    "epic",
    100_000,
    { bounce: 0.12, momentum: 0.15 },
    { main: 0xd8322f, accent: 0xf7c331, kind: "cape" },
    "No practical purpose. Essential.",
  ),
  item(
    "accessory",
    "acc-halo",
    "Halo",
    "legendary",
    10_000_000,
    { luck: 0.08, precision: 0.2 },
    { main: 0xffe08a, accent: 0xffe08a, glow: 0xffc53a, kind: "halo" },
    "Earned, not given.",
  ),
  item(
    "accessory",
    "acc-crown",
    "Crown of the Yard",
    "mythic",
    0,
    { power: 0.15, earn: 0.3, luck: 0.05 },
    { main: 0xf7c331, accent: 0xe3345f, glow: 0x7a5200, kind: "crown" },
    "Third induction. There is no fourth crown.",
    3,
  ),
  item(
    "helmet",
    "helm-std",
    "Team Helmet",
    "common",
    0,
    {},
    { main: 0xd8322f, accent: 0xffffff, kind: "team" },
    "Matches whatever you're wearing.",
  ),
  item(
    "helmet",
    "helm-catcher",
    "Catcher's Lid",
    "uncommon",
    4000,
    { tough: 0.15 },
    { main: 0x22335c, accent: 0xf7c331, kind: "ridge" },
    "Built to take one off the nose.",
  ),
  item(
    "helmet",
    "helm-pilot",
    "Barnstormer",
    "epic",
    120_000,
    { env: 0.18, boost: 0.1 },
    { main: 0x6b4327, accent: 0xffe0a0, kind: "goggles" },
    "Every gust is a tailwind if you point the right way.",
  ),
  item(
    "helmet",
    "helm-orbit",
    "Orbital Dome",
    "legendary",
    6_000_000,
    { boost: 0.3, aero: 0.2 },
    { main: 0xe9eef7, accent: 0x5ad7ff, glow: 0x16324a, kind: "dome" },
    "Pressurized. Mostly for effect.",
  ),
  item(
    "helmet",
    "helm-legend",
    "Legend's Laurels",
    "legendary",
    0,
    { boost: 0.2, env: 0.2, tough: 0.2 },
    { main: 0xf7c331, accent: 0xffffff, glow: 0x7a5200, kind: "ridge" },
    "They named a street after you. Several, actually.",
    undefined,
    9,
  ),
  item(
    "trail",
    "trail-std",
    "Clean Streak",
    "common",
    0,
    {},
    { main: 0xffffff, accent: 0xffffff, kind: "ball" },
    "Takes the colour of the ball.",
  ),
  item(
    "impact",
    "impact-std",
    "Classic Crack",
    "common",
    0,
    {},
    { main: 0xffffff, accent: 0xffd24a, kind: "none" },
    "Just the bat and the ball.",
  ),
  item(
    "flair",
    "flair-none",
    "No Flair",
    "common",
    0,
    {},
    { main: 0, accent: 0, kind: "none" },
    "All business.",
  ),
  souvenir(
    "tour-parallel",
    "trail",
    "trail-parallel",
    "Two Left Turns",
    { main: 0xff4fb8, accent: 0x35e8ff, kind: "ribbon", colors: [0xff4fb8, 0x35e8ff, 0xffc93d] },
    "Brought home from a street that isn't yours.",
  ),
  souvenir(
    "tour-multiverse",
    "impact",
    "impact-multiverse",
    "Ten at Once",
    { main: 0xc48aff, accent: 0x8ae4ff, kind: "shards", colors: [0xc48aff, 0x8ae4ff, 0xffb0ec] },
    "Every one of you hit it.",
  ),
  souvenir(
    "tour-beyond",
    "flair",
    "flair-beyond",
    "Borrowed Wings",
    { main: 0xfff4d8, accent: 0xffa030, glow: 0x5a3000, kind: "wings" },
    "The Kingdom would like them back at some point.",
  ),
  souvenir(
    "yard-75",
    "trail",
    "trail-infinite",
    "Never Settles",
    { main: 0x6af0c8, accent: 0xf0c43a, kind: "galaxy", colors: [0x6af0c8, 0xf0c43a, 0xff6ab0] },
    "It hasn't been the same colour twice.",
  ),
  souvenir(
    "yard-300",
    "impact",
    "impact-infinite",
    "Seen It All",
    { main: 0xf0c43a, accent: 0x6af0c8, kind: "nova", colors: [0xf0c43a, 0x6af0c8, 0xffffff] },
    "Three hundred places later, it still makes that sound.",
  ),
  souvenir(
    "yard-1000",
    "flair",
    "flair-infinite",
    "Infinite Wings",
    { main: 0x6af0c8, accent: 0xf0c43a, glow: 0x0a5a48, kind: "wings" },
    "A thousand places deep. There's always another one.",
  ),
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, ItemDef>;
export const STARTERS: Record<Slot, string> = {
  bat: "bat-wood",
  ball: "ball-std",
  gloves: "glove-worn",
  cleats: "cleat-old",
  uniform: "uni-home",
  helmet: "helm-std",
  accessory: "acc-none",
  trail: "trail-std",
  impact: "impact-std",
  flair: "flair-none",
};
