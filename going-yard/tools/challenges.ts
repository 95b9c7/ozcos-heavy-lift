/** Bots play each career challenge, to set star goals. `npx tsx tools/challenges.ts <runs> [part of 3]` */
import { CHALLENGES } from "../src/config/challenges";
import { Rng } from "../src/core/rng";
import { botRun } from "../src/sim/modebot";
import { TrickRun, challengePlan, makeRun } from "../src/sim/modes";

const SKILL = { casual: [0.075, 0.25], regular: [0.05, 0.5], expert: [0.028, 0.8] } as const;
const runs = Number(process.argv[2] ?? 40);
const part = process.argv[3];
CHALLENGES.forEach((c, i) => {
  if (part && i % 3 !== Number(part)) return;
  const out = Object.entries(SKILL).map(([who, [skill, bounce]]) => {
    const scores: number[] = [];
    let stars = 0;
    for (let k = 0; k < runs; k++) {
      const run = makeRun(challengePlan(c.id));
      botRun(run, new Rng(k + 1), skill, bounce);
      scores.push(run.score);
      stars += run.stars / runs;
    }
    scores.sort((a, b) => a - b);
    const q = (p: number) => Math.round(scores[Math.floor((runs - 1) * p)]);
    return `${who} ${q(0.2)}/${q(0.5)}/${q(0.8)} ★${stars.toFixed(1)}`;
  });
  const run = makeRun(challengePlan(c.id));
  const tricks = run instanceof TrickRun ? run.objectives.map((o) => o.text).join("; ") : "";
  console.log(`${c.rank} ${c.id} ${c.mode} ${c.twist} [${c.goals}] ${out.join(" | ")} ${tricks}`);
});
