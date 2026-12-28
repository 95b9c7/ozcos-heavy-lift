import { BIOMES, type Biome } from "../config/biomes";
import { depthOf } from "../config/hall";
import { DIAMOND, PLACES, ROUTES, RULES, type RuleId, type WorldId } from "../config/places";
import { Rng, hash2 } from "../core/rng";

/** How the Infinite Yard makes a route. */
export const YARD = {
  /** Chance that a place borrows a second rule, and what each milestone adds to it. */
  twist: 0.2,
  twistDepth: 0.1,
  /** Chance that the Perfect Diamond is somewhere the ball could reach. */
  rare: 0.1,
};

/**
 * One way out through the Infinite Yard. Any place can turn up in any stretch, but each stretch
 * keeps its own gravity and air, so a hit is still worth what it was.
 */
export function yardRoute(seed: number, yard: number, reach: number): Biome[] {
  const rng = new Rng(hash2(seed, 0x1f1e1d));
  const pool = [...BIOMES.slice(1), ...PLACES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const rare = rng.chance(YARD.rare) ? rng.int(1, Math.min(BIOMES.length - 1, reach + 1)) : 0;
  const odds = YARD.twist + YARD.twistDepth * depthOf(yard);
  const ids = Object.keys(RULES) as RuleId[];
  return BIOMES.map((slot, i) => {
    if (i === 0) return slot;
    const p = i === rare ? DIAMOND : pool[i];
    const { ft, len, gravity, drag } = slot;
    const twist = rng.chance(odds) ? rng.pick(ids.filter((r) => r !== p.rule)) : undefined;
    return { ...p, ft, len, gravity, drag, twist };
  });
}

/** Where the next Classic hit goes. The save decides, so a reload changes nothing. */
export function routeFor(s: {
  world: WorldId;
  worldSeed: number;
  yard: number;
  biomes: number;
  stats: { attempts: number };
}): Biome[] {
  return s.world === "infinite"
    ? yardRoute(hash2(s.worldSeed, s.stats.attempts), s.yard, s.biomes)
    : ROUTES[s.world];
}
