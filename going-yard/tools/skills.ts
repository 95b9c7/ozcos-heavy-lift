/**
 * What each skill, tree and typical point budget does to a hit, against the same hits without.
 * `npx tsx tools/skills.ts <hits> <career length>`
 */
import { type SkillId, SKILLS, TREES, legal, skillPoints } from "../src/config/skills";
import { Rng } from "../src/core/rng";
import { autoplay, simulateCareer } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";

const hits = Number(process.argv[2] ?? 60);
const { save } = simulateCareer({
  attempts: Number(process.argv[3] ?? 30),
  seed: 5,
  skill: 0.05,
  bounceSkill: 0.5,
});
const play = (skills: SkillId[]) => {
  const stats = computeStats({ ...save, skills, streak: 3 });
  let [x, coins, time] = [0, 0, 0];
  for (let i = 0; i < hits; i++) {
    const rng = new Rng(i + 1);
    const err = rng.gauss() * 0.045;
    const q = classify(err, stats.precision);
    const f = new Flight(
      launchFor(q === "miss" ? "poor" : q, err, stats, rng),
      stats,
      7000 + i,
      save.loadout,
    );
    autoplay(f, rng, 0.55, 1 / 90);
    x += Math.log(f.x) / hits;
    coins += Math.log(payout(f, { bonus: 0.07, name: "Mix" }, save.bestFt, 15).total + 1) / hits;
    time += f.time / hits;
  }
  return { x: Math.exp(x), coins: Math.exp(coins), time };
};
const base = play([]);
const row = (name: string, ids: SkillId[]) => {
  const r = play(ids);
  return `${name.padEnd(20)} ground x${(r.x / base.x).toFixed(2)}  coins x${(r.coins / base.coins).toFixed(2)}  ${r.time.toFixed(0)} s`;
};
console.log(
  `Record ${Math.round(save.bestFt)} ft, plain ${base.x.toFixed(0)} units, ${base.time.toFixed(0)} s`,
);
if (process.argv[4] !== "trees") for (const s of SKILLS) console.log(row(s.name, [s.id]));
for (const t of TREES)
  console.log(
    row(
      `[${t.name}]`,
      SKILLS.filter((s) => s.tree === t.id).map((s) => s.id),
    ),
  );
// What a player could really have by then, spent on the two strongest trees and the two others.
const points = skillPoints(save.xp);
const mix = (a: string, b: string, n = points) =>
  legal(
    SKILLS.filter((s) => s.tree === a || s.tree === b).map((s) => s.id),
    n,
  );
console.log(`Points by now: ${points}`);
console.log(row("[now: pow+mom]", mix("power", "momentum")));
console.log(
  row("[now: mom+pow]", legal([...mix("momentum", "momentum"), ...mix("power", "power")], points)),
);
console.log(row("[now: prec+fort]", mix("precision", "fortune")));
console.log(row("[27: pow+mom]", mix("power", "momentum", 27)));
console.log(row("[27: prec+fort]", mix("precision", "fortune", 27)));
