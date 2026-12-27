/** Balance report: `npm run sim -- [attempts] [careers] [casual|regular|sharp]` */
import { BIOMES } from "../src/config/biomes";
import { abbreviate, feet } from "../src/core/format";
import { simulateCareer } from "../src/sim/career";

const attempts = Number(process.argv[2] ?? 150);
const careers = Number(process.argv[3] ?? 6);
const players = [
  { name: "casual", skill: 0.075, bounceSkill: 0.25 },
  { name: "regular", skill: 0.05, bounceSkill: 0.5 },
  { name: "sharp", skill: 0.028, bounceSkill: 0.8 },
];
const only = process.argv[4];
for (const p of players.filter((v) => !only || v.name === only)) {
  const runs = Array.from({ length: careers }, (_, i) =>
    simulateCareer({ attempts, seed: 100 + i, ...p }),
  );
  const median = (f: (r: (typeof runs)[0]) => number) =>
    runs.map(f).sort((a, b) => a - b)[careers >> 1];
  console.log(`\n== ${p.name} (tap error ${p.skill * 1000}ms, bounce ${p.bounceSkill * 100}%)`);
  console.log("  try      hit     best   earned  bought  secs  power");
  for (const n of [1, 2, 3, 5, 8, 12, 18, 25, 35, 50, 70, 90, 120, 150, 200, 250].filter(
    (v) => v <= attempts,
  )) {
    const at = (k: "ft" | "best" | "earned" | "bought" | "seconds" | "power") =>
      median((r) => r.log[n - 1][k]);
    console.log(
      `${String(n).padStart(5)} ${feet(at("ft")).padStart(8)} ${feet(at("best")).padStart(8)} ${abbreviate(at("earned")).padStart(8)} ${String(at("bought")).padStart(6)} ${at("seconds").toFixed(0).padStart(6)}  x${at("power").toFixed(2)}`,
    );
  }
  const reach = BIOMES.slice(1).map((b) => {
    const at = median((r) => r.log.findIndex((l) => l.best >= b.ft) + 1 || 9999);
    return `${b.name} ${at > attempts ? "-" : "#" + at}`;
  });
  console.log("  reached: " + reach.join(", "));
  const mins = median((r) => r.log.reduce((s, l) => s + l.seconds + 6, 0)) / 60;
  console.log(`  play time about ${mins.toFixed(0)} min`);
}
