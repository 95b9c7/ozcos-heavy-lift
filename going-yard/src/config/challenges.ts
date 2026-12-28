import type { AbilityId } from "./abilities";
import type { ModeId, TwistId } from "./modes";
import type { StadiumId } from "./stadiums";

/**
 * Career challenges: two set pieces for each rank from Minor League up. The world and pitches never
 * change, everyone plays with club gear, and each star pays once.
 */
export interface ChallengeDef {
  id: string;
  /** Career rank that opens it, counted from 1. */
  rank: number;
  name: string;
  text: string;
  mode: ModeId;
  twist: TwistId;
  powers: AbilityId[];
  seed: number;
  goals: readonly [number, number, number];
  /** Trick Shot difficulty. */
  level?: number;
  park: StadiumId;
}
const c = (
  rank: number,
  park: StadiumId,
  id: string,
  name: string,
  text: string,
  mode: ModeId,
  twist: TwistId,
  powers: AbilityId[],
  seed: number,
  goals: [number, number, number],
  level?: number,
): ChallengeDef => ({ id, rank, name, text, mode, twist, powers, seed, goals, level, park });

export const CHALLENGES: ChallengeDef[] = [
  c(
    4,
    "minor",
    "bottle",
    "Bottle Night",
    "The derby everyone came for, in heavy summer air.",
    "derby",
    "thick",
    [],
    401,
    [4000, 5300, 6800],
  ),
  c(
    4,
    "minor",
    "bus",
    "The Long Bus Ride",
    "Three hits to get as far from Bottlecap Park as you can.",
    "long",
    "none",
    ["rocket"],
    402,
    [20000, 36000, 50000],
  ),
  c(
    5,
    "major",
    "callup",
    "The Call-Up",
    "First night in the big park. Don't fall short.",
    "survival",
    "none",
    ["superBounce"],
    501,
    [3, 4, 5],
  ),
  c(
    5,
    "major",
    "screen",
    "Hit the Screen",
    "Drop it where the cameras are pointing.",
    "target",
    "none",
    [],
    502,
    [600, 900, 1100],
  ),
  c(
    6,
    "major",
    "show",
    "The All-Star Show",
    "Trick shots, for the highlight reel.",
    "trick",
    "springs",
    ["magnet"],
    601,
    [1, 2, 3],
    2,
  ),
  c(
    6,
    "major",
    "toothpick",
    "Toothpick Derby",
    "Somebody swapped your bat for a twig.",
    "derby",
    "tiny",
    [],
    602,
    [5000, 7200, 9200],
  ),
  c(
    7,
    "championship",
    "seven",
    "Game Seven",
    "Under the lights, and every hit has to beat the last.",
    "survival",
    "thick",
    ["rocket", "secondWind"],
    701,
    [3, 4, 5],
  ),
  c(
    7,
    "championship",
    "traffic",
    "Parade Route",
    "The streets are packed. Go straight through.",
    "long",
    "busy",
    ["ghost"],
    702,
    [28000, 42000, 52000],
  ),
  c(
    8,
    "hall",
    "bronze",
    "A Bronze Likeness",
    "Put eight balls at the sculptor's feet.",
    "target",
    "tiny",
    [],
    801,
    [650, 950, 1060],
  ),
  c(
    8,
    "hall",
    "greats",
    "Stories They Tell",
    "Three things nobody will believe you did.",
    "trick",
    "busy",
    ["gravity"],
    807,
    [1, 2, 3],
    4,
  ),
  c(
    9,
    "lunar",
    "floaters",
    "Moonlight Derby",
    "Hang time like you've never seen.",
    "derby",
    "moon",
    [],
    901,
    [5500, 8000, 10200],
  ),
  c(
    9,
    "lunar",
    "drift",
    "Sea of Tranquility",
    "Three hits, light as anything.",
    "long",
    "moon",
    ["secondWind", "meteor"],
    902,
    [42000, 58000, 70000],
  ),
  c(
    10,
    "cosmic",
    "party",
    "The Unending Encore",
    "More Power Bounces than anyone should have.",
    "survival",
    "extra",
    ["superBounce", "gravity"],
    1001,
    [4, 5, 6],
  ),
  c(
    10,
    "cosmic",
    "impossible",
    "Nobody's Done It",
    "The hardest set in the game. Four swings.",
    "trick",
    "extra",
    ["rocket", "magnet"],
    1014,
    [1, 2, 3],
    8,
  ),
];
export const CHALLENGE = Object.fromEntries(CHALLENGES.map((x) => [x.id, x])) as Record<
  string,
  ChallengeDef
>;
/** Tokens for each star, the first time. Later ranks pay more. */
export const challengeTokens = (rank: number, star: number): number =>
  (20 + (rank - 4) * 6) * (star + 1);
