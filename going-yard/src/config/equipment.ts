export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type Slot = "bat" | "ball" | "gloves" | "cleats" | "uniform" | "accessory";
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
  | "earn";

export const STAT_NAMES: Record<StatKey, string> = {
  power: "Power",
  batSpeed: "Bat speed",
  precision: "Sweet spot",
  control: "Launch control",
  bounce: "Bounce",
  aero: "Aerodynamics",
  momentum: "Roll",
  crit: "Crit chance",
  critPower: "Crit power",
  luck: "Luck",
  earn: "Earnings",
};

export const RARITY: Record<Rarity, { name: string; color: string; priceFactor: number }> = {
  common: { name: "Common", color: "#8b95a5", priceFactor: 1 },
  uncommon: { name: "Uncommon", color: "#3fa65a", priceFactor: 1.4 },
  rare: { name: "Rare", color: "#2f7fd6", priceFactor: 2 },
  epic: { name: "Epic", color: "#9a4fd8", priceFactor: 3 },
  legendary: { name: "Legendary", color: "#ee8a12", priceFactor: 4.5 },
  mythic: { name: "Mythic", color: "#e3345f", priceFactor: 6 },
};
export const SLOTS: { id: Slot; name: string }[] = [
  { id: "bat", name: "Bats" },
  { id: "ball", name: "Balls" },
  { id: "gloves", name: "Gloves" },
  { id: "cleats", name: "Cleats" },
  { id: "uniform", name: "Kits" },
  { id: "accessory", name: "Extras" },
];

export interface Look {
  main: number;
  accent: number;
  glow?: number;
  /** Shape or pattern variant. */
  kind?: string;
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
): ItemDef => ({ slot, id, name, rarity, unlockFt, mods, look, blurb, rings });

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
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, ItemDef>;
export const STARTERS: Record<Slot, string> = {
  bat: "bat-wood",
  ball: "ball-std",
  gloves: "glove-worn",
  cleats: "cleat-old",
  uniform: "uni-home",
  accessory: "acc-none",
};
