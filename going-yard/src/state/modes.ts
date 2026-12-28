import {
  DAILY_PAY,
  DAILY_TOKENS,
  FIRST_TOKENS,
  MODE,
  type ModeId,
  STAR_PAY,
} from "../config/modes";
import { CHALLENGE, challengeTokens } from "../config/challenges";
import { TIERS, type TierId } from "../config/packs";
import { payoutFor } from "../sim/economy";
import type { Run } from "../sim/modes";
import { computeStats } from "../sim/stats";
import { packUnlocked } from "./loot";
import { XP } from "../config/ranks";
import type { SaveData } from "./save";

/** Days of daily results kept. Older days can't be claimed again. */
export const DAYS_KEPT = 60;

/** Roughly what one more Classic hit would pay this player. Modes pay in units of this. */
export const typicalHit = (s: SaveData): number =>
  payoutFor(Math.max(300, s.bestFt * 0.45)) * 2.2 * computeStats(s).earn;

export interface RunResult {
  score: number;
  stars: number;
  /** Stars never reached before: in this mode, or today for a daily. */
  newStars: number;
  previousBest: number;
  record: boolean;
  coins: number;
  tokens: number;
  pack: TierId | null;
  xp: number;
}

const prizePack = (s: SaveData): TierId =>
  TIERS[Math.max(0, TIERS.filter((t) => packUnlocked(s, t)).length - 2)];

/** What a finished run pays. Classic records, swing totals and awards are never touched. */
export function settleRun(s: SaveData, run: Run): RunResult {
  const { mode, daily, challenge } = run.plan;
  const m = s.modes;
  const stars = run.stars;
  const unit = typicalHit(s);
  let coins = 0;
  let tokens = 0;
  let pack: TierId | null = null;
  let previousBest = 0;
  let newStars = 0;
  if (challenge) {
    const { rank } = CHALLENGE[challenge];
    const had = s.trials[challenge] ?? 0;
    previousBest = had;
    for (let i = had; i < stars; i++) {
      tokens += challengeTokens(rank, i);
      if (i === 2) pack = prizePack(s);
      newStars++;
    }
    if (stars > had) s.trials[challenge] = stars;
  } else if (daily) {
    const old = m.daily[daily];
    previousBest = old?.score ?? 0;
    // Dates that have been forgotten count as already played, so turning the clock back pays nothing.
    const days = Object.keys(m.daily).sort();
    const forgotten = !old && days.length >= DAYS_KEPT && daily < days[0];
    if (!forgotten) {
      if (!old) m.dailies++;
      const had = old?.stars ?? 0;
      for (let i = had; i < stars; i++) {
        coins += unit * DAILY_PAY[i];
        tokens += DAILY_TOKENS[i];
        if (i === 2) pack = prizePack(s);
        newStars++;
      }
      m.daily[daily] = { score: Math.max(previousBest, run.score), stars: Math.max(had, stars) };
      for (const d of Object.keys(m.daily).sort().slice(0, -DAYS_KEPT)) delete m.daily[d];
    }
  } else {
    // Trick Shot keeps the number of sets cleared. The others keep the best score.
    previousBest = m.best[mode];
    const score = mode === "trick" ? (stars === 3 ? run.plan.level + 1 : 0) : run.score;
    m.runs[mode]++;
    m.best[mode] = Math.max(previousBest, score);
    for (let i = m.stars[mode]; i < stars; i++) {
      tokens += FIRST_TOKENS[i];
      if (i === 2) pack = prizePack(s);
      newStars++;
    }
    m.stars[mode] = Math.max(m.stars[mode], stars);
    if (run.score > 0) coins = unit * MODE[mode].pay * STAR_PAY[stars];
  }
  coins = Math.floor(coins);
  s.coins += coins;
  s.stats.totalCoins += coins;
  // A daily that has nothing left to pay gives no XP either, so it can't be repeated for it.
  const xp = daily || challenge ? newStars * (XP.star + XP.dailyStar) : stars * XP.star;
  s.xp += xp;
  s.loot.tokens += tokens;
  s.loot.tokensEarned += tokens;
  if (pack) s.loot.packs[pack]++;
  const now = challenge ? 0 : daily ? (m.daily[daily]?.score ?? 0) : m.best[mode];
  return {
    score: run.score,
    stars,
    newStars,
    previousBest,
    record: now > previousBest && previousBest > 0,
    coins,
    tokens,
    pack,
    xp,
  };
}

export const modeLevel = (s: SaveData, mode: ModeId): number =>
  mode === "trick" ? s.modes.best.trick : 0;
