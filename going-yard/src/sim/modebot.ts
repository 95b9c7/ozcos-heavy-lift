import { PHYSICS } from "../config/balance";
import type { Rng } from "../core/rng";
import type { Flight } from "./flight";
import { classify } from "./hitting";
import { type Run, TargetRun } from "./modes";

/** Seconds between hits that aren't flight: windup, pitch and the call. */
const BETWEEN = 3.4;

function fly(run: Run, f: Flight, rng: Rng, skill: number, bounceSkill: number): void {
  let decided = -1;
  let aim: number | null = null;
  // A person judges a drop about as well as they time a swing.
  const slip = rng.gauss() * skill;
  while (!f.done && f.time < 200) {
    f.step(PHYSICS.fixedDt);
    f.events.length = 0;
    run.tick(f);
    if (f.done) break;
    if (run instanceof TargetRun) {
      if (f.dived || f.time < 0.4) continue;
      if (aim === null) {
        // A person can see how far it will go. The bot flies a copy to find out.
        const copy = run.flight(f.launch);
        while (!copy.done && !copy.bounces && !copy.rolling) copy.step(PHYSICS.fixedDt);
        aim = run.targets.filter((t) => t.x < copy.x - 4).length - 1;
      }
      if (aim < 0) continue;
      const at = TargetRun.at(run.targets[aim], f.time);
      if (f.diveX() + f.vx * slip >= at) run.tap(f);
      continue;
    }
    if (!f.rolling && f.bounces !== decided && f.vy < 0 && f.timeToGround() < 0.1) {
      decided = f.bounces;
      if (rng.chance(bounceSkill)) run.tap(f);
    }
    if (f.time > 1.2)
      for (const [id] of f.uses) {
        if (id === "rocket" ? f.rolling || f.vx < 25 : id !== "superBounce" || f.bounces > 0)
          f.use(id);
      }
  }
}

/** Plays a whole run. Returns roughly how many seconds it would take a person. */
export function botRun(run: Run, rng: Rng, skill: number, bounceSkill: number): number {
  let time = 0;
  while (!run.over && run.used < 200) {
    const p = run.pitch();
    const err = rng.gauss() * skill * (p.kind === "fastball" ? 1 : 1.2);
    const q = classify(err, run.stats.precision);
    time += BETWEEN;
    if (q === "miss") {
      run.settle(null);
      continue;
    }
    const f = run.flight(run.launch(q, err));
    fly(run, f, rng, skill, bounceSkill);
    time += f.time;
    run.settle(f);
  }
  return time;
}
