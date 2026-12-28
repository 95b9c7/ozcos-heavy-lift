import type { Biome } from "./biomes";
import { BIOMES } from "./biomes";
import { RANKS } from "./ranks";

/** Home fields. They change how the ballpark looks and sounds, and nothing about how the ball flies. */
export type StadiumId =
  | "field"
  | "highschool"
  | "college"
  | "minor"
  | "major"
  | "championship"
  | "hall"
  | "lunar"
  | "cosmic";

export interface StadiumDef {
  id: StadiumId;
  name: string;
  text: string;
  /** Exactly one way in. `ft` is the all-time record. */
  rank?: number;
  inductions?: number;
  ft?: number;
  grass: [string, string];
  dirt: string;
  line: string;
  /** Fence, its top rail, seats and structure. */
  wall: number;
  trim: number;
  seat: number;
  steel: number;
  shirts: number[];
  /** Fielders' uniform and cap, and the pitcher's gear. */
  team: [number, number];
  pitcher: string;
  /** How full and how loud, against the neighborhood field. */
  crowd: number;
  /** Walk-up tune, as MIDI notes. */
  tune: number[];
  /** Replaces the scenery and light around the first field. */
  skin?: Partial<Biome>;
  confetti?: number[];
}

const NIGHT = { sun: 0xdfe8ff, light: 2.3, ambient: 1.25, stars: 0.6 };

export const STADIUMS: StadiumDef[] = [
  {
    id: "field",
    name: "Neighborhood Field",
    text: "Where everybody starts",
    grass: ["#63b84a", "#74c659"],
    dirt: "#cf9460",
    line: "#fffdf4",
    wall: 0x2f7a4d,
    trim: 0xf7c331,
    seat: 0x2b62c9,
    steel: 0xb8c6d6,
    shirts: [0xe8452c, 0xf4b52f, 0x2f7fd6, 0xffffff, 0x3fae6a, 0xf078a8, 0x7a5cff],
    team: [0x3a6fc4, 0x22335c],
    pitcher: "uni-road",
    crowd: 1,
    tune: [67, 72, 76],
  },
  {
    id: "highschool",
    name: "Eastside High",
    text: "Red brick, a school bus and everyone's parents",
    rank: 2,
    grass: ["#5fae49", "#6fbd57"],
    dirt: "#c98a55",
    line: "#ffffff",
    wall: 0x9c2f3a,
    trim: 0xffd24a,
    seat: 0xc7cfd9,
    steel: 0xaab4c0,
    shirts: [0x9c2f3a, 0xffd24a, 0xffffff, 0x9c2f3a, 0x3a4a63],
    team: [0x9c2f3a, 0x5c1822],
    pitcher: "uni-stripe",
    crowd: 0.8,
    tune: [60, 64, 67, 72],
    skin: { sky: [0x4aa6ea, 0xf1f0dc], sun: 0xffe9b8 },
  },
  {
    id: "college",
    name: "Ivy College Yard",
    text: "Ivy on the wall, bells in the tower",
    rank: 3,
    grass: ["#4f9f45", "#62b154"],
    dirt: "#b9794a",
    line: "#fff8e6",
    wall: 0x9a4a36,
    trim: 0xe9dcc0,
    seat: 0x22406e,
    steel: 0xd9cdb4,
    shirts: [0x22406e, 0xf4b52f, 0xffffff, 0x22406e, 0xe9dcc0],
    team: [0x22406e, 0x14284a],
    pitcher: "uni-home",
    crowd: 1.05,
    tune: [55, 60, 64, 67, 64, 67],
    skin: {
      sky: [0x3c8fd6, 0xffe9c4],
      sun: 0xffdfa0,
      ground: [0x5fae49, 0x6ab552, 0x86c264],
      props: [
        ["treeRound", 4, 62, 130, 1.1, 1.9],
        ["chalet", 0.5, 84, 120, 1.1, 1.5],
      ],
    },
  },
  {
    id: "minor",
    name: "Bottlecap Park",
    text: "A Ferris wheel, a giant bottle and far too many ads",
    rank: 4,
    grass: ["#6bb14a", "#7fc35b"],
    dirt: "#d29a63",
    line: "#fffdf4",
    wall: 0x1f7a8c,
    trim: 0xff8a3c,
    seat: 0xff8a3c,
    steel: 0x7fb7bf,
    shirts: [0xff8a3c, 0x1f7a8c, 0xffffff, 0xffd24a, 0xf078a8],
    team: [0xff8a3c, 0x14525f],
    pitcher: "uni-road",
    crowd: 1,
    tune: [72, 71, 72, 76, 79],
    skin: {
      sky: [0x5a6fd0, 0xffb98a],
      sun: 0xffc48a,
      light: 2.6,
      props: [
        ["shopA", 0.8, 84, 120, 1, 1.4],
        ["shopB", 0.8, 84, 120, 1, 1.4],
        ["billboard", 0.7, 72, 100, 1, 1.4],
        ["treeRound", 1.5, 66, 130, 0.9, 1.5],
      ],
    },
  },
  {
    id: "major",
    name: "Skyline Stadium",
    text: "Two decks, a screen the size of a house, a city watching",
    rank: 5,
    grass: ["#4fa64a", "#66bd5c"],
    dirt: "#c08552",
    line: "#ffffff",
    wall: 0x1c3f7a,
    trim: 0xffffff,
    seat: 0x2b62c9,
    steel: 0xd5dde8,
    shirts: [0x2b62c9, 0xffffff, 0xe8452c, 0x2b62c9, 0xf4b52f],
    team: [0xffffff, 0x1c3f7a],
    pitcher: "uni-stripe",
    crowd: 1.2,
    tune: [60, 60, 67, 65, 64, 72],
    skin: {
      sky: [0x2f86dc, 0xd9ecfa],
      ground: [0xb3aca6, 0xa29c98, 0x9a9694],
      props: [
        ["towerA", 1.3, 90, 170, 0.9, 1.7],
        ["towerB", 1.3, 90, 170, 0.9, 1.7],
        ["towerC", 1, 96, 170, 0.9, 1.6],
      ],
    },
  },
  {
    id: "championship",
    name: "Championship Arena",
    text: "Under the lights, for everything",
    rank: 7,
    grass: ["#3f9a55", "#55b368"],
    dirt: "#a8683f",
    line: "#ffffff",
    wall: 0x2a1f4d,
    trim: 0xffc93c,
    seat: 0xc22a3a,
    steel: 0x4a4470,
    shirts: [0xffc93c, 0xc22a3a, 0xffffff, 0xffc93c, 0x8f6bff],
    team: [0xc22a3a, 0x2a1f4d],
    pitcher: "uni-stripe",
    crowd: 1.35,
    tune: [48, 55, 60, 64, 67, 72, 76],
    skin: {
      ...NIGHT,
      sky: [0x0d1238, 0x4a3a86],
      ground: [0x3a3a55, 0x34344e, 0x2a2a42],
      props: [
        ["neonA", 0.9, 100, 175, 0.9, 1.5],
        ["neonB", 0.9, 100, 175, 0.9, 1.5],
      ],
    },
    confetti: [0xffc93c, 0xc22a3a, 0xffffff],
  },
  {
    id: "hall",
    name: "Hall of Fame Grounds",
    text: "Marble, bronze and the names that never leave",
    inductions: 1,
    grass: ["#5aa552", "#6fb865"],
    dirt: "#d6a873",
    line: "#ffffff",
    wall: 0xe9e2d2,
    trim: 0xd9a520,
    seat: 0x7a2f3a,
    steel: 0xf3eee2,
    shirts: [0xffffff, 0xd9a520, 0x7a2f3a, 0x4a4f63, 0xe9e2d2],
    team: [0xe9e2d2, 0x7a2f3a],
    pitcher: "uni-hall",
    crowd: 0.95,
    tune: [55, 59, 62, 67, 71, 74],
    skin: {
      sky: [0x4d7fd0, 0xffdca0],
      sun: 0xffd890,
      light: 2.8,
      ground: [0x6fb457, 0x7cbc5f, 0x96c873],
      props: [
        ["cypress", 5, 64, 130, 0.9, 1.5],
        ["fountain", 0.5, 78, 110, 1, 1.5],
      ],
    },
    confetti: [0xd9a520, 0xffffff],
  },
  {
    id: "lunar",
    name: "Tranquility Park",
    text: "Home plate is a short walk from the lander",
    ft: BIOMES.find((b) => b.id === "moon")!.ft,
    grass: ["#b9bcc9", "#c9ccd8"],
    dirt: "#8d90a0",
    line: "#7df0ff",
    wall: 0xe8ecf4,
    trim: 0x35c8ff,
    seat: 0x35c8ff,
    steel: 0xd5dbe6,
    shirts: [0xffffff, 0xff8a3c, 0xd5dbe6, 0x35c8ff],
    team: [0xffffff, 0xff8a3c],
    pitcher: "uni-astro",
    crowd: 0.7,
    tune: [72, 79, 84, 79],
    skin: {
      ...NIGHT,
      sky: [0x04050f, 0x23262f],
      sun: 0xffffff,
      light: 2.9,
      stars: 1,
      ground: [0xc3c3c9, 0xb0b0b8, 0x8e8e99],
      stripes: 0,
      props: [
        ["crater", 1, 80, 130, 1, 2],
        ["moonRock", 3, 66, 130, 0.8, 2.6],
        ["moonBase", 0.6, 78, 110, 1.2, 1.7],
      ],
      ambientFx: "stars",
    },
  },
  {
    id: "cosmic",
    name: "Cosmic Arena",
    text: "Nobody knows who built it. The seats are taken",
    rank: 9,
    grass: ["#3a2a86", "#4a35a0"],
    dirt: "#7a4fd0",
    line: "#7df9ff",
    wall: 0x1a1048,
    trim: 0xff6fd8,
    seat: 0x7df9ff,
    steel: 0x3a2a78,
    shirts: [0x7dffb0, 0xff6fd8, 0x7df9ff, 0xffe08a, 0xb48bff],
    team: [0x7dffb0, 0x3a2a78],
    pitcher: "uni-nebula",
    crowd: 1.15,
    tune: [60, 66, 72, 78, 84],
    skin: {
      ...NIGHT,
      sky: [0x0b0424, 0x5a1f8f],
      sun: 0xffe0f8,
      light: 2.2,
      ambient: 1.5,
      stars: 1,
      nebula: 1,
      glow: 0.7,
      ground: [0x2b1766, 0x24125a, 0x3a1470],
      stripes: 0,
      props: [
        ["starCrystal", 2, 74, 130, 1.4, 3],
        ["shardRing", 0.7, 90, 130, 1.4, 2.4],
        ["asteroidHigh", 1.4, 80, 130, 1, 2],
      ],
      ambientFx: "stars",
    },
    confetti: [0x7df9ff, 0xff6fd8, 0xffe08a],
  },
];
export const STADIUM = Object.fromEntries(STADIUMS.map((s) => [s.id, s])) as Record<
  StadiumId,
  StadiumDef
>;

/** What still stands in the way, or null once it is open. */
export function stadiumNeeds(
  id: StadiumId,
  d: { xp: number; inductions: number; allTimeFt: number },
): string | null {
  const s = STADIUM[id];
  if (s.rank && d.xp < RANKS[s.rank - 1].xp) return `Reach ${RANKS[s.rank - 1].name}`;
  if (s.inductions && d.inductions < s.inductions) return "Enter the Hall of Fame";
  if (s.ft && d.allTimeFt < s.ft) return "Hit a ball to the Moon";
  return null;
}
/** The first field's scenery while playing here. */
export const homeSkin = (id: StadiumId): Biome | null => {
  const { skin } = STADIUM[id];
  return skin ? { ...BIOMES[0], ...skin, id: `home-${id}` } : null;
};
