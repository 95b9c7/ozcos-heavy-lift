/**
 * Progression report, one line per strategy.
 * `npx tsx tools/progression.ts career <casual|regular|expert> [careers] [max attempts]`
 * `npx tsx tools/progression.ts prestige <player> <style> [cycles]`
 */
import { PRESTIGE, hallBar } from "../src/config/balance";
import { feet } from "../src/core/format";
import { type Style, simulateCareer } from "../src/sim/career";
import { computeStats } from "../src/sim/stats";
import { Progress } from "../src/state/progress";
import { SaveManager, newSave } from "../src/state/save";

const PLAYERS = {
  casual: { skill: 0.075, bounceSkill: 0.25 },
  regular: { skill: 0.05, bounceSkill: 0.5 },
  expert: { skill: 0.028, bounceSkill: 0.8 },
};
const [mode, who, a, b] = process.argv.slice(2);
const player = PLAYERS[who as keyof typeof PLAYERS];
const middle = (v: number[]) => v.sort((x, y) => x - y)[v.length >> 1];

if (mode === "career") {
  const careers = Number(a ?? 5);
  const attempts = Number(b ?? 250);
  for (const style of ["upgrades", "shop", "free", "packs"] as Style[]) {
    const runs = Array.from({ length: careers }, (_, i) =>
      simulateCareer({ attempts, seed: 100 + i, style, ...player, until: PRESTIGE.unlockFt }),
    );
    const at = (ft: number) => {
      const n = middle(runs.map((r) => r.log.findIndex((l) => l.best >= ft) + 1 || 9999));
      return (n > attempts ? "-" : "#" + n).padStart(5);
    };
    const minutes = middle(runs.map((r) => r.log.reduce((s, l) => s + l.seconds + 6, 0) / 60));
    console.log(
      `${who.padEnd(8)}${style.padEnd(9)} 1K ${at(1e3)}  1mi ${at(5280)}  50K ${at(5e4)}  300K ${at(3e5)}  1M ${at(1e6)}  about ${minutes.toFixed(0)} min, ended at ${feet(middle(runs.map((r) => r.save.bestFt)))}`,
    );
  }
} else {
  // Retire at the first chance every time, which is the fastest way to stack rings.
  const store = new Map<string, string>();
  const saves = new SaveManager({
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
    removeItem: (k) => void store.delete(k),
  });
  const p = new Progress(saves);
  p.data = newSave();
  p.data.loot.dice = 11;
  const out: string[] = [];
  for (let n = 1; n <= Number(b ?? 25); n++) {
    const { log } = simulateCareer({
      attempts: 300,
      seed: 500 + n,
      style: a as Style,
      ...player,
      save: p.data,
      until: hallBar(p.data.inductions),
    });
    const s = computeStats(p.data);
    const best = p.data.bestFt;
    if (!p.induct()) {
      out.push(`${n}: stuck at ${feet(best)}`);
      break;
    }
    if ([1, 2, 3, 5, 8, 10, 15, 20, 25].includes(n))
      out.push(
        `${n}: ${log.length} hits, best ${feet(best)}, ${p.data.rings} rings, power x${s.power.toFixed(1)}, earn x${s.earn.toFixed(1)}`,
      );
  }
  console.log(`${who} ${a}\n  ` + out.join("\n  "));
}
