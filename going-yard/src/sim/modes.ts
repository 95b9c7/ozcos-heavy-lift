import type { AbilityId } from "../config/abilities";
import { POWER_BOUNCE } from "../config/balance";
import { BIOMES } from "../config/biomes";
import {
  DAILY_POWERS,
  DAILY_TWISTS,
  DAILY_VERSION,
  DERBY,
  KITS,
  MODE,
  MODE_IDS,
  type ModeId,
  SURVIVAL,
  TARGET,
  TWISTS,
  type TwistId,
} from "../config/modes";
import { CHALLENGE } from "../config/challenges";
import type { StadiumId } from "../config/stadiums";
import { STARTERS } from "../config/equipment";
import type { ObjectId } from "../config/objects";
import { UPGRADES, type UpgradeId } from "../config/upgrades";
import { clamp } from "../core/math";
import { feet } from "../core/format";
import { Rng, hash2 } from "../core/rng";
import { newLoot } from "../state/save";
import { feetAt, xAtFeet } from "./distance";
import { Flight, type FlightRules } from "./flight";
import { type Launch, type Pitch, type Quality, choosePitch, launchFor } from "./hitting";
import { type PlayerStats, computeStats } from "./stats";

/** Everything that decides how a run plays. The same plan always gives the same world and pitches. */
export interface Plan {
  mode: ModeId;
  seed: number;
  twist: TwistId;
  powers: AbilityId[];
  goals: readonly [number, number, number];
  /** Trick Shot difficulty, from 0. */
  level: number;
  /** The date, for a daily challenge. */
  daily?: string;
  /** A career challenge. */
  challenge?: string;
  /** Played here and not at the home field. */
  park?: StadiumId;
}

/** How one swing went. */
export interface Swing {
  title: string;
  detail: string;
  points: number;
  tone: "great" | "good" | "bad";
}
export interface RunHud {
  value: string;
  unit: string;
  bar: number;
  left: string;
  right: string;
}
export interface Target {
  x: number;
  r: number;
  /** Swing and speed of its slide back and forth. */
  sway: number;
  times: number;
}
export interface Objective {
  text: string;
  /** For the screen during a flight. */
  short: string;
  /** A place to reach, where a count would mean nothing. */
  place: boolean;
  need: number;
  have: number;
}

function kit(name: keyof typeof KITS): PlayerStats {
  const k = KITS[name];
  const upgrades = Object.fromEntries(UPGRADES.map((u) => [u.id, k.level])) as Record<
    UpgradeId,
    number
  >;
  upgrades.precision = k.precision;
  upgrades.luck = Math.min(k.level, 8);
  return computeStats({ upgrades, equipped: { ...STARTERS }, rings: 0, loot: newLoot() });
}

/**
 * A run in any mode but Classic: a fixed number of swings played for a score. It decides pitches,
 * worlds and scoring, and knows nothing about rewards, saves or the screen.
 */
export abstract class Run {
  score = 0;
  /** Swings used. */
  used = 0;
  readonly log: Swing[] = [];
  readonly stats: PlayerStats;

  constructor(
    readonly plan: Plan,
    stats: PlayerStats,
  ) {
    this.stats = { ...stats, ...TWISTS[plan.twist].apply(stats) };
  }

  protected abstract readonly rules: FlightRules;
  protected abstract judge(f: Flight | null): Swing;
  /** The record that would make sense of the pitches thrown. */
  protected readonly pitchFt: number = 20_000;

  get name(): string {
    return MODE[this.plan.mode].name;
  }
  get swings(): number {
    return MODE[this.plan.mode].swings;
  }
  get over(): boolean {
    return this.used >= this.swings;
  }
  get stars(): number {
    return this.plan.goals.filter((g) => this.score >= g).length;
  }
  /** Where the player stands, for the strip at the top. */
  get progress(): string {
    return `Swing ${Math.min(this.used + 1, this.swings)} of ${this.swings}`;
  }
  get tally(): string {
    return `${feet(this.score)} ${MODE[this.plan.mode].unit}`;
  }

  protected dice(salt: number): Rng {
    return new Rng(hash2(this.plan.seed, this.used * 8 + salt));
  }
  /** Letting a pitch go by costs nothing, and the same one comes again. */
  pitch(): Pitch {
    return choosePitch(this.dice(1), this.pitchFt);
  }
  launch(q: Quality, error: number): Launch {
    return launchFor(q, error, this.stats, this.dice(2));
  }
  flight(launch: Launch): Flight {
    return new Flight(
      launch,
      this.stats,
      hash2(this.plan.seed, this.used * 8 + 3),
      this.plan.powers,
      {
        noPacks: true,
        ...this.rules,
      },
    );
  }
  tap(f: Flight): "power" | "early" | "none" {
    return f.tap();
  }
  /** Called after every physics step. May end the attempt early. */
  tick(_f: Flight): void {}
  /** Uses up the swing. Null means a swing and a miss. */
  settle(f: Flight | null): Swing {
    const s = this.judge(f);
    this.used++;
    this.log.push(s);
    return s;
  }
  hud(f: Flight): RunHud {
    return {
      value: feet(f.feet),
      unit: "ft",
      bar: this.goalBar(this.score),
      left: this.progress,
      right: this.tally,
    };
  }
  /** Progress to the next star. */
  protected goalBar(score: number): number {
    const next = this.plan.goals.find((g) => g > score);
    return next ? clamp(score / next, 0, 1) : 1;
  }
}

const strike = (): Swing => ({
  title: "Strike",
  detail: "Swing and a miss",
  points: 0,
  tone: "bad",
});

export class DerbyRun extends Run {
  protected readonly rules = { charges: 0 };
  streak = 0;
  homers = 0;
  override tick(f: Flight): void {
    if (f.bounces > 0 || f.rolling) f.finish();
  }
  protected judge(f: Flight | null): Swing {
    const ft = f ? Math.round(feetAt(f.carryX)) : 0;
    const homer = ft >= 300;
    this.streak = homer ? this.streak + 1 : 0;
    if (!f) return strike();
    const q = f.launch.quality;
    const clean = q === "legendary" ? DERBY.legendary : q === "perfect" ? DERBY.perfect : 0;
    const row = Math.max(0, Math.min(DERBY.streakCap, this.streak) - 1) * DERBY.streak;
    if (homer) this.homers++;
    const points = ft + clean + row;
    this.score += points;
    const extra = [
      clean ? `+${clean} contact` : "",
      row ? `+${row} for ${this.streak} in a row` : "",
    ]
      .filter(Boolean)
      .join(", ");
    return {
      title: homer ? "Home run" : "In the park",
      detail: `${ft} ft${extra ? `, ${extra}` : ""}`,
      points,
      tone: clean ? "great" : homer ? "good" : "bad",
    };
  }
  override hud(f: Flight): RunHud {
    return { ...super.hud(f), value: feet(feetAt(f.carryX)) };
  }
}

export class TargetRun extends Run {
  protected readonly rules = { empty: true, charges: 0 };
  protected override readonly pitchFt = 800;
  /** The ball's clock when it landed, so a sliding target is judged where it was. */
  constructor(plan: Plan, stats: PlayerStats) {
    // Crits would send the ball somewhere the swing didn't choose.
    super(plan, { ...stats, crit: 0, control: 0.9 });
  }
  /** Three targets. A new, harder layout arrives every second ball. */
  get targets(): Target[] {
    const wave = Math.floor(Math.min(this.used, this.swings - 1) / 2);
    const rng = new Rng(hash2(this.plan.seed, 900 + wave));
    const r = TARGET.radius * TARGET.shrink ** wave;
    return [
      [40, 68],
      [102, 114],
      [124, 142],
    ].map(([from, to], i) => ({
      x: rng.range(from, to),
      r,
      sway: wave < 2 ? 0 : rng.pick([-1, 1]) * (3 + wave),
      times: TARGET.times[i],
    }));
  }
  static at(t: Target, time: number): number {
    return t.x + Math.sin(time * 1.6) * t.sway;
  }
  override tap(f: Flight): "power" | "early" | "none" {
    return f.dive() ? "power" : "none";
  }
  override tick(f: Flight): void {
    if (f.bounces > 0 || f.rolling) f.finish();
  }
  protected judge(f: Flight | null): Swing {
    if (!f) return strike();
    let best: Swing = { title: "Off target", detail: "Nothing hit", points: 0, tone: "bad" };
    let near = Infinity;
    for (const t of this.targets) {
      const off = Math.hypot(f.x - TargetRun.at(t, f.time), f.z * 0.5);
      near = Math.min(near, off - t.r);
      const ring = TARGET.rings.find((r) => off <= r.at * t.r);
      const points = ring ? ring.points * t.times : 0;
      if (ring && points > best.points)
        best = {
          title: ring.name,
          detail: `${ring.points}${t.times > 1 ? ` × ${t.times}` : ""}`,
          points,
          tone: ring === TARGET.rings[0] ? "great" : "good",
        };
    }
    if (!best.points) best.detail = `Missed by ${Math.max(1, Math.round(near * 3.28))} ft`;
    this.score += best.points;
    return best;
  }
}

export class SurvivalRun extends Run {
  protected readonly rules = {};
  lives: number = SURVIVAL.lives;
  get need(): number {
    const raw = SURVIVAL.first * SURVIVAL.growth ** this.score;
    const mag = 10 ** (Math.floor(Math.log10(raw)) - 1);
    return Math.round(raw / mag) * mag;
  }
  override get over(): boolean {
    return this.lives <= 0;
  }
  override get progress(): string {
    return `Round ${this.score + 1}: ${feet(this.need)} ft`;
  }
  override get tally(): string {
    return `${this.lives} ${this.lives === 1 ? "life" : "lives"}`;
  }
  override tick(f: Flight): void {
    if (f.feet >= this.need) f.finish();
  }
  protected judge(f: Flight | null): Swing {
    const need = this.need;
    if (!f || f.feet < need) {
      this.lives--;
      const left = this.lives ? `${this.lives} ${this.lives === 1 ? "life" : "lives"} left` : "";
      if (!f) return { ...strike(), detail: left || "Out of lives" };
      return {
        title: this.lives ? "Short" : "That's it",
        detail: `${feet(need - f.feet)} ft short${left ? `, ${left}` : ""}`,
        points: 0,
        tone: "bad",
      };
    }
    this.score++;
    const back = f.launch.quality === "legendary" && this.lives < SURVIVAL.lives;
    if (back) this.lives++;
    return {
      title: "Cleared",
      detail: back ? "Legendary: a life back" : `Next: ${feet(this.need)} ft`,
      points: 1,
      tone: back ? "great" : "good",
    };
  }
  override hud(f: Flight): RunHud {
    return {
      ...super.hud(f),
      bar: clamp(f.x / xAtFeet(this.need), 0, 1),
    };
  }
}

type Trick = {
  id: string;
  /** Amount at the first level, and how much each level adds. */
  from: number;
  step: number;
  text: (n: number) => string;
  short: string;
  /** What one flight adds. With `best`, the best flight counts instead of the sum. */
  count: (f: Flight) => number;
  best?: true;
  bias?: FlightRules["bias"];
};
const seen = (f: Flight, ...ids: ObjectId[]) => ids.reduce((n, id) => n + (f.touched[id] ?? 0), 0);
export const TRICKS: Trick[] = [
  {
    id: "tramp",
    short: "Trampolines",
    from: 4,
    step: 0.5,
    text: (n) => `Hit ${n} trampolines`,
    count: (f) => seen(f, "trampoline", "cloudTramp"),
    bias: { trampoline: 3 },
  },
  {
    id: "ring",
    short: "Speed rings",
    from: 4,
    step: 0.5,
    text: (n) => `Fly through ${n} speed rings`,
    count: (f) => seen(f, "speedRing"),
    bias: { speedRing: 4 },
  },
  {
    id: "pad",
    short: "Boost pads",
    from: 4,
    step: 0.5,
    text: (n) => `Land on ${n} boost pads`,
    count: (f) => seen(f, "boostPad"),
    bias: { boostPad: 3 },
  },
  {
    id: "balloon",
    short: "Balloons",
    from: 3,
    step: 0.4,
    text: (n) => `Bop ${n} balloons`,
    count: (f) => seen(f, "balloon"),
    bias: { balloon: 4 },
  },
  {
    id: "smash",
    short: "Smashed",
    from: 9,
    step: 1.2,
    text: (n) => `Smash ${n} things`,
    count: (f) => f.smashes,
  },
  {
    id: "power",
    short: "Power Bounces",
    from: 7,
    step: 0.8,
    text: (n) => `Pull off ${n} Power Bounces`,
    count: (f) => f.powerBounces,
  },
  {
    id: "combo",
    short: "Combo",
    from: 15,
    step: 1.5,
    text: (n) => `Reach a combo of ${n} in one hit`,
    count: (f) => f.maxCombo,
    best: true,
  },
  {
    id: "clean",
    short: "Perfect, stunts",
    from: 5,
    step: 0.6,
    text: (n) => `Perfect contact, then ${n} stunts in that hit`,
    count: (f) =>
      f.launch.quality === "perfect" || f.launch.quality === "legendary" ? f.interactions : 0,
    best: true,
  },
  {
    id: "coins",
    short: "Coins",
    from: 50,
    step: 6,
    text: (n) => `Collect ${n} coins`,
    count: (f) => f.coins,
  },
  {
    id: "far",
    short: "",
    from: 4,
    step: 0.3,
    text: (n) => `Reach ${BIOMES[Math.min(n, 7)].name}`,
    count: (f) => f.furthestBiome,
    best: true,
  },
];

export class TrickRun extends Run {
  private readonly tricks: Trick[];
  readonly objectives: Objective[];
  protected readonly rules: FlightRules;
  constructor(plan: Plan, stats: PlayerStats) {
    super(plan, stats);
    const rng = new Rng(hash2(plan.seed, 77));
    const pool = [...TRICKS];
    this.tricks = Array.from({ length: 3 }, () => pool.splice(rng.int(0, pool.length - 1), 1)[0]);
    this.objectives = this.tricks.map((t) => {
      const raw = Math.floor(t.from + t.step * plan.level);
      const need = t.id === "far" ? Math.min(raw, 7) : raw;
      return {
        text: t.text(need),
        short: t.short || BIOMES[need].name,
        place: t.id === "far",
        need,
        have: 0,
      };
    });
    this.rules = { bias: Object.assign({}, ...this.tricks.map((t) => t.bias ?? {})) };
  }
  override get over(): boolean {
    return super.over || this.score >= 3;
  }
  override get tally(): string {
    return `${this.score} of 3 done`;
  }
  /** Progress including the flight in the air. */
  live(f: Flight | null): Objective[] {
    return this.objectives.map((o, i) => {
      if (!f) return o;
      const n = this.tricks[i].count(f);
      return { ...o, have: this.tricks[i].best ? Math.max(o.have, n) : o.have + n };
    });
  }
  override tick(f: Flight): void {
    if (this.live(f).every((o) => o.have >= o.need)) f.finish();
  }
  protected judge(f: Flight | null): Swing {
    if (!f) return strike();
    const before = this.score;
    this.live(f).forEach((o, i) => (this.objectives[i].have = o.have));
    this.score = this.objectives.filter((o) => o.have >= o.need).length;
    const won = this.score - before;
    return {
      title:
        this.score >= 3
          ? "All three"
          : won
            ? `${won === 1 ? "One" : "Two"} down`
            : `${feet(f.feet)} ft`,
      detail: `${this.score} of 3 done`,
      points: won,
      tone: this.score >= 3 ? "great" : won ? "good" : "bad",
    };
  }
}

export class LongRun extends Run {
  protected readonly rules = {};
  protected judge(f: Flight | null): Swing {
    if (!f) return strike();
    this.score += Math.round(f.feet);
    const big = f.feet >= this.plan.goals[1] / this.swings;
    return {
      title: `${feet(f.feet)} ft`,
      detail: `${this.tally} so far`,
      points: f.feet,
      tone: big ? "great" : "good",
    };
  }
}

export function challengePlan(id: string): Plan {
  const c = CHALLENGE[id];
  return {
    mode: c.mode,
    seed: c.seed,
    twist: c.twist,
    powers: [...c.powers],
    goals: c.goals,
    level: c.level ?? 0,
    challenge: id,
    park: c.park,
  };
}
export function makeRun(plan: Plan): Run {
  switch (plan.mode) {
    case "derby":
      return new DerbyRun(plan, kit("derby"));
    case "target":
      return new TargetRun(plan, kit("target"));
    case "survival":
      return new SurvivalRun(plan, kit("yard"));
    case "trick":
      return new TrickRun(plan, kit("road"));
    case "long":
      return new LongRun(plan, kit("road"));
  }
}

/** An ordinary run. The seed is new every time. */
export const freePlan = (mode: ModeId, seed: number, level = 0): Plan => ({
  mode,
  seed,
  twist: "none",
  powers: mode === "survival" || mode === "trick" ? ["superBounce", "rocket"] : [],
  goals: MODE[mode].goals,
  level,
});

// ------------------------------------------------------------- daily challenge

/** The device's own calendar date, as 2026-12-28. */
export const dayKey = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNumber = (key: string): number => {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};

/** The same date gives the same challenge to everyone on this version of the game. */
export function dailyPlan(key: string): Plan {
  const n = dayNumber(key);
  const seed = hash2(n, 0xda11 + DAILY_VERSION);
  const rng = new Rng(seed);
  const mode = MODE_IDS[((n % 5) + 5) % 5];
  const twists = DAILY_TWISTS[mode];
  const twist = rng.pick(Object.keys(twists) as TwistId[]);
  const powers: AbilityId[] = [];
  if (mode !== "derby" && mode !== "target") {
    const pool = [...DAILY_POWERS];
    for (let i = 0; i < 2; i++) powers.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
  }
  const k = twists[twist]!;
  const step = mode === "long" ? 500 : mode === "derby" ? 100 : mode === "target" ? 50 : 1;
  const goals = MODE[mode].goals.map((g) => Math.max(1, Math.round((g * k) / step)) * step);
  return {
    mode,
    seed,
    twist,
    powers,
    goals: goals as unknown as Plan["goals"],
    level: mode === "trick" ? rng.int(0, 4) : 0,
    daily: key,
  };
}

// -------------------------------------------------------------------- sandbox

export interface SandboxSetup {
  /** Multiplies launch speed. */
  power: number;
  gravity: number;
  /** Feet from home where the ball is dropped in after contact. 0 is an ordinary hit. */
  start: number;
  powers: AbilityId[];
  /** Power Bounces never run out. */
  endless: boolean;
}
export const newSandbox = (): SandboxSetup => ({
  power: 1,
  gravity: 1,
  start: 0,
  powers: ["rocket", "gravity"],
  endless: false,
});
/** Your own gear, with the rules bent. Never over, never scored. */
export class SandboxRun extends Run {
  protected readonly rules = {};
  constructor(
    readonly setup: SandboxSetup,
    stats: PlayerStats,
    seed: number,
  ) {
    super(
      { mode: "long", seed, twist: "none", powers: setup.powers, goals: [1, 1, 1], level: 0 },
      { ...stats, power: stats.power * setup.power, gravity: stats.gravity * setup.gravity },
    );
  }
  override get name(): string {
    return "Sandbox";
  }
  override get over(): boolean {
    return false;
  }
  override get progress(): string {
    return "Sandbox";
  }
  override get tally(): string {
    return "Nothing is saved";
  }
  override flight(l: Launch): Flight {
    const f = super.flight(l);
    if (this.setup.start) f.teleport(this.setup.start);
    return f;
  }
  override tick(f: Flight): void {
    if (this.setup.endless) f.charges = Math.max(f.charges, POWER_BOUNCE.baseCharges);
  }
  protected judge(f: Flight | null): Swing {
    if (!f) return strike();
    this.log.length = 0;
    return { title: `${feet(f.feet)} ft`, detail: "Not saved", points: 0, tone: "good" };
  }
  protected override goalBar(): number {
    return 0;
  }
}
