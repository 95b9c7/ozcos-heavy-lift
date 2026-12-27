import type { SaveData } from "../state/save";
import { BIOMES } from "./biomes";
import { CARD } from "./cards";
import { ITEM, STARTERS } from "./equipment";

export interface AchievementDef {
  id: string;
  name: string;
  goal: string;
  coins: number;
  /** Also awards this item. */
  item?: string;
  /** Progress and target. */
  at: (s: SaveData) => [number, number];
}
const reach = (id: string) => BIOMES.find((b) => b.id === id)!.ft;
const levels = (s: SaveData) => Object.values(s.upgrades).reduce((a, b) => a + b, 0);
const a = (
  id: string,
  name: string,
  goal: string,
  coins: number,
  at: AchievementDef["at"],
  item?: string,
): AchievementDef => ({ id, name, goal, coins, at, item });

const BLANKS = [STARTERS.helmet, STARTERS.trail, STARTERS.impact, STARTERS.flair];

export const ACHIEVEMENTS: AchievementDef[] = [
  a("perfect", "Sweet Spot", "Land a perfect hit", 150, (s) => [
    s.stats.perfects + s.stats.legendaries,
    1,
  ]),
  a(
    "homer",
    "Over the Wall",
    "Hit a home run on the fly",
    300,
    (s) => [s.stats.homeRuns, 1],
    "acc-shades",
  ),
  a("ft1000", "Four Figures", "Hit one 1,000 feet", 400, (s) => [s.allTimeFt, 1000]),
  a("legend", "Stuff of Legend", "Land a legendary hit", 800, (s) => [s.stats.legendaries, 1]),
  a("mile", "The Whole Mile", "Hit one 5,280 feet", 1500, (s) => [s.allTimeFt, 5280]),
  a("downtown", "Downtown Regular", "Reach downtown with 10 swings behind you", 1500, (s) => [
    s.allTimeFt >= reach("downtown") ? s.stats.attempts : 0,
    10,
  ]),
  a("mountains", "Peak Performance", "Reach the mountains", 8000, (s) => [
    s.allTimeFt,
    reach("mountains"),
  ]),
  a("ocean", "Sea Legs", "Reach the ocean", 15_000, (s) => [s.allTimeFt, reach("ocean")]),
  a("space", "Exit Velocity", "Reach outer space", 60_000, (s) => [s.allTimeFt, reach("space")]),
  a("moon", "Moonshot", "Reach the Moon", 120_000, (s) => [s.allTimeFt, reach("moon")]),
  a("stars", "Gone, Gone, Gone", "Reach interstellar space", 500_000, (s) => [
    s.allTimeFt,
    reach("interstellar"),
  ]),
  a("up25", "Batting Practice", "Buy 25 upgrade levels", 600, (s) => [levels(s), 25]),
  a("up100", "Student of the Game", "Own 100 upgrade levels", 6000, (s) => [levels(s), 100]),
  a("up250", "Franchise Player", "Own 250 upgrade levels", 80_000, (s) => [levels(s), 250]),
  a("legendgear", "Top Shelf", "Own a legendary item", 50_000, (s) => [
    [...s.owned.map((i) => ITEM[i]), ...s.loot.items.map((i) => CARD[i.card])].filter(
      (i) => i && ["legendary", "mythic"].includes(i.rarity),
    ).length,
    1,
  ]),
  a("collector", "Clubhouse Locker", "Own 15 items", 10_000, (s) => [
    // The looks everyone starts with don't count.
    s.owned.filter((i) => !BLANKS.includes(i)).length + s.loot.items.length,
    15,
  ]),
  a("packs10", "Box Break", "Open 10 Dugout Packs", 3000, (s) => [
    Object.values(s.loot.opened).reduce((x, y) => x + y, 0),
    10,
  ]),
  a("cards25", "Binder Kid", "Find 25 different cards", 25_000, (s) => [
    Object.keys(s.loot.seen).length,
    25,
  ]),
  a("craft5", "Clubhouse Tinkerer", "Craft 5 cards", 20_000, (s) => [s.loot.crafted, 5]),
  a("combo10", "On a Roll", "Reach a 10 combo", 500, (s) => [s.stats.bestCombo, 10]),
  a("combo25", "Pinball Wizard", "Reach a 25 combo", 12_000, (s) => [s.stats.bestCombo, 25]),
  a("bounce50", "Good Hands", "Land 50 Power Bounces", 2500, (s) => [s.stats.powerBounces, 50]),
  a("smash100", "Insurance Claim", "Smash 100 things", 5000, (s) => [s.stats.smashes, 100]),
  a("swings25", "Cage Rat", "Take 25 swings", 1000, (s) => [s.stats.attempts, 25]),
  a("swings100", "Iron Arms", "Take 100 swings", 20_000, (s) => [s.stats.attempts, 100]),
  a("hall", "Enshrined", "Be inducted into the Hall of Fame", 5000, (s) => [s.inductions, 1]),
];
