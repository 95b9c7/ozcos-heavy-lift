/**
 * Bots play every mode, to set star goals and daily factors.
 * Usage: npx tsx tools/modes.ts <mode|pay> [runs] [trick shot level]
 */
import { DAILY_TWISTS, MODE, type ModeId, type TwistId } from "../src/config/modes";
import { Rng } from "../src/core/rng";
import { simulateCareer } from "../src/sim/career";
import { freePlan, makeRun } from "../src/sim/modes";
import { botRun } from "../src/sim/modebot";
import { typicalHit } from "../src/state/modes";

const SKILL = {
  casual: [0.075, 0.25],
  regular: [0.05, 0.5],
  expert: [0.028, 0.8],
} as const;
const what = process.argv[2] ?? "derby";
const runs = Number(process.argv[3] ?? 60);
const q = (a: number[], p: number) => a[Math.floor((a.length - 1) * p)];

if (what === "pay") {
  for (const [who, [skill, bounceSkill]] of Object.entries(SKILL)) {
    const { save, log } = simulateCareer({
      attempts: 24,
      skill,
      bounceSkill,
      seed: 5,
      style: "free",
    });
    const late = log.slice(-10);
    const pay = late.map((l) => l.earned).sort((a, b) => a - b);
    console.log(
      who,
      `best ${Math.round(save.bestFt)} ft, median hit pays ${pay[5]}, typicalHit ${Math.round(typicalHit(save))}, ${late.reduce((s, l) => s + l.seconds, 0) / 10} s a hit`,
    );
  }
} else {
  const mode = what as ModeId;
  let base = 0;
  for (const twist of Object.keys(DAILY_TWISTS[mode]) as TwistId[])
    for (const [who, [skill, bounce]] of Object.entries(SKILL)) {
      if (twist !== "none" && who !== "regular") continue;
      const scores: number[] = [];
      let time = 0;
      let stars = 0;
      for (let i = 0; i < runs; i++) {
        const run = makeRun({ ...freePlan(mode, 1000 + i, Number(process.argv[4] ?? 0)), twist });
        time += botRun(run, new Rng(i + 1), skill, bounce);
        scores.push(run.score);
        stars += run.stars;
      }
      scores.sort((a, b) => a - b);
      const mean = scores.reduce((a, b) => a + b, 0) / runs;
      if (twist === "none" && who === "regular") base = mean;
      console.log(
        `${mode} ${twist} ${who}: p20 ${q(scores, 0.2)} median ${q(scores, 0.5)} p80 ${q(scores, 0.8)} | ×${(mean / (base || mean)).toFixed(2)} | stars ${(stars / runs).toFixed(2)} | ${(time / runs).toFixed(0)} s | goals ${MODE[mode].goals}`,
      );
    }
}
