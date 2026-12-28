/** Hits needed for each career rank. `npx tsx tools/ranks.ts <casual|regular|expert> [hits]` */
import { RANKS } from "../src/config/ranks";
import { hallBar } from "../src/config/balance";
import { simulateCareer } from "../src/sim/career";
import { Progress } from "../src/state/progress";
import { SaveManager } from "../src/state/save";

const PLAYERS = {
  casual: { skill: 0.075, bounceSkill: 0.25 },
  regular: { skill: 0.05, bounceSkill: 0.5 },
  expert: { skill: 0.028, bounceSkill: 0.8 },
};
const who = (process.argv[2] ?? "regular") as keyof typeof PLAYERS;
const most = Number(process.argv[3] ?? 150);
const p = new Progress(new SaveManager(null));
let hits = 0;
let seconds = 0;
const at: string[] = [];
// Retires at every chance, one hit at a time, so awards and inductions add their XP as in the game.
while (hits < most) {
  const { log } = simulateCareer({
    attempts: 1,
    seed: 900 + hits,
    style: "free",
    ...PLAYERS[who],
    save: p.data,
  });
  hits++;
  seconds += log[0].seconds + 8;
  p.change(() => true);
  if (p.data.bestFt >= hallBar(p.data.inductions)) p.induct();
  while (at.length + 1 < p.rank)
    at.push(`${RANKS[at.length + 1].name} #${hits} (${(seconds / 3600).toFixed(1)} h)`);
}
console.log(
  `${who}: ${at.join(", ")}\n  ${(p.data.xp / hits).toFixed(0)} XP a hit, ${p.data.xp} in all, ${p.data.inductions} inductions, ${(seconds / 3600).toFixed(1)} h`,
);
