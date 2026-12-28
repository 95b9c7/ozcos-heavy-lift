/** What each world event does to a hit: `npx tsx tools/events.ts 100 25 90`, hits then
 * career lengths. Same seeds with and without. */
import { EVENTS } from "../src/config/events";
import { Rng } from "../src/core/rng";
import { autoplay, simulateCareer } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";

const hits = Number(process.argv[2] ?? 100);
for (const attempts of process.argv.slice(3).map(Number)) {
  const { save } = simulateCareer({ attempts, seed: 5, skill: 0.05, bounceSkill: 0.5 });
  const stats = computeStats(save);
  const play = (event: (typeof EVENTS)[number]["id"] | null) => {
    let x = 0;
    let coins = 0;
    let time = 0;
    let longest = 0;
    let best = 0;
    for (let i = 0; i < hits; i++) {
      const rng = new Rng(i + 1);
      const err = rng.gauss() * 0.04;
      const q = classify(err, stats.precision);
      if (q === "miss") continue;
      const f = new Flight(launchFor(q, err, stats, rng), stats, 7000 + i, save.loadout, { event });
      autoplay(f, rng, 0.5);
      x += f.x / hits;
      best = Math.max(best, f.x);
      coins += payout(f, { bonus: 0, name: "Fastball" }, 1e12, 15).total / hits;
      time += f.time / hits;
      longest = Math.max(longest, f.time);
    }
    return { x, coins, time, longest, best };
  };
  const base = play(null);
  console.log(
    `\nAfter ${attempts} hits, record ${Math.round(save.bestFt)} ft. Plain: ${base.x.toFixed(0)} units, ${base.time.toFixed(0)} s`,
  );
  for (const e of EVENTS) {
    const r = play(e.id);
    console.log(
      `${e.name.padEnd(16)} ground x${(r.x / base.x).toFixed(2)}  best x${(r.best / base.best).toFixed(2)}  coins x${(r.coins / base.coins).toFixed(2)}  ${r.time.toFixed(0)} s, longest ${r.longest.toFixed(0)}${save.allTimeFt < e.unlockFt ? "  (not open yet)" : ""}`,
    );
  }
}
