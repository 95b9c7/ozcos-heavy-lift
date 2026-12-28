/** Set comparison: `npx tsx tools/compare-builds.ts [hits per cell] [stage]`. Same upgrades, a full set of each. */
import { CARDS, SETS } from "../src/config/cards";
import { UPGRADES } from "../src/config/upgrades";
import { feet } from "../src/core/format";
import { Rng } from "../src/core/rng";
import { autoplay } from "../src/sim/career";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { choosePitch, classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import { craft, wear } from "../src/state/loot";
import { newSave } from "../src/state/save";

const hits = Number(process.argv[2] ?? 60);
const only = process.argv[3];
const players = { casual: [0.075, 0.3], regular: [0.05, 0.5], expert: [0.02, 0.9] } as const;
const stages = { early: [8, 5e3], middle: [25, 2e5], late: [45, 5e6], space: [70, 1e9] } as const;

for (const [stage, [level, record]] of Object.entries(stages)) {
  if (only && only !== stage) continue;
  for (const [who, [skill, bounce]] of Object.entries(players)) {
    const rows = [null, ...SETS].map((set) => {
      let ft = 0;
      let coins = 0;
      for (let i = 0; i < hits; i++) {
        // A new roll of the set every ten hits, so one lucky copy cannot decide it.
        const s = newSave();
        s.loot.dice = 1000 + Math.floor(i / 10);
        for (const u of UPGRADES) s.upgrades[u.id] = Math.min(u.max, level);
        s.bestFt = record;
        s.allTimeFt = 1e12;
        s.loot.tokens = 1e6;
        for (const c of CARDS.filter((c) => set && c.set === set.id)) wear(s, craft(s, c.id)!);
        const rng = new Rng(5000 + i);
        const stats = computeStats(s);
        const pitch = choosePitch(rng, record);
        const err = rng.gauss() * skill;
        const q = classify(err, stats.precision);
        if (q === "miss") continue;
        const f = new Flight(launchFor(q, err, stats, rng), stats, 9000 + i, []);
        autoplay(f, rng, bounce);
        // Averages of logs, so one freak hit does not swamp the rest.
        ft += Math.log(f.feet + 1);
        coins += Math.log(payout(f, pitch, record, 30).total + 1);
      }
      return {
        name: set?.name ?? "No set",
        ft: Math.exp(ft / hits),
        coins: Math.exp(coins / hits),
      };
    });
    const base = rows[0];
    console.log(
      `${stage.padEnd(7)}${who.padEnd(8)} bare ${feet(base.ft).padStart(9)} ft | ` +
        rows
          .slice(1)
          .map(
            (r) =>
              `${r.name.split(" ")[0]} ${(r.ft / base.ft).toFixed(2)}/${(r.coins / base.coins).toFixed(2)}`,
          )
          .join("  "),
    );
  }
}
console.log("Each pair is distance and coins, as a multiple of wearing no set.");
