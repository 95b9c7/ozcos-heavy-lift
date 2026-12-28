/**
 * How the ball fares in other worlds, against the same hits on Earth.
 * `npx tsx tools/places.ts place <hits>` drops the ball into each place on its own.
 * `npx tsx tools/places.ts world <hits> <career length>` plays whole hits from the plate.
 */
import { BIOMES, setRoute } from "../src/config/biomes";
import { PLACES, ROUTES, RULES, SLOT } from "../src/config/places";
import { Rng } from "../src/core/rng";
import { autoplay, simulateCareer } from "../src/sim/career";
import { BIOME_START } from "../src/sim/distance";
import { payout } from "../src/sim/economy";
import { Flight } from "../src/sim/flight";
import { groundY } from "../src/sim/terrain";
import { classify, launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";

const [what = "world", n = "40", length = "35"] = process.argv.slice(2);
const hits = Number(n);
const { save } = simulateCareer({
  attempts: what === "place" ? 12 : Number(length),
  seed: 5,
  skill: 0.05,
  bounceSkill: 0.5,
});
const stats = computeStats(save);
const run = (start: number) => {
  const xs: number[] = [];
  let [coins, time, fired] = [0, 0, 0];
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
    if (start) {
      f.x = start;
      f.y = groundY(start, 0) + 30;
      f.vx *= 0.6;
      f.vy *= 0.5;
    }
    const step = f.step.bind(f);
    f.step = (dt) => {
      step(dt);
      for (const e of f.events) if (e.t === "rule") fired += 1 / hits;
    };
    autoplay(f, rng, 0.55, 1 / 90);
    xs.push(Math.log(Math.max(1, f.x - start)));
    coins += Math.log(payout(f, { bonus: 0.07, name: "Mix" }, save.bestFt, 15).total + 1) / hits;
    time += f.time / hits;
  }
  const mean = xs.reduce((a, b) => a + b, 0) / hits;
  return { x: Math.exp(mean), coins: Math.exp(coins), time, fired };
};
const show = (name: string, r: ReturnType<typeof run>, b: ReturnType<typeof run>) =>
  console.log(
    `${name.padEnd(24)} ground x${(r.x / b.x).toFixed(2)}  coins x${(r.coins / b.coins).toFixed(2)}  ${r.time.toFixed(0)} s (${b.time.toFixed(0)})  rule ${r.fired.toFixed(1)} a hit`,
  );
if (what === "place")
  for (const p of PLACES) {
    const i = BIOMES.findIndex((b) => b.id === SLOT[p.id]);
    const from = BIOME_START[i] + 20;
    setRoute();
    const plain = run(from);
    setRoute(BIOMES.map((b, k) => (k === i ? p : b)));
    show(`${p.name} (${RULES[p.rule!].name})`.slice(0, 40).padEnd(40), run(from), plain);
  }
else {
  setRoute();
  const plain = run(0);
  console.log(`Record ${Math.round(save.bestFt)} ft`);
  for (const [id, route] of Object.entries(ROUTES)) {
    setRoute(route);
    show(id, run(0), plain);
  }
}
