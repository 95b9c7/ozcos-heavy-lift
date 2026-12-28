/**
 * What each evolved form is worth, against the same copy as it was found.
 * `npx tsx tools/evolution.ts [hits] [stage] [abilities]`. Only the form changes: same upgrades, swings and rolls.
 */
import { CARDS } from "../src/config/cards";
import { EVOLVE } from "../src/config/evolve";
import { UPGRADES } from "../src/config/upgrades";
import { Rng } from "../src/core/rng";
import { autoplay } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { formOf } from "../src/sim/gear";
import { choosePitch, classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import { craft, evolve, find, setForm, wear } from "../src/state/loot";
import { newSave } from "../src/state/save";

const hits = Number(process.argv[2] ?? 100);
const only = process.argv[3];
const stages = { middle: [25, 2e5], late: [45, 5e6], space: [70, 1e9] } as const;
const players = { regular: [0.05, 0.5], expert: [0.02, 0.9] } as const;

for (const [stage, [level, record]] of Object.entries(stages)) {
  if (only && only !== stage) continue;
  for (const [who, [skill, bounce]] of Object.entries(players))
    for (const card of CARDS.filter(
      (c) => c.unique && (!process.argv[4] || process.argv[4].includes(c.unique)),
    )) {
      const ft = [0, 0, 0];
      const coins = [0, 0, 0];
      for (let batch = 0; batch < 10; batch++) {
        const s = newSave();
        s.loot.dice = 1000 + batch;
        for (const u of UPGRADES) s.upgrades[u.id] = Math.min(u.max, level);
        s.bestFt = record;
        s.allTimeFt = 1e12;
        s.loot.tokens = 1e6;
        s.xp = 1e7;
        s.inductions = 3;
        const id = craft(s, card.id)!;
        wear(s, id);
        for (let i = 0; i < 2; i++) {
          craft(s, card.id);
          Object.assign(find(s, id)!, { level: 5, feat: 1e5 });
          if (!evolve(s, id)) throw new Error(`${card.id} would not evolve`);
        }
        for (const form of [0, 1, 2]) {
          setForm(s, id, form);
          if (formOf(find(s, id)!) !== form) throw new Error("wrong form");
          const stats = computeStats(s);
          for (let i = 0; i < hits / 10; i++) {
            const seed = batch * 100 + i;
            const rng = new Rng(5000 + seed);
            const err = rng.gauss() * skill;
            const q = classify(err, stats.precision);
            const f = new Flight(
              launchFor(q === "miss" ? "poor" : q, err, stats, rng),
              stats,
              9000 + seed,
              [],
            );
            autoplay(f, rng, bounce);
            // The record sits near the middle of what this player does, so record bonuses count.
            ft[form] += Math.log(f.x) / hits;
            coins[form] +=
              Math.log(
                payout(f, choosePitch(new Rng(seed), record), f.feet / (seed % 2 ? 1.05 : 0.95), 30)
                  .total + 1,
              ) / hits;
          }
        }
      }
      const x = (v: number[], n: number) => Math.exp(v[n] - v[0]).toFixed(2);
      console.log(
        `${stage.padEnd(7)}${who.padEnd(8)}${EVOLVE[card.unique!].names[1].padEnd(22)} ground ${x(ft, 1)} ${x(ft, 2)}  coins ${x(coins, 1)} ${x(coins, 2)}`,
      );
    }
}
