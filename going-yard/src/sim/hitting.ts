import { EVOLVE } from "../config/evolve";
import { PHYSICS, TIMING } from "../config/balance";
import { clamp, lerp } from "../core/math";
import type { Rng } from "../core/rng";
import { SK } from "../config/skills";
import type { PlayerStats } from "./stats";

export type Quality =
  "miss" | "poor" | "early" | "late" | "good" | "great" | "perfect" | "legendary";

export const QUALITY: Record<
  Quality,
  {
    label: string;
    power: number;
    angle: number;
    spread: number;
    spin: number;
    crit: number;
    pay: number;
    color: string;
  }
> = {
  miss: {
    label: "Miss",
    power: 0,
    angle: 0,
    spread: 0,
    spin: 0,
    crit: 0,
    pay: 0,
    color: "#8b95a5",
  },
  poor: {
    label: "Poor",
    power: 0.52,
    angle: 58,
    spread: 12,
    spin: 0.1,
    crit: 0,
    pay: 0.9,
    color: "#8b95a5",
  },
  early: {
    label: "Early",
    power: 0.7,
    angle: 46,
    spread: 7,
    spin: 0.3,
    crit: 0,
    pay: 1,
    color: "#f08a3c",
  },
  late: {
    label: "Late",
    power: 0.7,
    angle: 15,
    spread: 5,
    spin: 0.3,
    crit: 0,
    pay: 1,
    color: "#3c9ef0",
  },
  good: {
    label: "Good",
    power: 0.86,
    angle: 28,
    spread: 6,
    spin: 0.6,
    crit: 0.5,
    pay: 1.05,
    color: "#4fb75a",
  },
  great: {
    label: "Great!",
    power: 1,
    angle: 31,
    spread: 4,
    spin: 0.9,
    crit: 1,
    pay: 1.15,
    color: "#22b5a0",
  },
  perfect: {
    label: "Perfect!",
    power: 1.16,
    angle: 33,
    spread: 1.5,
    spin: 1.2,
    crit: 1.6,
    pay: 1.35,
    color: "#f2a916",
  },
  legendary: {
    label: "Legendary!!",
    power: 1.34,
    angle: 34,
    spread: 0.5,
    spin: 1.5,
    crit: 3,
    pay: 1.75,
    color: "#ff3f7f",
  },
};
const IDEAL_ANGLE = 33;

/** `error` is tap time minus ideal time in seconds. Negative is early. */
export function classify(error: number, precision: number): Quality {
  const e = Math.abs(error);
  // Precision widens the rewarding windows fully and the outer ones only a little.
  if (e <= TIMING.legendary * lerp(1, precision, 0.7)) return "legendary";
  if (e <= TIMING.perfect * precision) return "perfect";
  if (e <= TIMING.great * lerp(1, precision, 0.8)) return "great";
  if (e <= TIMING.good * lerp(1, precision, 0.5)) return "good";
  const outer = lerp(1, precision, 0.2);
  if (e <= TIMING.offset * outer) return error < 0 ? "early" : "late";
  if (e <= TIMING.poor * outer) return "poor";
  return "miss";
}

export interface Launch {
  quality: Quality;
  crit: boolean;
  speed: number;
  /** Radians above the horizon. */
  angle: number;
  /** Sideways speed. */
  side: number;
  spin: number;
}

export function launchFor(quality: Quality, error: number, s: PlayerStats, rng: Rng): Launch {
  const q = QUALITY[quality];
  const eagle = s.uniques.has("hawkeye") && (quality === "perfect" || quality === "legendary");
  const crit = rng.chance(
    Math.min(0.95, s.crit * q.crit * (eagle ? EVOLVE.hawkeye.power[s.forms.hawkeye ?? 0] : 1)),
  );
  const steady = s.skills.has("steady") && (quality === "early" || quality === "late");
  const power = quality === "good" && s.skills.has("solid") ? Math.max(q.power, SK.solid) : q.power;
  const raw = (steady ? SK.steady : q.angle) + clamp(rng.gauss(), -2, 2) * q.spread;
  const angle = lerp(raw, IDEAL_ANGLE, s.control);
  return {
    quality,
    crit,
    speed: PHYSICS.baseLaunchSpeed * power * s.power * (crit ? 1 + s.critPower : 1),
    angle: (clamp(angle, 8, 72) * Math.PI) / 180,
    side: clamp(error * 22, -4, 4) * (1 - s.control * 0.6),
    spin: q.spin,
  };
}

export type PitchKind = "fastball" | "changeup" | "curveball" | "heater";
export interface Pitch {
  kind: PitchKind;
  name: string;
  /** Seconds from release to the ideal contact point. */
  flight: number;
  bend: number;
  bonus: number;
}
const PITCHES: Record<PitchKind, Omit<Pitch, "kind">> = {
  fastball: { name: "Fastball", flight: 0.95, bend: 0, bonus: 0 },
  changeup: { name: "Changeup", flight: 1.3, bend: 0, bonus: 0.05 },
  curveball: { name: "Curveball", flight: 1.12, bend: 1, bonus: 0.1 },
  heater: { name: "Heater", flight: 0.72, bend: 0, bonus: 0.15 },
};
/** Pitch variety grows with the player's record, and harder pitches pay a little more. */
export function choosePitch(rng: Rng, bestFt: number): Pitch {
  const kind = rng.weighted<PitchKind>({
    fastball: 5,
    changeup: bestFt > 750 ? 2 : 0,
    curveball: bestFt > 3000 ? 2 : 0,
    heater: bestFt > 15_000 ? 1.6 : 0,
  })!;
  const p = PITCHES[kind];
  return { kind, ...p, flight: p.flight * rng.range(0.97, 1.03) };
}
