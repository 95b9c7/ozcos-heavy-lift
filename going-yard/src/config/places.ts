import { BIOMES, type Biome } from "./biomes";

/**
 * Other worlds. Each keeps the shape of the way out, with the same feet in the same stretches, and
 * puts its own places there. Every place has its own things to hit and one rule of its own.
 */
export type RuleId =
  | "arcade"
  | "slick"
  | "canopy"
  | "eruption"
  | "rotten"
  | "conveyor"
  | "flip"
  | "resonance"
  | "swell"
  | "updraft"
  | "grace"
  | "solar"
  | "pull"
  | "bubbles"
  | "rift";

/** Every figure the place rules use. `ref` is the launch speed, so pushes keep pace with the hit. */
export const PR = {
  /** Each launcher in a row here is stronger than the last. */
  arcade: { step: 0.12, most: 5 },
  /** The first moments of a roll on ice cost nothing. */
  slick: { glide: 0.45 },
  /** Roots overhead knock a rising ball back down and forward. */
  canopy: { height: 42, bounce: 0.6, push: 2, ref: 0.03, most: 5 },
  eruption: { every: 2, lift: 13, liftRef: 0.07, push: 1.5, ref: 0.025, most: 4 },
  /** Nothing here is strong enough to stop a ball. */
  rotten: { push: 0.5, ref: 0.009, most: 12 },
  conveyor: { push: 0.9, ref: 0.016, roll: 0.6, most: 8 },
  /** After a bounce, up is down for a moment. */
  flip: { seconds: 0.75, gravity: -0.3, most: 6 },
  resonance: { push: 0.3, ref: 0.005, most: 7 },
  /** Waves rise and fall. Landing on a rising one throws the ball. */
  swell: { pace: 1.7, lift: 9, liftRef: 0.05, push: 1.6, ref: 0.02, most: 6 },
  /** Falling faster than this is caught by the wind. */
  updraft: { fall: 19, catch: 2.6 },
  /** Landings that cost no speed and come back up. */
  grace: { most: 2, e: 0.86 },
  /** Seconds of flight that earn a Power Bounce. */
  solar: { seconds: 3.4, most: 2 },
  pull: { push: 0.5, ref: 0.009 },
  /** The sea hands a sinking ball back. */
  bubbles: { lift: 9, ref: 0.04, most: 2 },
  rift: { every: 3, seconds: 0.3, most: 1 },
} as const;

export interface Rule {
  name: string;
  text: string;
  color: string;
}
export const RULES: Record<RuleId, Rule> = {
  arcade: {
    name: "Combo meter",
    text: "Every launcher makes the next one stronger",
    color: "#d8369c",
  },
  slick: {
    name: "Black ice",
    text: "Rolling costs nothing at first, and bounces hardly slow",
    color: "#2f7fc0",
  },
  canopy: { name: "Roots overhead", text: "Hit the roof and it throws you on", color: "#2f8a4d" },
  eruption: { name: "Eruption", text: "Every second landing sets one off", color: "#d8401c" },
  rotten: {
    name: "Rusted through",
    text: "Nothing here can stop the ball, only speed it up",
    color: "#8a6a2f",
  },
  conveyor: { name: "Conveyor", text: "The ground is moving your way", color: "#a8691c" },
  flip: {
    name: "Gravity flips",
    text: "After a bounce, down is up for a moment",
    color: "#5a55d0",
  },
  resonance: {
    name: "Resonance",
    text: "Each crystal broken pushes harder than the last",
    color: "#a03fd0",
  },
  swell: {
    name: "Rising wave",
    text: "Land while the sea is rising and it throws you",
    color: "#1878a8",
  },
  updraft: { name: "Updraft", text: "Nothing falls fast up here", color: "#3a86c8" },
  grace: { name: "Grace", text: "Your first two landings are forgiven", color: "#a87a10" },
  solar: { name: "Solar charge", text: "Time in the air earns Power Bounces", color: "#c8780c" },
  pull: { name: "The pull", text: "It drags everything on, and down", color: "#d0601c" },
  bubbles: { name: "Buoyancy", text: "The sea hands a sinking ball back", color: "#2a80b8" },
  rift: { name: "Rift", text: "Every third bounce skips a piece of space", color: "#c03aa8" },
};

type Def = Omit<Biome, "ft" | "len">;
const place = (slot: string, b: Def): Biome => {
  const at = BIOMES.find((x) => x.id === slot)!;
  return { ...b, ft: at.ft, len: at.len };
};
/** Which stretch each place fills. */
export const SLOT: Record<string, string> = {};
const all = (list: [slot: string, b: Def][]): Biome[] =>
  list.map(([slot, b]) => {
    SLOT[b.id] = slot;
    return place(slot, b);
  });

const PARALLEL = all([
  [
    "suburbs",
    {
      id: "neonhood",
      name: "Neon Neighborhood",
      blurb: "Same street. Different power bill.",
      rule: "arcade",
      sky: [0x1a0f4a, 0xff5fa8],
      sun: 0xffb0e0,
      light: 1.9,
      ambient: 1.5,
      ground: [0x2d1f63, 0x271a57, 0x1e1446],
      road: 1,
      glow: 0.8,
      roll: 0.4,
      edge: 0,
      surface: "concrete",
      gravity: 1,
      drag: 1,
      stars: 0.5,
      rock: 0x6a4fd0,
      props: [
        ["neonHouse", 1.3, 19, 24, 1, 1.15],
        ["neonHouse", 1.6, 48, 130, 1, 1.4],
        ["neonPalm", 1.8, 11.5, 40, 0.9, 1.4],
        ["cabinet", 0.7, 11, 13, 1, 1.2],
        ["neonLamp", 0.8, 10, 10.4, 1, 1],
      ],
      landmark: "jukebox",
      objects: {
        bumper: 2.4,
        trampoline: 0.7,
        boostPad: 1.1,
        car: 1,
        sign: 0.8,
        crates: 0.6,
        puddle: 0.4,
      },
      air: { speedRing: 1.4, balloon: 0.8, platform: 0.9, drone: 0.5 },
      ambientFx: "neon",
    },
  ],
  [
    "downtown",
    {
      id: "frostown",
      name: "Frozen Downtown",
      blurb: "The commute has been suspended",
      rule: "slick",
      sky: [0x5f86b8, 0xe4eef8],
      sun: 0xe4f0ff,
      light: 2.2,
      ambient: 1.8,
      ground: [0xdcecf7, 0xc6dcec, 0xa9c4da],
      road: 0.5,
      roll: 0.5,
      edge: 0,
      surface: "ice",
      gravity: 1,
      drag: 1,
      rock: 0xa8d4f0,
      props: [
        ["frozenTower", 1.5, 24, 30, 0.8, 1.2],
        ["frozenTower", 2.4, 52, 170, 0.9, 1.8],
        ["snowdrift", 2.4, 11, 40, 0.8, 1.6],
        ["frozenBus", 0.7, 11.5, 14, 1, 1],
        ["lamp", 0.7, 10, 10.4, 1, 1],
      ],
      landmark: "frozenLiberty",
      objects: {
        vent: 1.8,
        trampoline: 0.8,
        boostPad: 0.9,
        ramp: 0.8,
        iceBlock: 1.1,
        icicle: 1.7,
        snowman: 0.8,
        car: 0.7,
        ice: 0.9,
      },
      air: { balloon: 0.7, speedRing: 1.2, platform: 1, blimp: 0.7 },
      ambientFx: "snow",
    },
  ],
  [
    "forest",
    {
      id: "inverted",
      name: "Inverted Forest",
      blurb: "Mind the trees. They're above you.",
      rule: "canopy",
      sky: [0x123a3a, 0x9fe0b0],
      sun: 0xd8ffb8,
      light: 2,
      ambient: 1.6,
      ground: [0x3f7a58, 0x35694f, 0x2a5a48],
      roll: 2,
      edge: 14,
      surface: "moss",
      gravity: 1,
      drag: 1,
      rock: 0x5f8a6a,
      props: [
        ["hangPine", 7, 12, 60, 1, 1.9],
        ["hangPine", 5, 60, 150, 1.4, 2.4],
        ["rootRoof", 3.4, 24, 100, 1, 1.5],
        ["branchSpan", 0.7, 0, 1, 1, 1],
        ["mushroomTall", 2.2, 13, 70, 0.8, 1.9],
        ["bulb", 1.6, 11, 40, 0.7, 1.3],
      ],
      landmark: "hangHouse",
      objects: {
        mushroom: 2.4,
        boostPad: 0.8,
        ramp: 0.6,
        tree: 0.6,
        hay: 0.7,
        crates: 0.7,
        boulder: 0.6,
        mud: 0.5,
      },
      air: { speedRing: 1.3, balloon: 0.7, platform: 0.8 },
      ambientFx: "leaves",
    },
  ],
  [
    "mountains",
    {
      id: "volcanic",
      name: "Volcanic Mountains",
      blurb: "The peaks are taller. They also explode.",
      rule: "eruption",
      sky: [0x3a1420, 0xff7a3a],
      sun: 0xffb070,
      light: 2.3,
      ambient: 1.3,
      ground: [0x6a4a48, 0x573b3e, 0x3a282e],
      roll: 5,
      edge: 120,
      surface: "regolith",
      gravity: 1,
      drag: 0.92,
      rock: 0x5a3a38,
      props: [
        ["lavaCone", 1.2, 78, 180, 0.8, 1.9],
        ["basalt", 3.4, 13, 80, 0.8, 1.9],
        ["lavaRiver", 1.6, 14, 60, 0.9, 1.5],
        ["burntTree", 2.6, 12, 60, 0.8, 1.6],
      ],
      landmark: "calderas",
      objects: {
        geyser: 2.2,
        trampoline: 0.7,
        ramp: 1.1,
        barrel: 1.2,
        boulder: 1,
        lavaPool: 1,
        crates: 0.6,
      },
      air: { speedRing: 1.2, plane: 0.6, platform: 1, balloon: 0.8 },
      ambientFx: "embers",
    },
  ],
  [
    "future",
    {
      id: "abandoned",
      name: "Abandoned Metropolis",
      blurb: "The future came and went",
      rule: "rotten",
      sky: [0x6f8f8a, 0xe8dcb0],
      sun: 0xffeec0,
      light: 2.4,
      ambient: 1.4,
      ground: [0x8a8f6a, 0x7a8560, 0x6a7a55],
      road: 0.6,
      roll: 0.8,
      edge: 0,
      surface: "concrete",
      gravity: 0.95,
      drag: 0.85,
      rock: 0x8a8a7a,
      props: [
        ["ruinTower", 1.7, 24, 32, 0.8, 1.3],
        ["ruinTower", 2.6, 54, 180, 0.9, 1.9],
        ["brokenArch", 0.5, 18, 40, 1, 1.4],
        ["overgrowth", 3, 11, 60, 0.8, 1.7],
      ],
      landmark: "fallenRobot",
      objects: {
        wreck: 2.4,
        vineNet: 1.7,
        shed: 0.8,
        sign: 1,
        barrel: 0.8,
        canister: 0.9,
        crates: 1,
        boostPad: 0.7,
        trampoline: 0.6,
      },
      air: { drone: 1.2, platform: 1.3, speedRing: 1.2, blimp: 0.7 },
      ambientFx: "dust",
    },
  ],
]);

const MULTIVERSE = all([
  [
    "commercial",
    {
      id: "clockwork",
      name: "Mechanical World",
      blurb: "Wound up and ready to go",
      rule: "conveyor",
      sky: [0x7a5a3c, 0xffe0a8],
      sun: 0xffe2b0,
      light: 2.5,
      ambient: 1.4,
      ground: [0x8a6a44, 0x7a5c3a, 0x6a4f34],
      stripes: 1,
      roll: 0,
      edge: 0,
      surface: "metal",
      gravity: 1,
      drag: 1,
      rock: 0xa8804a,
      props: [
        ["gearTower", 1.6, 21, 30, 0.9, 1.3],
        ["bigGear", 1.4, 16, 60, 0.8, 1.8],
        ["gearTower", 1.6, 52, 130, 1, 1.8],
        ["pipeStack", 1.8, 12, 26, 0.8, 1.3],
      ],
      landmark: "greatClock",
      objects: {
        cog: 2.1,
        piston: 1.7,
        boostPad: 1,
        crates: 0.9,
        canister: 0.8,
        barrel: 0.7,
        shed: 0.5,
      },
      air: { speedRing: 1.2, platform: 1.2, blimp: 1, drone: 0.5 },
      ambientFx: "sparks",
    },
  ],
  [
    "highway",
    {
      id: "skycity",
      name: "Gravity-Reversed City",
      blurb: "Look up. Someone's parking.",
      rule: "flip",
      sky: [0x4a3a9a, 0xffb8d8],
      sun: 0xffd8f0,
      light: 2.3,
      ambient: 1.6,
      ground: [0x8f88b8, 0x857db0, 0x746ca4],
      road: 1,
      roll: 0,
      edge: 0,
      surface: "concrete",
      gravity: 1,
      drag: 1,
      rock: 0x8f88b8,
      props: [
        ["hangTower", 1.8, 22, 60, 0.9, 1.5],
        ["hangTower", 2.2, 60, 170, 1, 1.9],
        ["hangTower", 0.5, 0, 14, 0.55, 0.7],
        ["towerB", 1, 26, 32, 0.6, 0.9],
        ["floatCar", 1.6, 12, 40, 1, 1.2],
      ],
      landmark: "twistTower",
      objects: {
        flipPad: 2.2,
        trampoline: 0.7,
        boostPad: 1,
        car: 1.4,
        sign: 0.8,
        ramp: 0.8,
        barrel: 0.6,
        boulder: 0.4,
      },
      air: { platform: 1.4, speedRing: 1.3, blimp: 0.8, drone: 0.6 },
      ambientFx: "gravity",
    },
  ],
  [
    "desert",
    {
      id: "crystal",
      name: "Crystal Dimension",
      blurb: "Please don't touch anything. Kidding.",
      rule: "resonance",
      sky: [0x4a2a8a, 0xb8f0ff],
      sun: 0xe8f0ff,
      light: 2.4,
      ambient: 1.7,
      ground: [0xa88ae0, 0x957ad0, 0x8066c0],
      glow: 0.25,
      roll: 3,
      edge: 40,
      surface: "ice",
      gravity: 1,
      drag: 0.92,
      stars: 0.3,
      rock: 0xc7a0ff,
      props: [
        ["crystalSpire", 2.6, 14, 90, 0.8, 2.2],
        ["crystalFan", 2.4, 12, 60, 0.8, 1.8],
        ["crystalSpire", 1.6, 80, 170, 2, 3.6],
        ["floatShard", 1.8, 14, 110, 0.8, 2],
      ],
      landmark: "geode",
      objects: {
        crystal: 3.2,
        prism: 1.8,
        boostPad: 0.8,
        trampoline: 0.7,
        boulder: 0.7,
        ramp: 0.6,
      },
      air: { prism: 0.9, speedRing: 1.4, platform: 0.9, balloon: 0.5 },
      ambientFx: "sparks",
    },
  ],
  [
    "ocean",
    {
      id: "endless",
      name: "Infinite Ocean",
      blurb: "The waves go up as well as down",
      rule: "swell",
      sky: [0x1a4a7a, 0xbfe4e0],
      sun: 0xf0ffe8,
      light: 2.3,
      ambient: 1.6,
      ground: [0x17688f, 0x125a80, 0x0f4a70],
      water: 1,
      roll: 0,
      edge: 0,
      surface: "water",
      gravity: 1,
      drag: 0.92,
      rock: 0x4a6a7a,
      props: [
        ["bigWave", 3, 15, 90, 0.8, 1.9],
        ["lighthouse", 0.35, 30, 90, 1, 1.4],
        ["tentacle", 1, 15, 60, 0.8, 1.7],
        ["shipwreck", 0.45, 22, 80, 1, 1.4],
      ],
      landmark: "kraken",
      objects: { whale: 1.5, lily: 1.7, buoy: 1.6, crates: 1, barrel: 0.9, boostPad: 0.6 },
      air: { waterspout: 1.5, speedRing: 1.2, balloon: 0.7, platform: 0.8 },
      ambientFx: "spray",
    },
  ],
  [
    "atmosphere",
    {
      id: "islands",
      name: "Floating Islands",
      blurb: "The ferry is a very large bird",
      rule: "updraft",
      sky: [0x3a8ae0, 0xfff0d0],
      sun: 0xfff4d8,
      light: 2.7,
      ambient: 1.7,
      ground: [0xf4f8ff, 0xe4eefa, 0xc8dcf2],
      roll: 3,
      edge: 14,
      surface: "cloud",
      gravity: 0.72,
      drag: 0.7,
      rock: 0xb8a890,
      props: [
        ["isleSmall", 2.2, 15, 80, 0.8, 1.7],
        ["skyIsle", 1.2, 30, 130, 1, 2.2],
        ["isleFalls", 0.7, 26, 90, 1, 1.7],
        ["cloudPuff", 2, 14, 120, 0.8, 2],
      ],
      landmark: "skyTemple",
      objects: {
        fan: 2.1,
        cloudTramp: 1.5,
        trampoline: 0.6,
        crates: 0.7,
        tree: 0.4,
        boostPad: 0.8,
        barrel: 0.5,
      },
      air: { fan: 1.2, balloon: 1.4, cloudTramp: 1.2, speedRing: 1.4, plane: 0.7 },
      ambientFx: "mist",
    },
  ],
]);

const BEYOND = all([
  [
    "atmosphere",
    {
      id: "celestial",
      name: "Celestial Kingdom",
      blurb: "Shoes off, please",
      rule: "grace",
      sky: [0x4a86ea, 0xffe0dc],
      sun: 0xfff0b8,
      light: 2.7,
      ambient: 1.8,
      ground: [0xffffff, 0xf2ecff, 0xd8cdf4],
      roll: 3,
      edge: 18,
      surface: "cloud",
      gravity: 0.72,
      drag: 0.7,
      stars: 0.4,
      rock: 0xe8d8b8,
      props: [
        ["marbleTemple", 0.8, 26, 100, 0.9, 1.6],
        ["goldColumn", 2.4, 13, 60, 0.8, 1.4],
        ["cloudHill", 2.4, 18, 150, 1, 2.8],
        ["haloTree", 1.6, 13, 70, 0.9, 1.6],
      ],
      landmark: "pearlGate",
      objects: {
        bell: 2.3,
        cloudTramp: 1.6,
        boostPad: 0.9,
        trampoline: 0.5,
        crates: 0.4,
        boulder: 0.4,
      },
      air: { bell: 1.2, cloudTramp: 1.2, speedRing: 1.6, platform: 0.8 },
      ambientFx: "golden",
    },
  ],
  [
    "space",
    {
      id: "dyson",
      name: "Dyson Sphere",
      blurb: "A star with a roof on",
      rule: "solar",
      sky: [0x1a0f08, 0xffa030],
      sun: 0xffd890,
      light: 2.7,
      ambient: 1.3,
      ground: [0x2f3550, 0x272c46, 0x1f2338],
      glow: 0.5,
      roll: 0,
      edge: 26,
      surface: "metal",
      gravity: 0.55,
      drag: 0.6,
      stars: 1,
      rock: 0x6a5a48,
      props: [
        ["solarPanel", 2.8, 13, 90, 0.9, 1.6],
        ["ribSegment", 1, 26, 110, 1, 1.9],
        ["coolTower", 1.2, 18, 80, 0.8, 1.6],
        ["solarPanel", 1.6, 80, 160, 1.8, 3],
      ],
      landmark: "caughtStar",
      objects: {
        sail: 1.8,
        canister: 1.4,
        boostPad: 1.5,
        scrapHeap: 1.4,
        barrel: 0.8,
        trampoline: 0.6,
      },
      air: { sail: 1.6, satellite: 1.6, speedRing: 1.6, platform: 0.8, drone: 0.7 },
      ambientFx: "embers",
    },
  ],
  [
    "moon",
    {
      id: "horizon",
      name: "Black Hole Horizon",
      blurb: "Everything's on its way there",
      rule: "pull",
      sky: [0x020208, 0x3a1408],
      sun: 0xffc890,
      light: 2.5,
      ambient: 1.05,
      ground: [0x3a2f38, 0x2f2630, 0x241d28],
      glow: 0.2,
      roll: 4,
      edge: 40,
      surface: "regolith",
      gravity: 0.56,
      drag: 0.55,
      stars: 1,
      rock: 0x6a5048,
      props: [
        ["bentTower", 1.3, 20, 90, 0.8, 1.7],
        ["debrisArc", 1.8, 14, 110, 0.8, 1.9],
        ["asteroidHigh", 1.8, 14, 130, 0.6, 2],
        ["moonRock", 2.4, 12, 100, 0.7, 2.2],
      ],
      landmark: "eventRing",
      objects: {
        scrapHeap: 2,
        asteroid: 1.2,
        boostPad: 1.3,
        trampoline: 0.9,
        boulder: 0.9,
        canister: 0.8,
        barrel: 0.7,
      },
      air: { speedRing: 2.2, satellite: 1.4, asteroid: 1.5, lens: 1.4 },
      ambientFx: "embers",
    },
  ],
  [
    "alien",
    {
      id: "cosmicsea",
      name: "Cosmic Ocean",
      blurb: "The tide is made of starlight",
      rule: "bubbles",
      sky: [0x0a1a4a, 0x4ad0d8],
      sun: 0xc8f4ff,
      light: 2.2,
      ambient: 1.6,
      ground: [0x1f4a9a, 0x1a3f8a, 0x2a2f80],
      water: 0.8,
      glow: 0.35,
      roll: 2,
      edge: 20,
      surface: "water",
      gravity: 0.6,
      drag: 0.6,
      stars: 0.9,
      nebula: 0.6,
      rock: 0x4a8ad0,
      props: [
        ["starCoral", 2.8, 13, 80, 0.8, 2],
        ["jelly", 1.8, 14, 90, 0.9, 2],
        ["starFish", 1.4, 13, 50, 0.8, 1.6],
        ["bubbleColumn", 1.4, 14, 80, 0.9, 1.8],
      ],
      landmark: "starWhaleRest",
      objects: {
        bubble: 2.2,
        whale: 1.2,
        lily: 0.9,
        crystal: 0.9,
        canister: 0.6,
        boostPad: 0.8,
        buoy: 0.8,
      },
      air: { bubble: 1.8, starRay: 1.6, speedRing: 1.4, ufo: 0.6 },
      ambientFx: "bubbles",
    },
  ],
  [
    "interstellar",
    {
      id: "fractured",
      name: "Fractured Universe",
      blurb: "Somebody dropped it",
      rule: "rift",
      sky: [0x1a0a2a, 0xff6a8a],
      sun: 0xffd0e0,
      light: 2.3,
      ambient: 1.5,
      ground: [0x40306a, 0x36285c, 0x4a2a5a],
      glow: 0.8,
      roll: 3.4,
      edge: 40,
      surface: "starlight",
      gravity: 0.5,
      drag: 0.55,
      stars: 1,
      nebula: 0.7,
      rock: 0x9a5ad0,
      props: [
        ["glassShard", 3, 13, 100, 0.8, 2.4],
        ["houseShard", 0.8, 20, 80, 1, 1.8],
        ["floatShard", 2, 14, 120, 0.9, 2.2],
        ["starCrystal", 1.4, 14, 100, 0.8, 2.2],
      ],
      landmark: "crackedSky",
      objects: {
        portal: 0.5,
        crystal: 1.6,
        prism: 1.4,
        boostPad: 1.2,
        trampoline: 1,
        asteroid: 0.7,
        boulder: 0.6,
        canister: 0.8,
      },
      air: { speedRing: 1.8, lens: 1.2, ufo: 0.9, portal: 0.35, satellite: 0.7 },
      ambientFx: "portal",
    },
  ],
]);

/** Turns up now and then in the Infinite Yard, and nowhere else. */
export const DIAMOND: Biome = {
  id: "diamond",
  name: "The Perfect Diamond",
  blurb: "You found it. Hardly anyone does.",
  rule: "arcade",
  ft: 0,
  len: 1,
  sky: [0x2a6ad8, 0xffe8a0],
  sun: 0xfff2c0,
  light: 2.8,
  ambient: 1.7,
  ground: [0x5fc058, 0x4fb04e, 0x3f9a48],
  stripes: 1,
  roll: 0,
  edge: 0,
  surface: "grass",
  gravity: 1,
  drag: 1,
  rock: 0xffd24a,
  props: [
    ["goldColumn", 2, 12, 16, 1, 1.2],
    ["haloTree", 3, 18, 80, 1, 2],
    ["marbleTemple", 0.8, 34, 120, 1, 1.8],
    ["picket", 4, 10.5, 11, 1, 1],
  ],
  landmark: "pearlGate",
  objects: { gem: 1.6, bell: 1.4, trampoline: 1, boostPad: 1, bumper: 1, crates: 0.6, coin: 1 },
  air: { gem: 1.6, speedRing: 1.6, bell: 1, orb: 0.8 },
  ambientFx: "golden",
};

export const PLACES: Biome[] = [...PARALLEL, ...MULTIVERSE, ...BEYOND];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<string, Biome>;

export type WorldId = "earth" | "parallel" | "multiverse" | "beyond" | "infinite";
export interface WorldDef {
  id: WorldId;
  name: string;
  text: string;
  /** Hall of Fame inductions that open it. */
  inductions: number;
  color: string;
  icon: string;
}
export const WORLDS: WorldDef[] = [
  {
    id: "earth",
    name: "The Way Out",
    text: "Sixteen places from home plate to the stars",
    inductions: 0,
    color: "#2f7fd6",
    icon: "park",
  },
  {
    id: "parallel",
    name: "Parallel Earth",
    text: "Five places you know, gone differently",
    inductions: 3,
    color: "#d8439b",
    icon: "double",
  },
  {
    id: "multiverse",
    name: "The Multiverse",
    text: "Ten strange places in a row",
    inductions: 5,
    color: "#7a4fd8",
    icon: "modes",
  },
  {
    id: "beyond",
    name: "Beyond Reality",
    text: "Nothing after the second mile is as you left it",
    inductions: 10,
    color: "#d8780c",
    icon: "gravity",
  },
  {
    id: "infinite",
    name: "The Infinite Yard",
    text: "A new way out on every hit, and it never settles",
    inductions: 25,
    color: "#148a86",
    icon: "luck",
  },
];
export const WORLD = Object.fromEntries(WORLDS.map((w) => [w.id, w])) as Record<WorldId, WorldDef>;

const fill = (...sets: Biome[][]): Biome[] => {
  const out = [...BIOMES];
  for (const set of sets)
    for (const b of set) out[BIOMES.findIndex((x) => x.id === SLOT[b.id])] = b;
  return out;
};
/** The fixed worlds. Later ones build on the ones before. The Infinite Yard is made in sim/yard.ts. */
export const ROUTES: Record<Exclude<WorldId, "infinite">, Biome[]> = {
  earth: BIOMES,
  parallel: fill(PARALLEL),
  multiverse: fill(PARALLEL, MULTIVERSE),
  beyond: fill(PARALLEL, MULTIVERSE, BEYOND),
};
