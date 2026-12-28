import { EVOLVE } from "../config/evolve";
import { ABILITY, type AbilityId } from "../config/abilities";
import type { UniqueId } from "../config/cards";
import { PICKUP, PICKUPS, type TierId } from "../config/packs";
import { EVENT_RULES as ER, type EventId } from "../config/events";
import { PHYSICS as P, POWER_BOUNCE as PB } from "../config/balance";
import { BIOMES, type Biome, ROUTE } from "../config/biomes";
import { type ObjectId, SURFACES, type SurfaceId, objectDef } from "../config/objects";
import { clamp, lerp } from "../core/math";
import { Rng, hash2 } from "../core/rng";
import { type BiomeMix, biomeIndexAt, biomeMix, feetAt, xAtFeet } from "./distance";
import type { Launch } from "./hitting";
import { PR, type RuleId } from "../config/places";
import { SK, type SkillId } from "../config/skills";
import type { PlayerStats } from "./stats";
import { groundY } from "./terrain";

export interface WorldObject {
  uid: number;
  id: ObjectId;
  x: number;
  y: number;
  z: number;
  vx: number;
  hit: boolean;
  /** Collected or destroyed: stop drawing it. */
  gone: boolean;
  /** Seconds since it appeared, for the pop-in animation. */
  born: number;
  /** Index of the environment it was made for. */
  biome: number;
  spin: number;
  /** Which pack this is. */
  tier?: TierId;
}

export type FlightEvent =
  | {
      t: "bounce";
      x: number;
      y: number;
      z: number;
      speed: number;
      surface: SurfaceId;
      power: boolean;
      sweet: boolean;
    }
  | { t: "roll" }
  | {
      t: "touch";
      id: ObjectId;
      x: number;
      y: number;
      z: number;
      label: string;
      good: boolean;
      smashed: boolean;
      biome: number;
    }
  | { t: "combo"; count: number }
  | { t: "comboBreak"; count: number }
  | { t: "ability"; id: AbilityId; free: boolean }
  | { t: "tapMiss" }
  | { t: "charge" }
  | { t: "biome"; index: number }
  | { t: "pack"; tier: TierId; x: number; y: number; z: number }
  | { t: "unique"; id: UniqueId }
  | { t: "skill"; id: SkillId }
  | { t: "rule"; id: RuleId; x: number; y: number }
  | { t: "dive" }
  | { t: "stop" };

/** How a game mode bends the world. Classic uses none of it. */
export interface FlightRules {
  /** Nothing in the way but the outfield wall. */
  empty?: boolean;
  /** No packs to catch. */
  noPacks?: boolean;
  /** Power Bounces to start with, in place of the usual number. */
  charges?: number;
  /** The world event this hit happens in. */
  event?: EventId | null;
  /** Makes some objects more common. */
  bias?: Partial<Record<ObjectId, number>>;
}

/** What was carrying the ball. */
export type Carry = "bat" | "bounce" | "power" | "stunt" | "ability" | "roll";

export const CHUNK = 48;
const AHEAD = 11;
const DIVE = { keep: 0.22, speed: 44 };
const GOOD_LANDING: Partial<Record<ObjectId, number>> = {
  trampoline: 3,
  boostPad: 2.4,
  barrel: 1.2,
  ramp: 1,
};
const BAD_LANDING: Partial<Record<ObjectId, number>> = {
  mud: 1.6,
  boulder: 1,
  tree: 0.8,
  sandTrap: 0.6,
};
/** Other worlds put their own things where the ball will land. Worked out once for each place. */
const landings = new Map<string, [good: typeof GOOD_LANDING, bad: typeof BAD_LANDING]>();
function landing(b: Biome): [typeof GOOD_LANDING, typeof BAD_LANDING] {
  if (!b.rule) return [GOOD_LANDING, BAD_LANDING];
  let t = landings.get(b.id);
  if (!t) {
    const only = (...roles: string[]) =>
      Object.fromEntries(
        Object.entries(b.objects).filter(([k]) => roles.includes(objectDef(k as ObjectId).role)),
      );
    landings.set(b.id, (t = [only("launch"), only("block", "patch")]));
  }
  return Object.keys(t[1]).length ? t : [t[0], BAD_LANDING];
}
/** From here up, there is no ordinary gravity. */
const FAR = BIOMES.findIndex((b) => b.id === "atmosphere");
const FREE_ORBS: AbilityId[] = ["rocket", "magnet", "gravity", "superBounce"];

/** Share of this step's path, 0..1, that lies inside one slab. Writes into `span`. */
const span = { from: 0, to: 1 };
function clip(p: number, d: number, c: number, h: number): boolean {
  if (d < 1e-9 && d > -1e-9) return Math.abs(p - c) <= h;
  const a = (c - h - p) / d;
  const b = (c + h - p) / d;
  span.from = Math.max(span.from, a < b ? a : b);
  span.to = Math.min(span.to, a < b ? b : a);
  return span.from <= span.to;
}
/** Does the ball's path this step cross the box? No allocation: this runs 120 times a second. */
function sweep(
  px: number,
  py: number,
  pz: number,
  dx: number,
  dy: number,
  dz: number,
  o: WorldObject,
  hx: number,
  hy: number,
  hz: number,
): boolean {
  span.from = 0;
  span.to = 1;
  return clip(px, dx, o.x, hx) && clip(py, dy, o.y, hy) && clip(pz, dz, o.z, hz);
}

/**
 * One baseball, from the bat to a standstill. Pure simulation: no rendering, audio or DOM.
 * The live game and the balance simulator both run exactly this code.
 */
export class Flight {
  x = 0.6;
  y = 1.1;
  z = 0;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  rolling = false;
  done = false;
  time = 0;
  readonly objects: WorldObject[] = [];
  readonly events: FlightEvent[] = [];

  combo = 0;
  maxCombo = 0;
  coins = 0;
  gems = 0;
  coinFt = 0;
  interactions = 0;
  /** How often each kind of object was hit. */
  readonly touched: Partial<Record<ObjectId, number>> = {};
  dived = false;
  smashes = 0;
  bounces = 0;
  powerBounces = 0;
  sweetBounces = 0;
  maxSpeed = 0;
  maxAltitude = 0;
  carryX = 0;
  furthestBiome = 0;
  charges: number = PB.baseCharges;
  /** Remaining uses of each equipped ability this attempt. */
  readonly uses = new Map<AbilityId, number>();
  readonly cooldown = new Map<AbilityId, number>();
  /** Remaining seconds of timed effects. */
  readonly fx = { rocket: 0, gravity: 0, ghost: 0, magnet: 0, float: 0, warp: 0 };
  doubled = false;
  superArmed = false;
  meteor = false;
  /** Launchers used so far. Each one is a little weaker than the last, so attempts always wind down. */
  boosts = 0;

  /** Packs collected so far. They are handed over when the attempt ends. */
  readonly packs: TierId[] = [];
  private packsPlaced = 0;
  /** Things a world event has put in the way, against its limit. */
  private staged = 0;
  readonly event: EventId | null;
  private readonly spent = new Set<UniqueId>();
  /** Separate dice, so packs never change what else the world holds. */
  private readonly packRng: Rng;
  private readonly rng: Rng;
  /** And for events, so an ordinary hit is untouched by any of this. */
  private readonly eventRng: Rng;
  private readonly ref: number;
  private uid = 1;
  private nextChunk = 0;
  private lock = 0;
  private armed = false;
  private sweet = false;
  private by: Carry = "bat";
  /** Ground covered under each kind of push, in world units. */
  readonly reach: Record<Carry, number> = {
    bat: 0,
    bounce: 0,
    power: 0,
    stunt: 0,
    ability: 0,
    roll: 0,
  };
  private sinceBounce = 9;
  private grace = false;
  /** Times each limited skill has fired this hit. */
  private readonly fired: Partial<Record<SkillId, number>> = {};
  private still = 0;
  private burn = 0;
  /** Times each place rule has fired, and what some of them count towards the next. */
  private readonly ruled: Partial<Record<RuleId, number>> = {};
  private readonly tally: Partial<Record<RuleId, number>> = {};
  /** Second goes that only fully evolved gear gets. */
  private risen = false;
  private tunneled = false;
  /** Seconds of upside-down gravity left, and of free gliding on ice. */
  private upside = 0;
  private glide = 0;
  private readonly kinds = new Set<ObjectId>();
  private readonly mix: BiomeMix = { a: 0, b: 0, t: 0 };

  constructor(
    readonly launch: Launch,
    readonly stats: PlayerStats,
    readonly seed: number,
    abilities: readonly AbilityId[] = [],
    private readonly rules: FlightRules = {},
  ) {
    this.rng = new Rng(seed);
    this.packRng = new Rng(hash2(seed, 0x9ac4));
    this.eventRng = new Rng(hash2(seed, 0xe7e2));
    this.event = rules.event ?? null;
    this.vx = Math.cos(launch.angle) * launch.speed;
    this.vy = Math.sin(launch.angle) * launch.speed;
    this.vz = launch.side;
    this.spin = launch.spin;
    this.ref = Math.max(24, launch.speed);
    for (const id of abilities) this.uses.set(id, ABILITY[id].charges);
    this.charges = (rules.charges ?? this.charges) + stats.charges;
    if (this.event === "supercharged") this.charges += ER.supercharged.charges;
    if (launch.quality === "perfect" || launch.quality === "legendary") {
      this.addCombo(launch.quality === "legendary" ? 3 : 1);
      if (this.has("thunder")) this.kick("thunder", 1 + this.power("thunder"));
      if (this.once("meteorBat")) this.meteor = true;
    }
    if (launch.quality === "legendary" && this.skill("onTheNose", 1, this.charges < PB.maxCharges))
      this.charges = PB.maxCharges;
    if (launch.quality === "perfect" && this.skill("onTheNose", 1, this.charges < PB.maxCharges))
      this.charges++;
    this.spawnAhead();
    this.direct();
  }

  /** Whether the place the ball is in goes by this rule. */
  private under(id: RuleId): boolean {
    const b = ROUTE[biomeIndexAt(this.x)];
    return b.rule === id || b.twist === id;
  }
  /** Uses up one firing of a place rule, if any are left. */
  private fires(id: RuleId, most: number, loud = true): boolean {
    const n = this.ruled[id] ?? 0;
    if (n >= most) return false;
    this.ruled[id] = n + 1;
    if (loud) this.events.push({ t: "rule", id, x: this.x, y: this.y });
    return true;
  }
  private counts(id: RuleId, by = 1): number {
    return (this.tally[id] = (this.tally[id] ?? 0) + by);
  }
  /** Whether the sea is rising where the ball is. Drawn from the same clock. */
  static rising(time: number): boolean {
    return Math.sin(time * PR.swell.pace) > 0;
  }

  private knows(id: SkillId): boolean {
    return this.stats.skills.has(id);
  }
  /** Uses up one firing of a skill, if it is known, wanted and has any left. */
  private skill(id: SkillId, most: number, when = true): boolean {
    const n = this.fired[id] ?? 0;
    if (!when || n >= most || !this.knows(id)) return false;
    this.fired[id] = n + 1;
    this.events.push({ t: "skill", id });
    return true;
  }
  private charge(): void {
    if (this.charges >= PB.maxCharges) return;
    this.charges++;
    this.events.push({ t: "charge" });
  }
  /** Absolute Focus: true while the game should slow down for the player. Physics is unaffected. */
  get focused(): boolean {
    return (
      this.bounces < SK.focus.most &&
      this.knows("focus") &&
      this.charges > 0 &&
      !this.rolling &&
      !this.armed &&
      this.vy < 0 &&
      this.timeToGround() < SK.focus.time
    );
  }

  private has(id: UniqueId): boolean {
    return this.stats.uniques.has(id);
  }
  /** 0 as found, up to 2 evolved. */
  private form(id: UniqueId): number {
    return this.stats.forms[id] ?? 0;
  }
  private power(id: UniqueId): number {
    return EVOLVE[id].power[this.form(id)];
  }
  /** True the first time only. */
  private once(id: UniqueId): boolean {
    if (!this.has(id) || this.spent.has(id)) return false;
    this.spent.add(id);
    this.events.push({ t: "unique", id });
    return true;
  }
  private kick(id: UniqueId, by: number): void {
    this.vx *= by;
    this.vy *= by;
    this.events.push({ t: "unique", id });
  }
  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }
  get feet(): number {
    return feetAt(this.x);
  }
  get altitude(): number {
    return this.y - groundY(this.x, this.z);
  }

  // ------------------------------------------------------------------ input

  /** One tap during flight. Timed just before landing, it becomes a Power Bounce. */
  tap(): "power" | "early" | "none" {
    if (this.done || this.rolling || this.charges <= 0 || this.lock > 0) return "none";
    if (this.sinceBounce < PB.grace && this.grace) {
      this.grace = false;
      this.sweet = true;
      this.by = "power";
      this.powerBounce(Math.abs(this.vy) / 0.5);
      this.sweet = false;
      this.events.push({
        t: "bounce",
        x: this.x,
        y: this.y,
        z: this.z,
        speed: 14,
        surface: this.surface(),
        power: true,
        sweet: true,
      });
      return "power";
    }
    if (this.timeToGround() <= PB.window) {
      if (!this.armed)
        this.sweet = this.timeToGround() <= PB.sweet * (this.knows("sweetEye") ? SK.sweetEye : 1);
      this.armed = true;
      return "power";
    }
    if (this.timeToGround() < 0.9) {
      if (!this.armed && this.skill("secondChance", 1)) {
        this.armed = true;
        return "power";
      }
      this.lock = PB.lockout;
      this.events.push({ t: "tapMiss" });
      return "early";
    }
    return "none";
  }

  /** Drops the ball almost straight down, once. Target Practice only. */
  dive(): boolean {
    if (this.done || this.rolling || this.dived || this.bounces > 0) return false;
    this.dived = true;
    this.vx *= DIVE.keep;
    this.vy = -DIVE.speed;
    this.events.push({ t: "dive" });
    return true;
  }
  /** Where the ball would land if it dived now. */
  diveX(): number {
    const g = this.gravity();
    const vy = this.dived ? this.vy : -DIVE.speed;
    const t = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, this.altitude - P.ballRadius))) / g;
    return this.x + this.vx * (this.dived ? 1 : DIVE.keep) * t;
  }
  /** Ends the attempt where the ball is. */
  finish(): void {
    if (this.done) return;
    this.vx = 0;
    this.done = true;
    this.events.push({ t: "stop" });
  }

  timeToGround(): number {
    const h = this.altitude;
    const g = this.gravity();
    const d = this.vy * this.vy + 2 * g * Math.max(0, h);
    return (this.vy + Math.sqrt(d)) / g;
  }

  use(id: AbilityId): boolean {
    if (this.done || ABILITY[id].auto) return false;
    if ((this.uses.get(id) ?? 0) <= 0 || (this.cooldown.get(id) ?? 0) > 0) return false;
    this.uses.set(id, this.uses.get(id)! - 1);
    this.cooldown.set(id, ABILITY[id].cooldown);
    this.trigger(id, false);
    return true;
  }

  trigger(id: AbilityId, free: boolean): void {
    this.events.push({ t: "ability", id, free });
    if (id !== "double" && id !== "magnet" && id !== "ghost") this.by = "ability";
    this.addCombo(1);
    const more = 1 + this.stats.boost;
    switch (id) {
      case "rocket":
        this.fx.rocket = ABILITY.rocket.duration;
        this.airborne();
        this.vy = Math.max(this.vy, 0) + 5 + this.ref * 0.06 * more;
        break;
      case "gravity":
        this.fx.gravity = ABILITY.gravity.duration * more;
        break;
      case "ghost":
        this.fx.ghost = ABILITY.ghost.duration * more;
        break;
      case "magnet":
        this.fx.magnet = ABILITY.magnet.duration * more;
        break;
      case "double":
        this.doubled = true;
        break;
      case "superBounce":
        this.superArmed = true;
        if (this.rolling) this.land();
        break;
      case "meteor":
        this.meteor = true;
        if (this.rolling) this.land();
        else this.vy = Math.min(this.vy, 0) - 40 - this.ref * 0.3;
        break;
      case "secondWind":
        this.airborne();
        this.vx += (10 + this.ref * 0.2) * more;
        this.vy = 12 + this.ref * 0.1 * more;
        break;
    }
  }

  // ------------------------------------------------------------------- step

  step(dt: number): void {
    if (this.done) return;
    this.time += dt;
    this.sinceBounce += dt;
    this.lock = Math.max(0, this.lock - dt);
    for (const k of ["rocket", "gravity", "ghost", "magnet", "float", "warp"] as const)
      this.fx[k] = Math.max(0, this.fx[k] - dt);
    for (const [id, t] of this.cooldown) this.cooldown.set(id, Math.max(0, t - dt));

    biomeMix(this.x, this.mix);
    const { a, b, t } = this.mix;
    const dragScale = lerp(ROUTE[a].drag, ROUTE[b].drag, t);
    this.upside = Math.max(0, this.upside - dt);
    const heavy = Math.max(0, this.tired - P.heavyAfter);
    this.still = Math.max(0, this.still - dt);
    if (this.burn > 0) {
      this.burn -= dt;
      this.vx += (SK.overdrive.push + this.ref * SK.overdrive.ref) * dt;
    }
    const fatigue = Math.max(0, this.tired - P.fatigueAfter) * 0.2 + heavy * heavy * 0.02;

    if (this.fx.rocket > 0) this.vx += (24 + this.ref * 0.4) * (1 + this.stats.boost) * dt;

    if (this.rolling) this.roll(dt, fatigue);
    else {
      const v = this.speed;
      const k = ((P.drag * dragScale * this.slip()) / this.stats.aero) * v + fatigue * 0.02;
      const g = this.gravity();
      this.vy -= g * dt;
      this.vy += this.spin * P.lift * this.vx * Math.min(1, 40 / this.ref) * g * dt * 0.5;
      this.spin *= 1 - (this.knows("backspin") ? SK.backspin : 0.5) * dt;
      this.vx -= this.vx * k * dt;
      this.vy -= this.vy * k * dt;
      const h = this.altitude;
      if (h > P.softCeiling)
        this.vy -= (h - P.softCeiling) * P.softCeilingPull * dt * (g / P.gravity) * 2;
    }
    if (this.under("pull")) this.vx += (PR.pull.push + this.ref * PR.pull.ref) * dt;
    if (this.under("updraft") && this.vy < -PR.updraft.fall)
      this.vy += (-PR.updraft.fall - this.vy) * PR.updraft.catch * dt;
    if (!this.rolling && this.under("solar") && this.counts("solar", dt) >= PR.solar.seconds) {
      this.tally.solar = 0;
      if (this.charges < PB.maxCharges && this.fires("solar", PR.solar.most)) this.charge();
    }
    if (this.event === "hurricane" && !this.rolling) {
      const w = ER.hurricane;
      const gust = 1 + Math.sin(this.time * 1.9 + (this.seed % 6)) * w.gust;
      this.vx += (w.wind + this.ref * w.windRef) * gust * dt;
    }
    if (this.event === "gravity" && a >= FAR && this.storm() < 1)
      this.vx += (ER.gravity.pull + this.ref * ER.gravity.pullRef) * dt;
    // Keep the ball in the middle of the corridor so encounters stay fair.
    this.vz += (-this.z * 0.8 - this.vz * 0.9) * dt;
    this.vx = clamp(this.vx, 0, P.maxSpeed);
    this.vy = clamp(this.vy, -P.maxSpeed, P.maxSpeed);

    const px = this.x;
    const py = this.y;
    const pz = this.z;
    if (this.fx.warp > 0) {
      // Between portals there is nothing to hit and nowhere to fall.
      const skip = (this.vx + ER.portal.speed + this.ref * ER.portal.speedRef) * dt;
      this.x += skip;
      this.reach.stunt += skip;
      this.vy = Math.max(this.vy, 0);
      this.y = Math.max(this.y, groundY(this.x, this.z) + 9);
      this.progress();
      return;
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (this.vy > 0 && !this.rolling && this.under("canopy")) {
      const roof = groundY(this.x, 0) + PR.canopy.height;
      if (py < roof && py + this.vy * dt >= roof && this.fires("canopy", PR.canopy.most)) {
        const z = this.zest();
        this.vy *= -PR.canopy.bounce;
        this.vx += (PR.canopy.push + this.ref * PR.canopy.ref) * z;
        this.addCombo(1);
      }
    }
    this.reach[this.rolling ? "roll" : this.by] += this.vx * dt;
    if (!this.rolling) this.y += this.vy * dt;
    this.collide(px, py, pz, dt);
    if (this.done) return;

    const floor = groundY(this.x, this.z) + P.ballRadius;
    if (this.rolling) this.y = floor;
    else if (this.y <= floor && this.vy <= 0) {
      this.y = floor;
      this.land();
    } else if (this.y < floor) this.y = floor;
    this.progress();
    if (
      this.bounces > 0 &&
      this.vx < this.ref * SK.comeback.below &&
      this.skill("comeback", 1, this.vx > P.stopSpeed)
    ) {
      this.by = "ability";
      this.airborne();
      this.vx += SK.comeback.push + this.ref * SK.comeback.ref;
      this.vy = Math.max(this.vy, SK.comeback.lift + this.ref * 0.03);
    }
    if (this.rolling && this.vx < P.stopSpeed) this.settle();
  }

  /** Records and scenery that follow from wherever the ball is now. */
  private progress(): void {
    const bi = biomeIndexAt(this.x);
    if (bi > this.furthestBiome) {
      this.furthestBiome = bi;
      this.events.push({ t: "biome", index: bi });
      if (bi >= FAR - (this.form("cosmicSlugger") === 2 ? 1 : 0) && this.has("cosmicSlugger")) {
        this.events.push({ t: "unique", id: "cosmicSlugger" });
        this.by = "ability";
        this.airborne();
        this.vx += 3 + this.ref * this.power("cosmicSlugger");
        this.vy = Math.max(this.vy, 0) + 7 + this.ref * 0.03;
      }
    }
    this.maxSpeed = Math.max(this.maxSpeed, this.speed);
    this.maxAltitude = Math.max(this.maxAltitude, this.altitude);
    if (this.bounces === 0) this.carryX = this.x;
    this.spawnAhead();
  }

  private slip(): number {
    return (
      (this.has("windbreaker") && this.bounces < Math.max(1, this.form("windbreaker"))
        ? this.power("windbreaker")
        : 1) *
      (this.still > 0 ? SK.slipstream.drag : 1) *
      (this.knows("thermals") && this.altitude > SK.thermals.above ? SK.thermals.drag : 1)
    );
  }
  /** Seconds as the ball feels them. */
  private get tired(): number {
    return this.time - (this.knows("endless") ? SK.endless : 0);
  }
  private gravity(): number {
    const { a, b, t } = this.mix;
    return (
      (this.upside > 0 ? PR.flip.gravity : 1) *
      P.gravity *
      (1 + Math.max(0, this.tired - P.heavyAfter) * P.heavyRate) *
      lerp(ROUTE[a].gravity, ROUTE[b].gravity, t) *
      this.stats.gravity *
      (a >= FAR ? this.stats.farGravity : 1) *
      this.storm() *
      (this.fx.gravity > 0
        ? 0.34
        : this.fx.float > 0
          ? (a >= FAR ? 0.82 : 0.94) - 0.04 * this.form("moonwalk")
          : 1)
    );
  }

  /** Gravity Storm: above 1 the ball is heavy, below it is light. Otherwise 1. */
  storm(): number {
    if (this.event !== "gravity") return 1;
    const g = ER.gravity;
    return this.time % (g.light + g.heavy) < g.light ? g.up : g.down;
  }

  private roll(dt: number, fatigue: number): void {
    const s = SURFACES[this.surface()];
    const roll =
      (this.fx.ghost > 0 ? Math.min(s.roll, 5) : s.roll) /
      (this.knows("longRoll") ? SK.longRoll : 1) /
      (this.under("conveyor") ? 1 / PR.conveyor.roll : 1);
    if (this.glide > 0) {
      this.glide -= dt;
      this.vy = 0;
      return;
    }
    const slope = groundY(this.x + 1, this.z) - groundY(this.x - 1, this.z);
    this.vx -= (roll / this.stats.roll + slope * 2 + fatigue * 8) * dt;
    this.vx -= (this.vx * P.rollLinear * (roll / 5) * dt) / Math.sqrt(this.stats.roll);
    this.vy = 0;
  }

  private settle(): void {
    if ((this.uses.get("secondWind") ?? 0) > 0) {
      this.uses.set("secondWind", 0);
      this.trigger("secondWind", false);
      return;
    }
    const again = this.spent.has("phoenix") && this.form("phoenix") === 2 && !this.risen;
    if (again) {
      this.risen = true;
      this.events.push({ t: "unique", id: "phoenix" });
    }
    if (again || this.once("phoenix")) {
      const z = again ? 0.5 : 1;
      this.by = "ability";
      this.airborne();
      this.vx += (8 + this.ref * this.power("phoenix")) * z;
      this.vy = (11 + this.ref * 0.08) * z;
      this.addCombo(1);
      return;
    }
    this.vx = 0;
    this.done = true;
    this.events.push({ t: "stop" });
  }

  surface(): SurfaceId {
    for (const o of this.objects) {
      const d = objectDef(o.id);
      if (d.role !== "patch") continue;
      if (Math.abs(o.x - this.x) < d.hx && Math.abs(o.z - this.z) < d.hz + 1)
        return o.id === "lavaPool"
          ? "lava"
          : o.id === "sandTrap"
            ? "sand"
            : o.id === "puddle"
              ? "water"
              : (o.id as "mud" | "ice");
    }
    return this.x < 92 ? "grass" : ROUTE[biomeIndexAt(this.x)].surface;
  }

  private airborne(): void {
    if (this.rolling) this.y += 0.05;
    this.rolling = false;
  }

  private land(): void {
    const id = this.surface();
    const s = SURFACES[id];
    const impact = Math.max(-this.vy, 0);
    const save = this.stats.bounce;
    let e = s.e + (P.maxRestitution - s.e) * Math.min(0.9, save * 0.62);
    let loss = (s.loss / (1 + save * 1.6)) * (this.knows("elastic") ? SK.elastic : 1);
    if (this.fx.ghost > 0) {
      e = Math.max(e, 0.72);
      loss *= 0.4;
    }
    // Shallow and fast skips across water. Steep or slow splashes.
    if (id === "water") {
      if (this.vx > 20 && impact < this.vx * 0.8) {
        e = Math.max(e, 0.5);
        loss *= 0.45;
      } else loss = Math.min(0.6, loss * 1.7);
    }
    if (this.under("grace") && impact > 6 && !this.armed && this.fires("grace", PR.grace.most)) {
      e = Math.max(e, PR.grace.e);
      loss = 0;
    }
    if (
      this.has("rubber") &&
      this.bounces % (this.form("rubber") === 2 ? 2 : 3) === (this.form("rubber") === 2 ? 1 : 2) &&
      impact > 4
    ) {
      this.events.push({ t: "unique", id: "rubber" });
      e = Math.max(e, this.power("rubber"));
      loss = 0;
    }
    if (this.bounces === 1 && this.once("gravityBreaker"))
      this.fx.gravity = Math.max(
        this.fx.gravity,
        (biomeIndexAt(this.x) >= FAR ? 3.5 : 1.5) * this.power("gravityBreaker"),
      );
    if (this.has("moonwalk")) this.fx.float = this.power("moonwalk");
    this.rolling = false;
    this.sinceBounce = 0;
    this.grace = !this.armed;
    let power = false;
    this.by = this.meteor || this.superArmed ? "ability" : this.armed ? "power" : "bounce";
    if (this.meteor) {
      this.meteor = false;
      const more =
        (1 + this.stats.boost) *
        (this.bounces === 0 && this.spent.has("meteorBat") ? this.power("meteorBat") : 1);
      this.vy = 26 + impact * 0.5 + this.ref * 0.12 * more;
      this.vx += (8 + this.ref * 0.14) * more;
      power = true;
    } else if (this.superArmed) {
      this.superArmed = false;
      const more = 1 + this.stats.boost;
      this.vy = Math.max(30 + this.ref * 0.1 * more, impact * 1.2);
      this.vx += (5 + this.ref * 0.05) * more;
      power = true;
    } else if (this.armed) {
      this.powerBounce(impact);
      power = true;
    } else {
      const burst = this.bounces === 0 && this.skill("explosive", 1);
      this.vy = burst
        ? Math.max(impact * e, SK.explosive.lift + this.ref * SK.explosive.ref)
        : impact * e;
      if (!burst) this.vx *= 1 - loss * clamp(0.35 + impact / 40, 0.35, 1);
    }
    if (impact > SK.crater.from && this.skill("crater", SK.crater.most))
      this.vx += SK.crater.push + this.ref * SK.crater.ref;
    if (
      this.vy < P.minBounceSpeed &&
      this.vx > SK.skipper.from &&
      this.skill("skipper", SK.skipper.most)
    )
      this.vy = SK.skipper.up + this.ref * SK.skipper.ref;
    const { rule, twist } = ROUTE[biomeIndexAt(this.x)];
    const perfect = ["perfect", "legendary"].includes(this.launch.quality);
    if (rule) this.rebound(rule);
    if (twist) this.rebound(twist);
    if (
      this.bounces === 0 &&
      ((this.form("thunder") === 2 && perfect) ||
        (this.form("meteorBat") === 2 && this.spent.has("meteorBat")))
    )
      this.clear(4);
    const sweet = this.sweet && this.by === "power";
    this.armed = this.sweet = false;
    this.bounces++;
    if (impact > 1.5 || power)
      this.events.push({
        t: "bounce",
        x: this.x,
        y: this.y,
        z: this.z,
        speed: impact,
        surface: id,
        power,
        sweet,
      });
    if (this.vy < P.minBounceSpeed) {
      this.rolling = true;
      this.vy = 0;
      this.events.push({ t: "roll" });
    } else this.direct();
  }

  /** What the ground of this place does to a ball that has just bounced. */
  private rebound(rule: RuleId): void {
    const { ref } = this;
    if (rule === "eruption") {
      const p = PR.eruption;
      if (this.counts(rule) % p.every === 0 && this.fires(rule, p.most)) {
        const z = this.zest();
        this.vy = Math.max(this.vy, (p.lift + ref * p.liftRef) * z);
        this.vx += (p.push + ref * p.ref) * z;
      }
    } else if (rule === "conveyor") {
      if (this.fires(rule, PR.conveyor.most, false))
        this.vx += PR.conveyor.push + ref * PR.conveyor.ref;
    } else if (rule === "flip") {
      if (this.vy > P.minBounceSpeed && this.fires(rule, PR.flip.most))
        this.upside = PR.flip.seconds;
    } else if (rule === "swell") {
      const p = PR.swell;
      if (Flight.rising(this.time) && this.fires(rule, p.most)) {
        const z = this.zest();
        this.vy = Math.max(this.vy, (p.lift + ref * p.liftRef) * z);
        this.vx += (p.push + ref * p.ref) * z;
      }
    } else if (rule === "bubbles") {
      const p = PR.bubbles;
      if (this.vy < p.lift && this.fires(rule, p.most)) this.vy = p.lift + ref * p.ref;
    } else if (rule === "rift") {
      if (this.counts(rule) % PR.rift.every === 0 && this.fires(rule, PR.rift.most))
        this.fx.warp = PR.rift.seconds;
    } else if (rule === "slick" && this.vy < P.minBounceSpeed && this.fires(rule, 3))
      this.glide = PR.slick.glide;
  }

  /** Event launchers are already limited in number, so they don't wear the others out. */
  private get fresh(): number {
    return 1 / (1 + this.boosts * PB.fade * 0.5);
  }
  private zest(): number {
    return 1 / (1 + this.boosts++ * PB.fade);
  }

  private powerBounce(impact: number): void {
    const last = this.charges === 1 && this.skill("clutch", 1);
    this.charges--;
    this.powerBounces++;
    const z =
      this.zest() *
      (last ? SK.clutch : 1) *
      (this.event === "supercharged" ? ER.supercharged.power : 1);
    this.vy = Math.max(9, impact * lerp(0.74, PB.restitution, Math.min(1.15, z)));
    this.vx = this.vx * (1 + 0.04 * z) + (2 + this.ref * 0.03) * z;
    if (this.sweet) {
      this.sweetBounces++;
      this.vx *= 1 + PB.sweetSpeed;
      if (this.launch.crit && this.skill("critChain", SK.critChain)) this.charge();
    }
    this.airborne();
    this.addCombo(this.sweet ? 3 : 2);
    if (this.knows("shockwave") && this.clear(SK.shockwave.most))
      this.events.push({ t: "skill", id: "shockwave" });
  }
  /** Breaks up to `most` things just ahead. Returns how many. */
  private clear(most: number): number {
    let n = 0;
    for (const o of this.objects) {
      const role = objectDef(o.id).role;
      if (o.hit || o.id === "fence" || (role !== "smash" && role !== "block")) continue;
      if (o.x < this.x - 2 || o.x > this.x + SK.shockwave.reach || o.y > 14) continue;
      n++;
      this.shatter(o);
      if (n >= most) break;
    }
    return n;
  }

  /** Breaks something from a distance. */
  private shatter(o: WorldObject): void {
    o.hit = o.gone = true;
    this.touched[o.id] = (this.touched[o.id] ?? 0) + 1;
    this.interactions++;
    this.smashed();
    const { x, y, z, id, biome } = o;
    const { label } = objectDef(id);
    this.events.push({ t: "touch", id, x, y, z, label, good: true, smashed: true, biome });
  }
  private smashed(): void {
    this.smashes++;
    this.addCombo(1);
    if (this.under("rotten") && this.fires("rotten", PR.rotten.most, false))
      this.vx += PR.rotten.push + this.ref * PR.rotten.ref;
    if (this.under("resonance")) {
      const n = Math.min(PR.resonance.most, this.counts("resonance"));
      if (this.fires("resonance", PR.resonance.most * 2, n === 3 || n === PR.resonance.most))
        this.vx += (PR.resonance.push + this.ref * PR.resonance.ref) * (n / 2);
    }
    if (this.smashes % SK.chain.every === 0 && this.skill("chain", SK.chain.most)) this.charge();
  }

  private addCombo(n: number): void {
    const before = Math.floor(this.combo / PB.comboPerRefill);
    this.combo += n;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.events.push({ t: "combo", count: this.combo });
    const ten = SK.goldenCombo.every;
    if (
      Math.floor(this.combo / ten) > Math.floor((this.combo - n) / ten) &&
      this.skill("goldenCombo", SK.goldenCombo.most)
    ) {
      this.gems++;
      this.coinFt = Math.max(this.coinFt, this.feet);
    }
    if (this.combo >= SK.overdrive.at && this.skill("overdrive", 1))
      this.burn = SK.overdrive.seconds;
    if (Math.floor(this.combo / PB.comboPerRefill) > before && this.charges < PB.maxCharges) {
      this.charges++;
      this.events.push({ t: "charge" });
    }
  }

  // -------------------------------------------------------------- collisions

  /** Swept sphere against boxes: the whole path this step is tested, so speed cannot tunnel. */
  private collide(px: number, py: number, pz: number, dt: number): void {
    const dx = this.x - px;
    const dy = this.y - py;
    const dz = this.z - pz;
    const magnet = this.fx.magnet > 0;
    const sense = this.knows("treasure");
    for (const o of this.objects) {
      o.born += dt;
      o.x += o.vx * dt;
      if (o.hit) continue;
      const far = o.x - px;
      if (far > 45 || far < -45) continue;
      const d = objectDef(o.id);
      if (d.role === "patch") continue;
      if (d.role === "pickup" && (magnet || sense)) {
        const rx = this.x - o.x;
        const ry = this.y - o.y;
        const rz = this.z - o.z;
        if (Math.hypot(rx, ry, rz) < (magnet ? 34 : o.id === "orb" ? 0 : SK.treasure)) {
          const pull = 1 - Math.exp(-14 * dt);
          o.x += rx * pull + this.vx * dt;
          o.y += ry * pull;
          o.z += rz * pull;
        }
      }
      const reach = P.ballRadius + (d.role === "pickup" ? 1.5 : 0.1);
      // Nearly everything is nowhere near. Reject it on one axis before the full test.
      const hx = d.hx + reach;
      if (o.x - hx > (dx > 0 ? px + dx : px) || o.x + hx < (dx > 0 ? px : px + dx)) continue;
      if (sweep(px, py, pz, dx, dy, dz, o, hx, d.hy + reach, d.hz + reach)) this.touch(o);
      if (this.done) return;
    }
  }

  private touch(o: WorldObject): void {
    const d = objectDef(o.id);
    // World boosts strengthen the part of each push that grows with the hit.
    const chain =
      d.role === "launch" && this.under("arcade")
        ? 1 + Math.min(PR.arcade.most, this.counts("arcade") - 1) * PR.arcade.step
        : 1;
    const r = this.ref * (1 + this.stats.env) * chain;
    if (chain > 1 && this.tally.arcade === PR.arcade.most + 1) this.fires("arcade", 1);
    let smashed = false;
    let good = true;
    if (this.fx.ghost > 0 && d.role === "block") return;
    o.hit = true;
    this.touched[o.id] = (this.touched[o.id] ?? 0) + 1;
    if (o.tier) {
      o.gone = true;
      this.packs.push(o.tier);
      this.events.push({ t: "pack", tier: o.tier, x: o.x, y: o.y, z: o.z });
      return;
    }
    const twice =
      d.role === "block" &&
      this.form("quantum") === 2 &&
      this.spent.has("quantum") &&
      !this.tunneled;
    if (twice) {
      this.tunneled = true;
      this.events.push({ t: "unique", id: "quantum" });
    }
    if (twice || (d.role === "block" && this.once("quantum"))) {
      this.vx *= this.power("quantum");
      return;
    }

    if (d.role === "pickup") {
      if (o.id === "orb") {
        const first = this.rng.pick(FREE_ORBS);
        this.trigger(first, true);
        if (this.knows("doubleOrb"))
          this.trigger(FREE_ORBS[(FREE_ORBS.indexOf(first) + 1) % FREE_ORBS.length], true);
      } else {
        const worth = o.id === "gem" ? 8 : 1;
        if (o.id === "gem") this.gems += this.skill("motherlode", 1) ? 1 + SK.motherlode : 1;
        else {
          this.coins++;
          if (this.coins % SK.collector.coins === 0 && this.skill("collector", SK.collector.most))
            this.charge();
        }
        this.coinFt = Math.max(this.coinFt, feetAt(o.x));
        if (worth > 1) this.addCombo(1);
      }
    } else if (d.role === "zone") {
      this.by = "stunt";
      this.airborne();
      if (o.id === "windTunnel") {
        const z = this.zest();
        this.vx += (6 + r * 0.08) * z;
        this.vy = Math.max(this.vy, 0) + (8 + r * 0.05) * z;
      } else if (o.id === "portal")
        this.fx.warp = this.event === "portal" ? ER.portal.time : PR.rift.seconds;
      else if (o.id === "bubble") {
        this.fx.gravity = Math.max(this.fx.gravity, 1.3);
        this.vy = Math.max(this.vy, 7 + r * 0.03);
      } else this.fx.gravity = Math.max(this.fx.gravity, 3);
      this.addCombo(1);
    } else if (d.role === "launch") {
      this.by = "stunt";
      this.airborne();
      const up = Math.abs(this.vy);
      const z = this.zest();
      const bounce = up * lerp(0.62, 0.98, z);
      switch (o.id) {
        case "trampoline":
        case "cloudTramp":
          this.vy = Math.max(10 + (9 + r * 0.08) * z, bounce);
          this.vx += (2 + r * 0.03) * z;
          break;
        case "boostPad":
          this.vx += 3 + (5 + r * 0.14) * z;
          this.vy = Math.max(8, bounce * 0.7);
          break;
        case "speedRing":
          this.vx += 2 + (5 + r * 0.11) * z;
          this.vy = Math.max(this.vy * 0.5, 3 + r * 0.02);
          break;
        case "barrel":
          smashed = true;
          this.vx += 2 + (5 + r * 0.1) * z;
          this.vy = Math.max(11 + (10 + r * 0.1) * z, bounce);
          break;
        // Straight up, and not much further on.
        case "vent":
        case "geyser":
        case "piston":
        case "waterspout": {
          // A piston is only as good as its timing.
          const stroke =
            o.id === "piston" ? 0.75 + 0.5 * Math.abs(Math.sin(this.time * 2 + o.spin)) : 1;
          this.vy = Math.max((14 + (10 + r * 0.11) * z) * stroke, bounce);
          this.vx += (1 + r * 0.02) * z;
          break;
        }
        // Forward, like a boost pad that isn't on the ground.
        case "sail":
        case "lens":
        case "vineNet":
          this.vx += 2 + (5 + r * 0.12) * z;
          this.vy = Math.max(this.vy * 0.5, 5 + r * 0.025);
          break;
        case "cog": {
          // Teeth throw it high or long, depending on where they are.
          const high = Math.sin(this.time * 2.2 + o.spin) > 0;
          this.vy = Math.max(8 + (high ? 13 + r * 0.1 : 4 + r * 0.03) * z, bounce * 0.8);
          this.vx += (high ? 1 + r * 0.02 : 5 + r * 0.12) * z;
          break;
        }
        case "prism":
          // Falling speed leaves as forward speed.
          smashed = true;
          this.vx += (2 + r * 0.05 + up * 0.35) * z;
          this.vy = Math.max(9 + r * 0.03, bounce * 0.5);
          break;
        case "flipPad":
          this.vy = Math.max(9 + (5 + r * 0.04) * z, bounce * 0.8);
          this.vx += (2 + r * 0.04) * z;
          this.upside = PR.flip.seconds * 1.2;
          break;
        case "bell": {
          const n = Math.min(4, this.touched.bell ?? 1);
          this.vy = Math.max(9 + (7 + r * 0.06) * z * (0.8 + n * 0.2), bounce);
          this.vx += (2 + r * 0.04) * z * (0.8 + n * 0.2);
          break;
        }
        case "ramp":
          this.vy = Math.max(8 + Math.min(this.vx * 0.36, 45) * z, bounce);
          break;
        default:
          this.vy = Math.max(8 + (7 + r * 0.06) * z, bounce);
          this.vx += (3 + r * 0.05) * z;
          smashed = o.id === "satellite";
          if (this.event === "ufo" && o.id === "ufo")
            this.vx += (ER.ufo.push + r * ER.ufo.pushRef) * this.fresh;
      }
      if (this.knows("slipstream")) this.still = SK.slipstream.seconds;
      this.kinds.add(o.id);
      if (this.kinds.size >= SK.grandSlam.kinds && this.skill("grandSlam", 1)) {
        this.vx += SK.grandSlam.push + this.ref * SK.grandSlam.ref;
        this.vy = Math.max(this.vy, 0) + SK.grandSlam.lift + this.ref * 0.04;
      }
      this.addCombo(1);
      this.direct();
    } else if (d.role === "block" && (this.under("rotten") || this.skill("wrecker", SK.wrecker))) {
      this.shatter(o);
      return;
    } else {
      // A big enough hit barely notices what it breaks. Nothing ever turns the ball around.
      const heft = clamp(this.vx / 160, 0, 0.6);
      const was = this.vx;
      const heavyBall = d.role === "smash" && this.knows("heavyImpact");
      const keep = heavyBall ? 1 : 1 - (1 - (d.keep ?? 1)) * (1 - this.stats.tough);
      this.vx *= keep + (1 - keep) * heft;
      smashed = d.role === "smash" || this.vx > 26;
      if (o.id === "fence" && this.vx < 9) {
        // Too slow to break the wall: drop at its foot. Clearing it is the first real goal.
        this.vx *= 0.25;
        this.x = o.x - d.hx - P.ballRadius - 0.15;
        smashed = false;
        good = false;
        o.hit = this.vx < P.stopSpeed;
      } else if (d.role === "smash") {
        this.smashed();
        if (this.skill("heavyImpact", SK.heavyImpact.most))
          this.vx += SK.heavyImpact.push + this.ref * SK.heavyImpact.ref;
        if (this.vy < 0 && !this.rolling) this.vy *= 0.8;
        if (this.event === "meteor" && o.id === "asteroid") {
          const m = ER.meteor;
          const z = this.fresh;
          this.by = "stunt";
          this.airborne();
          this.vx += (m.push + r * m.pushRef) * z;
          this.vy = Math.max(this.vy, (m.lift + r * m.liftRef) * z);
          this.direct();
        }
      } else {
        good = false;
        this.airborne();
        this.vy = Math.max(5, Math.abs(this.vy) * 0.55);
        if (this.knows("recovery")) {
          this.vx += (was - this.vx) * SK.recovery;
          this.skill("recovery", 99);
        } else if (this.combo > 0) {
          this.events.push({ t: "comboBreak", count: this.combo });
          this.combo = Math.floor(this.combo / 2);
        }
      }
    }
    o.gone = smashed || d.role === "pickup";
    if (good && d.role !== "pickup") this.interactions++;
    this.events.push({
      t: "touch",
      id: o.id,
      x: o.x,
      y: o.y,
      z: o.z,
      label: d.label,
      good,
      smashed,
      biome: o.biome,
    });
  }

  // ---------------------------------------------------------------- spawning

  private add(id: ObjectId, x: number, y: number | null, z: number): WorldObject {
    const d = objectDef(id);
    const o: WorldObject = {
      uid: this.uid++,
      id,
      x,
      z,
      y: y ?? groundY(x, z) + d.hy,
      vx: d.speed ? (z < 0 ? -d.speed : d.speed) : 0,
      hit: false,
      gone: false,
      born: 0,
      biome: biomeIndexAt(x),
      spin: id === "pack" ? 0 : this.rng.range(0, Math.PI * 2),
    };
    this.objects.push(o);
    return o;
  }

  /** A weight table with this mode's favourites turned up. Never adds what a place doesn't have. */
  private favour(table: Partial<Record<ObjectId, number>>): Partial<Record<ObjectId, number>> {
    const out = { ...table };
    for (const k of Object.keys(this.rules.bias ?? {}) as ObjectId[])
      if (out[k]) out[k] = out[k]! * this.rules.bias![k]!;
    return out;
  }

  private spawnAhead(): void {
    const here = Math.floor(this.x / CHUNK);
    if (this.nextChunk > here + AHEAD) return;
    // Retire what is behind the camera.
    const cut = this.x - 40;
    let w = 0;
    for (const o of this.objects) if (o.x > cut || o.id === "fence") this.objects[w++] = o;
    this.objects.length = w;
    while (this.nextChunk <= here + AHEAD) this.spawnChunk(this.nextChunk++);
  }

  private spawnChunk(i: number): void {
    const rng = new Rng(hash2(this.seed, i));
    const x0 = i * CHUNK;
    if (i === 1) this.add("fence", 92, null, 0);
    if (this.rules.empty) return;
    const bi = biomeIndexAt(x0 + CHUNK * 0.5);
    const b = ROUTE[bi];
    const luck = this.stats.luck;
    const table = this.favour(b.objects);
    for (const k of Object.keys(table) as ObjectId[]) {
      const role = objectDef(k).role;
      if (role === "launch") table[k] = table[k]! * (1 + luck * 1.6);
      if (role === "block" || role === "patch") table[k] = table[k]! * (1 - luck);
    }
    const slots = 3;
    for (let s = 0; s < slots; s++) {
      const x = x0 + ((s + rng.range(0.15, 0.85)) * CHUNK) / slots;
      const roll = rng.next();
      if (
        x < 34 ||
        Math.abs(x - 92) < 8 ||
        this.objects.some((o) => Math.abs(o.x - x) < 7 && o.y < 14)
      )
        continue;
      if (roll < 0.6) {
        const id = rng.weighted(table)!;
        const lane = objectDef(id).speed ? rng.pick([-3.4, 3.4]) : rng.range(-2.6, 2.6);
        this.add(id, x, null, lane);
      } else if (roll < 0.84) {
        const z = rng.range(-2, 2);
        for (let c = 0; c < 5; c++)
          this.add(
            "coin",
            x + c * 2.6,
            groundY(x + c * 2.6, z) + 1.3 + Math.sin((c / 4) * Math.PI) * 1.6,
            z,
          );
      }
    }
    if (rng.chance(0.3) && i > 1) {
      const id = rng.weighted(this.favour(b.air))!;
      this.add(id, x0 + rng.range(6, 42), rng.range(16, 95), rng.range(-3, 3));
    }
  }

  /**
   * The encounter director. After each launch or bounce it traces the new arc and seeds it with
   * things to hit, far enough ahead to appear on the horizon. Luck tilts the odds.
   */
  private direct(): void {
    if (this.rules.empty) return;
    const near = 100;
    let x = this.x;
    let y = this.y;
    let vx = this.vx;
    let vy = this.vy;
    const dt = 1 / 30;
    const g = this.gravity();
    const k = (P.drag * this.slip() * ROUTE[biomeIndexAt(x)].drag) / this.stats.aero;
    const path: [number, number][] = [];
    for (let i = 0; i < 700; i++) {
      const drag = k * Math.hypot(vx, vy) * dt;
      vx -= vx * drag;
      vy -= g * dt + vy * drag;
      const h = y - groundY(x, 0);
      if (h > P.softCeiling)
        vy -= (h - P.softCeiling) * P.softCeilingPull * dt * (g / P.gravity) * 2;
      x += vx * dt;
      y += vy * dt;
      if (y <= groundY(x, 0) + P.ballRadius) break;
      path.push([x, y]);
    }
    const rng = this.rng;
    const start = path.findIndex((p) => p[0] > this.x + near);
    // Closer than the rest, so a short hit gets its share of the event too.
    this.stage(
      path,
      path.findIndex((p) => p[0] > this.x + 45),
    );
    if (start < 0) return;
    this.placePack(path, start);
    const land = path[path.length - 1];
    const luck = this.stats.luck;

    // Something at the landing spot.
    const fate = rng.next();
    const [good, bad] = landing(ROUTE[biomeIndexAt(land[0])]);
    const table =
      fate < 0.4 + luck * 0.8
        ? good
        : fate < 0.4 + luck * 0.8 + 0.2 * (1 - luck)
          ? this.knows("lucky")
            ? null
            : bad
          : null;
    this.clearAround(land[0], 9);
    if (table && Math.abs(land[0] - 92) > 10)
      this.add(
        rng.weighted(this.favour(table))!,
        land[0] + rng.range(-1.5, 2.5),
        null,
        rng.range(-1, 1),
      );

    // Features along the way.
    const span = path.length - start;
    const air = this.favour(ROUTE[biomeIndexAt(land[0])].air);
    const count = Math.min(4, 1 + Math.floor(span / 45));
    for (let n = 0; n < count; n++) {
      const i = start + Math.floor(((n + rng.range(0.1, 0.8)) / count) * span);
      const p = path[Math.min(i, path.length - 1)];
      if (p[1] < 9) continue;
      const pick = rng.next();
      if (pick < 0.46) {
        const wobble = rng.chance(0.7) ? 0 : rng.range(-5, 5);
        const gap = Math.max(1, Math.round(4 / Math.max(1, this.vx * dt)));
        for (let c = 0; c < 9; c++) {
          const q = path[i + c * gap];
          if (q && q[1] > 3) this.add("coin", q[0], q[1] + wobble, 0);
        }
      } else if (pick < 0.54) this.add("gem", p[0], p[1] + rng.range(-2, 2), 0);
      else if (pick < 0.62) this.add("orb", p[0], p[1] + rng.range(-2, 2), 0);
      else if (pick < 0.7) this.add("windTunnel", p[0], p[1], 0);
      else if (pick < 0.76) this.add("lowGrav", p[0], p[1], 0);
      else if (pick < 0.9 + luck * 0.1) {
        const id = rng.weighted(air)!;
        const o = this.add(id, p[0], p[1] - rng.range(1, 7), rng.range(-1.5, 1.5));
        o.vx = 0;
      }
    }
  }

  /** Now and then a pack drifts onto the ball's path, so finding one never needs extra control. */
  private placePack(path: readonly [number, number][], start: number): void {
    const rng = this.packRng;
    if (
      this.rules.noPacks ||
      this.packsPlaced >= PICKUP.most ||
      !rng.chance(PICKUP.chance * (this.knows("scout") ? SK.scout : 1))
    )
      return;
    const p = path[start + Math.floor((path.length - start) * rng.range(0.1, 0.6))];
    if (!p || p[1] < 5) return;
    this.packsPlaced++;
    this.add("pack", p[0], p[1], 0).tier = PICKUPS[BIOMES[biomeIndexAt(p[0])].id];
  }

  /** World events put their own things on the ball's path, a limited number of them each hit. */
  private stage(path: readonly [number, number][], start: number): void {
    const e = this.event;
    if (e !== "meteor" && e !== "ufo" && e !== "jackpot" && e !== "portal") return;
    const rng = this.eventRng;
    if (start < 0) return;
    const { most } = ER[e];
    const span = path.length - start;
    const want = e === "portal" ? 1 : e === "jackpot" ? 3 : 2;
    for (let n = 0; n < want && this.staged < most; n++) {
      const p = path[start + Math.floor(((n + rng.range(0.15, 0.85)) / want) * span)];
      if (!p || p[1] < 7) continue;
      if (this.objects.some((o) => o.id === "portal")) continue;
      this.staged++;
      if (e === "meteor") this.add("asteroid", p[0], p[1] + rng.range(-1, 1), 0).vx = 0;
      else if (e === "ufo") this.add("ufo", p[0], p[1] - rng.range(0, 2), 0).vx = 0;
      else if (e === "jackpot") this.add("gem", p[0], p[1], 0);
      else this.add("portal", p[0], p[1], 0);
    }
  }

  private clearAround(x: number, r: number): void {
    let w = 0;
    for (const o of this.objects)
      if (
        Math.abs(o.x - x) > r ||
        o.id === "fence" ||
        o.id === "pack" ||
        o.id === "portal" ||
        o.y > 14
      )
        this.objects[w++] = o;
    this.objects.length = w;
  }

  /** Development only. */
  teleport(ft: number): void {
    this.x = xAtFeet(ft);
    this.y = groundY(this.x, 0) + 60;
    this.vx = Math.max(this.vx, 90);
    this.vy = 10;
    this.rolling = false;
    this.objects.length = 0;
    this.nextChunk = Math.floor(this.x / CHUNK);
    this.spawnAhead();
    this.direct();
  }
}
