import type { AbilityId } from "./config/abilities";
import { ABILITY } from "./config/abilities";
import { PHYSICS, POWER_BOUNCE, TIMING } from "./config/balance";
import { BIOMES, type Biome, ROUTE } from "./config/biomes";
import { PR, RULES } from "./config/places";
import { routeFor } from "./sim/yard";
import { uSwell } from "./render/world";
import { GEAR, UNIQUES } from "./config/cards";
import { EVENT, type EventId } from "./config/events";
import { STADIUM } from "./config/stadiums";
import { SK, SKILL, TREE } from "./config/skills";
import { PACK, PACK_COLORS, tierRank } from "./config/packs";
import { SURFACES, objectDef } from "./config/objects";
import { GameAudio } from "./audio/audio";
import { clamp, damp, lerp } from "./core/math";
import { Rng } from "./core/rng";
import { Engine } from "./render/engine";
import { WINDUP } from "./render/character";
import { biomeIndexAt, feetAt, mphAt } from "./sim/distance";
import { eventFor } from "./sim/events";
import { type Ghost, Recorder, type Track, ghostAt, readGhost } from "./sim/ghost";
import { Flight, type FlightEvent } from "./sim/flight";
import {
  type Launch,
  type Pitch,
  QUALITY,
  type Quality,
  choosePitch,
  classify,
  launchFor,
} from "./sim/hitting";
import { outfit } from "./sim/gear";
import { groundY } from "./sim/terrain";
import {
  type Plan,
  type Run,
  type SandboxSetup,
  SandboxRun,
  TargetRun,
  makeRun,
} from "./sim/modes";
import type { PlayerStats } from "./sim/stats";
import type { AttemptResult, Progress } from "./state/progress";
import { UI } from "./ui/ui";

export type Phase = "home" | "pitch" | "contact" | "flight" | "landed" | "results";

/** Where bat meets ball. */
const CONTACT = { x: 0.55, y: 1.0, z: 0 };
const RELEASE = { x: 17.55, y: 1.72, z: -0.26 };

/** The conductor: runs the phases, steps the simulation and passes its events to view, sound and UI. */
export class Game {
  phase: Phase = "home";
  flight: Flight | null = null;
  /** The run being played, or null in Classic. */
  run: Run | null = null;
  readonly audio = new GameAudio();
  readonly ui: UI;
  private readonly rng = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  private pitch: Pitch = choosePitch(this.rng, 0);
  private clock = 0;
  private time = 0;
  private last = 0;
  private acc = 0;
  private timeScale = 1;
  private slowMo: { t: number; hold: number; scale: number; out: number } | null = null;
  /** A critical hit waiting for its ink panels to finish. */
  private held: { hit: { launch: Launch; flight: Flight } | null; t: number } | null = null;
  private swung = false;
  private contactAt = 0;
  private quality: Quality = "miss";
  private error = 0;
  private missed = false;
  private from = { ...RELEASE };
  private topMph = 0;
  private result: AttemptResult | null = null;
  /** The world event for this hit. Classic only. */
  event: EventId | null = null;
  private recorder: Recorder | null = null;
  /** The record being flown against, and whether the ball has gone by it. */
  private rival: { saved: Ghost; track: Track; passed: boolean } | null = null;
  private landedFor = 0;
  /** The last Classic hit and what it chased, for the results screen. */
  path: { mine: Ghost; rival: Ghost | null } | null = null;
  private previous = { x: 0, y: 0, z: 0 };
  private subject = { x: 0, y: 1, z: 0, vx: 0, vy: 0, altitude: 0 };
  private ballScale = 0.12;
  private paused = false;
  private cueShown = false;
  /** Set by the debug panel only. */
  debug: {
    force?: Quality;
    crit?: boolean;
    launchScale?: number;
    freeze?: boolean;
    event?: EventId;
  } = {};

  /** The route made for the next Classic hit, so asking again costs nothing. */
  private way: { key: string; route: Biome[] } = { key: "", route: BIOMES };

  constructor(
    readonly engine: Engine,
    readonly progress: Progress,
    root: HTMLElement,
  ) {
    this.ui = new UI(root, this);
    this.dress();
    engine.setQuality(progress.data.settings.quality);
    this.applySettings();
    engine.rig.camera.position.set(3, 1.4, 1.6);
    window.addEventListener("pointerdown", (e) => this.onPointer(e), { passive: false });
    window.addEventListener("keydown", (e) => {
      if (e.repeat || (e.target as HTMLElement).closest?.("input,textarea,button,[role=dialog]"))
        return;
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        this.audio.unlock();
        if (this.phase === "home" && !this.ui.busy) this.play();
        else this.tap(e.timeStamp);
      }
    });
    document.addEventListener("visibilitychange", () => {
      this.audio.pause(document.hidden);
      this.last = 0;
      if (document.hidden) this.progress.commit();
    });
    window.addEventListener("pagehide", () => this.progress.commit());
    this.ui.home();
    requestAnimationFrame((t) => this.frame(t));
  }

  applySettings(): void {
    const s = this.progress.data.settings;
    this.audio.configure(s);
    this.engine.rig.reduced = s.reducedMotion;
    document.documentElement.classList.toggle("calm", s.reducedMotion);
  }
  setPaused(v: boolean): void {
    this.paused = v;
    this.last = 0;
  }
  buzz(pattern: number | number[]): void {
    if (this.progress.data.settings.haptics) navigator.vibrate?.(pattern);
  }

  // ------------------------------------------------------------------- phases

  home(): void {
    this.run = null;
    this.engine.targets.show([]);
    this.reset();
    this.phase = "home";
    this.engine.rig.set("home");
    this.dress();
    this.callEvent();
    this.ui.home();
  }
  /** What the next Classic hit will be like. The save decides, so asking twice changes nothing. */
  private callEvent(): void {
    this.event = this.run ? null : (this.debug.event ?? eventFor(this.progress.data));
    this.engine.event = this.event;
  }

  /** Clothes and ballpark, as saved. */
  dress(): void {
    const d = this.progress.data;
    // Never under a ball in the air. Modes always go the ordinary way, so scores compare.
    if (!this.flight) {
      if (this.run) this.engine.route(BIOMES);
      else {
        const key = `${d.world} ${d.world === "infinite" ? `${d.worldSeed} ${d.stats.attempts}` : ""}`;
        if (key !== this.way.key) this.way = { key, route: routeFor(d) };
        this.engine.route(this.way.route);
      }
    }
    const park = this.run?.plan.park ?? d.park;
    this.engine.visit(park);
    this.engine.dress(outfit(d));
    this.audio.venue = STADIUM[park].crowd;
  }

  private reset(): void {
    this.held = null;
    this.cutaway(false);
    this.flight = null;
    this.result = null;
    this.slowMo = null;
    this.timeScale = 1;
    this.engine.stadium.gateOpen = false;
    this.engine.batter.swing = -1;
    this.engine.batter.load = 0;
    this.engine.fx.resetTrail();
    this.engine.ball.ghost = false;
    this.engine.ghost.hide();
    this.recorder = null;
    this.rival = null;
    this.ballScale = 0.12;
    this.subject = { x: 0, y: 1, z: 0, vx: 0, vy: 0, altitude: 0 };
  }

  /** One Classic attempt. */
  play(): void {
    this.run = null;
    this.engine.targets.show([]);
    this.step();
  }
  startRun(plan: Plan): void {
    this.run = makeRun(plan);
    this.step();
  }
  startSandbox(setup: SandboxSetup): void {
    this.run = new SandboxRun(setup, this.progress.stats, this.rng.int(1, 2 ** 31));
    this.step();
  }
  private get stats(): PlayerStats {
    return this.run?.stats ?? this.progress.stats;
  }

  /** Back to the plate for the next pitch. */
  private step(): void {
    const far = this.subject.x > 60;
    const again = !!this.result || (this.run?.used ?? 0) > 0;
    this.reset();
    this.dress();
    this.engine.world.setSeed(this.progress.data.worldSeed);
    this.callEvent();
    const { ghost, settings } = this.progress.data;
    if (!this.run && ghost && settings.ghost) {
      const track = readGhost(ghost);
      if (track) this.rival = { saved: ghost, track, passed: false };
    }
    this.phase = "pitch";
    this.engine.rig.overhead = this.run instanceof TargetRun;
    // Coming back from miles away, start behind the plate rather than sweeping across the world.
    if (far) this.engine.rig.set("home");
    this.engine.rig.set("pitch");
    this.newPitch();
    // Back at the plate from the results, there is nothing to walk up to.
    if (again) this.clock = -0.1;

    if (this.run instanceof TargetRun) this.engine.targets.show(this.run.targets);
    this.ui.pitch(this.pitch);
    if (this.event) this.ui.event(EVENT[this.event]);
    if (!again && (!this.run || this.run.plan.park)) this.walkUp();
  }

  /** The batter is announced, in the way each ballpark does it. */
  private walkUp(): void {
    const { tune, confetti, id, name } = STADIUM[this.engine.stadium.def.id];
    if (id === "field") return;
    this.audio.chime(tune, 0.09, 0.1);
    this.ui.arrive(name);
    this.engine.stadium.excitement = 0.8;
    this.audio.crowd(0.35);
    if (confetti)
      for (const z of [-7, 7])
        this.engine.fx.burst(16, 3, z, {
          n: 26,
          color: confetti,
          speed: 9,
          size: 0.22,
          gravity: 5,
        });
  }

  private newPitch(): void {
    this.pitch = this.run?.pitch() ?? choosePitch(this.rng, this.progress.data.bestFt);
    this.clock = -0.35;
    this.swung = this.missed = false;
    this.engine.batter.swing = -1;
  }

  private get idealTap(): number {
    return WINDUP + this.pitch.flight - TIMING.swingLead;
  }

  private onPointer(e: PointerEvent): void {
    this.audio.unlock();
    if (
      (e.target as HTMLElement).closest(
        "button,input,textarea,select,label,.panel,.sheet,.sheet-over,.opening,.debug,a",
      )
    )
      return;
    e.preventDefault();
    this.tap(e.timeStamp);
  }

  tap(stamp: number): void {
    if (this.paused) return;
    if (this.held) {
      // A deliberate tap skips the panels. A bounce from the swing itself does not.
      if (this.held.t > 0.2) this.release();
      return;
    }
    if (this.phase === "pitch") {
      // Judge the tap when the finger landed, not when the next frame happens to start.
      const late = this.last ? clamp((stamp - this.last) / 1000, -0.05, 0.05) : 0;
      this.swing(this.clock + late);
    } else if (this.phase === "flight" && this.flight) {
      if ((this.run ? this.run.tap(this.flight) : this.flight.tap()) === "power") this.buzz(12);
    } else if (this.phase === "landed" && this.landedFor > 0.25) this.advance();
  }

  private swing(at: number): void {
    if (this.swung || at < WINDUP + 0.12) return;
    this.swung = true;
    this.audio.swing();
    this.engine.batter.swing = 0;
    this.error = at - this.idealTap;
    this.quality = this.debug.force ?? classify(this.error, this.stats.precision);
    this.ui.timing(this.error, this.quality);
    if (this.quality === "miss") {
      this.missed = true;
      return;
    }
    this.contactAt = this.clock + TIMING.swingLead;
    this.from = this.pitchPosition(this.clock);
    this.phase = "contact";
  }

  private whiff(): void {
    if (this.run) {
      // Letting one go by is free. Swinging through it uses up the swing.
      if (this.swung) {
        const s = this.run.settle(null);
        this.audio.strike();
        this.audio.aww();
        this.ui.strike(`${this.error < 0 ? "Too early" : "Too late"}`);
        if (this.run.over) return this.finishRun();
        if (this.run instanceof TargetRun) this.engine.targets.show(this.run.targets);
        this.ui.runs.strip(s);
      } else this.ui.strike("Tap to swing");
      this.newPitch();
      this.clock = -0.9;
      return;
    }
    this.progress.recordMiss(this.swung);
    this.audio.strike();
    if (this.swung) this.audio.aww();
    this.ui.strike(this.swung ? (this.error < 0 ? "Too early" : "Too late") : "Tap to swing");
    this.newPitch();
    this.clock = -0.9;
  }

  private connect(): void {
    const p = this.progress;
    const { run, stats } = this;
    const launch =
      run?.launch(this.quality, this.error) ?? launchFor(this.quality, this.error, stats, this.rng);
    if (this.debug.crit) launch.crit = true;
    if (this.debug.launchScale) launch.speed *= this.debug.launchScale;
    const f =
      run?.flight(launch) ??
      new Flight(launch, stats, this.rng.int(1, 2 ** 31), p.data.loadout, { event: this.event });
    if (f.x < 1) {
      f.x = CONTACT.x;
      f.y = CONTACT.y;
    }
    const { impactFrames, reducedMotion } = p.data.settings;
    const metal = GEAR[outfit(p.data).bat].look.kind !== "wood";
    if (launch.crit) {
      this.audio.criticalCrack(metal);
      this.buzz([45, 35, 20]);
    } else this.audio.crack(this.quality, metal);
    if (launch.crit && impactFrames && !reducedMotion) {
      // Time stops on the crack. The hit itself lands when the last panel clears.
      // A late frame can leave the swing short, so put the bat exactly on the ball.
      this.engine.batter.swing = TIMING.swingLead;
      this.held = { hit: { launch, flight: f }, t: 0 };
      const big = this.quality === "perfect" || this.quality === "legendary";
      this.engine.impact.start(big ? "full" : "quick");
      this.cutaway(true);
    } else this.fire(launch, f);
  }

  private cutaway(on: boolean): void {
    if (!on) this.engine.impact.stop();
    document.getElementById("app")?.classList.toggle("cut", on);
    this.audio.hush(on);
  }

  private release(): void {
    const h = this.held;
    if (!h) return;
    this.held = null;
    this.cutaway(false);
    if (h.hit) this.fire(h.hit.launch, h.hit.flight);
    else {
      this.engine.batter.swing = -1;
      this.audio.payoff("great", true);
    }
  }

  /** Plays the critical-hit panels from the settings screen. */
  previewCritical(): void {
    if (this.phase !== "home" || this.held) return;
    this.engine.batter.swing = TIMING.swingLead;
    this.engine.ball.group.position.set(CONTACT.x, CONTACT.y, CONTACT.z);
    this.engine.ball.group.scale.setScalar(0.125);
    this.audio.criticalCrack(GEAR[outfit(this.progress.data).bat].look.kind !== "wood");
    this.buzz([45, 35, 20]);
    this.held = { hit: null, t: 0 };
    this.engine.impact.start("full");
    this.cutaway(true);
  }

  /** The ball leaves the bat. */
  private fire(launch: Launch, f: Flight): void {
    const p = this.progress;
    this.flight = f;
    this.previous = { x: f.x, y: f.y, z: f.z };
    this.recorder = this.run ? null : new Recorder();
    this.recorder?.sample(f);
    this.topMph = 0;
    this.acc = 0;
    this.cueShown = false;
    this.phase = "flight";
    const q = QUALITY[this.quality];
    const { fx, rig, stadium } = this.engine;
    this.audio.payoff(this.quality, launch.crit);
    const tint = Number("0x" + q.color.slice(1));
    const great = this.quality === "great";
    const big = this.quality === "perfect" || this.quality === "legendary";
    const calm = p.data.settings.reducedMotion;
    fx.resetTrail();
    fx.burst(f.x, f.y, f.z, {
      n: big ? 46 : great ? 26 : 12,
      color: big ? [0xffffff, tint, 0xffe08a] : 0xffffff,
      speed: big ? 13 : 7,
      size: big ? 0.2 : 0.12,
      life: big ? 0.8 : 0.45,
      gravity: 5,
      carry: 0,
    });
    if (this.quality !== "poor")
      fx.flourish(this.engine.hitLook, f.x, f.y, f.z, big ? 1 : great ? 0.6 : 0.25);
    if (big) {
      fx.shockwave(f.x, f.y, f.z, this.quality === "legendary" ? 7 : 4.5, tint, false, 0.6);
      fx.shockwave(f.x, 0.08, f.z, this.quality === "legendary" ? 11 : 6, 0xffffff, true, 0.7);
      this.slowMo = {
        t: 0,
        hold: 0.09,
        scale: 0.08,
        out: this.quality === "legendary" ? 0.95 : 0.6,
      };
      if (!calm) rig.set("impact");
      rig.shake(this.quality === "legendary" ? 0.7 : 0.45);
      this.buzz(this.quality === "legendary" ? [30, 30, 80] : [40]);
      stadium.excitement = 1;
      this.audio.crowd(1);
      if (this.quality === "legendary") this.ui.flash(q.color);
    } else {
      if (great) this.slowMo = { t: 0, hold: 0.05, scale: 0.25, out: 0.25 };
      rig.set("follow", this.subjectOf(f));
      rig.shake(great ? 0.25 : 0.1);
      this.buzz(great ? 25 : 12);
      stadium.excitement = great ? 0.7 : 0.25;
      this.audio.crowd(great ? 0.6 : 0.2);
    }
    this.ui.contact(this.quality, launch.crit);
    this.ui.flight(f);
    if (launch.crit)
      fx.burst(f.x, f.y, f.z, {
        n: 26,
        color: [0xff3f7f, 0xffd24a],
        speed: 18,
        size: 0.16,
        gravity: 0,
      });
  }

  private land(): void {
    const f = this.flight!;
    this.phase = "landed";
    this.landedFor = 0;
    this.engine.rig.set("end", this.subject);
    if (this.run) {
      const s = this.run.settle(f);
      this.ui.runs.landed(s);
      this.audio.crowd(s.tone === "great" ? 1 : s.tone === "good" ? 0.6 : 0.15);
      if (s.tone === "great") {
        this.audio.chime([79, 83, 86, 91], 0.06);
        this.buzz([20, 30, 40]);
        this.engine.fx.burst(f.x, f.y + 1, f.z, {
          n: 50,
          color: [0xffd24a, 0xffffff, 0xe8452c],
          speed: 9,
          up: 10,
          size: 0.28,
          life: 1.2,
          gravity: 9,
          carry: 0,
        });
      } else if (s.tone === "good") this.audio.chime([79, 86], 0.06);
      return;
    }
    const mine = this.recorder!.finish(f, this.event);
    this.result = this.progress.settle(f, this.pitch, this.topMph, mine);
    this.path = { mine, rival: this.rival?.saved ?? null };
    this.ui.landed(this.result);
    if (this.result.record && this.result.previousBest > 0) {
      this.audio.record();
      this.engine.fx.burst(f.x, f.y + 1.5, f.z, {
        n: 90,
        color: [0xffd24a, 0xe8452c, 0x2f7fd6, 0xffffff, 0x3fae6a],
        speed: 9,
        up: 13,
        size: 0.3,
        life: 2,
        gravity: 9,
        carry: 0,
      });
      this.buzz([20, 40, 20, 40, 60]);
    } else this.audio.crowd(0.5);
  }

  /** After the ball stops: on to the results, or the next swing of a run. */
  private advance(): void {
    if (!this.run) this.showResults();
    else if (this.run.over) this.finishRun();
    else this.step();
  }
  private finishRun(): void {
    const run = this.run!;
    const r = this.progress.settleRun(run);
    this.phase = "results";
    this.audio.crowd(r.stars ? 1 : 0.4);
    if (r.record || r.newStars) this.audio.record();
    this.ui.runs.results(run, r);
    this.ui.promoteSoon();
  }

  private showResults(): void {
    if (this.phase !== "landed" || !this.result) return;
    this.phase = "results";
    this.ui.results(this.result, this.flight!);
  }

  useAbility(id: AbilityId): void {
    if (this.phase === "flight" && this.flight?.use(id)) this.buzz(20);
    else this.audio.deny();
  }

  // -------------------------------------------------------------------- frame

  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const ms = this.last ? now - this.last : 16;
    this.last = now;
    const real = this.paused ? 0 : Math.min(0.05, ms / 1000);
    if (this.held) {
      this.held.t += real;
      if (!this.engine.impact.update(real)) this.release();
    }
    this.time += real;
    // Saved along with whatever happens next.
    this.progress.data.stats.seconds += real;
    let scale = 1;
    if (this.slowMo) {
      const s = this.slowMo;
      s.t += real;
      if (s.t < s.hold) scale = 0.02;
      else if (s.t < s.hold + s.out * 0.55) scale = s.scale;
      else
        scale = lerp(s.scale, 1, clamp((s.t - s.hold - s.out * 0.55) / (s.out * 0.45), 0, 1) ** 2);
      if (s.t > s.hold + s.out * 0.5 && this.engine.rig.mode === "impact" && this.flight)
        this.engine.rig.set("follow", this.subject);
      if (s.t > s.hold + s.out) this.slowMo = null;
    }
    // Never slower than about half, so it reads as focus and not as a stall.
    if (this.phase === "flight" && this.flight?.focused) scale *= SK.focus.slow;
    this.timeScale = scale;
    // The sea rises and falls on the same clock the flight uses to judge a landing.
    uSwell.value = -Math.cos((this.flight?.time ?? this.time) * PR.swell.pace);
    const dt = real * scale;
    this.update(dt, real);
    const f = this.flight;
    const ball = f && !f.done ? { ...this.subject } : null;
    const biome = ROUTE[biomeIndexAt(this.subject.x)];
    this.engine.fx.update(
      dt,
      real,
      this.engine.rig.camera,
      ball,
      this.engine.trailLook,
      0.62,
      biome,
    );
    this.audio.air(
      f && !f.done ? Math.hypot(f.vx, f.vy) * scale : 0,
      biome,
      this.phase === "flight",
    );
    const batting = this.phase === "pitch" || (!!this.run && this.phase === "landed");
    const flying = this.phase === "contact" || this.phase === "flight";
    this.audio.scene(
      this.ui.theme ?? (flying ? "flight" : batting ? "batting" : "ballpark"),
      biome,
      f && !f.done ? Math.hypot(f.vx, f.vy) : 0,
      f?.combo ?? 0,
    );
    this.engine.render(
      ms,
      this.time,
      this.subject.x,
      f ? Math.max(groundY(this.subject.x, 0), this.subject.y - 24) : 0,
    );
    this.ui.frame(real);
  }

  private pitchPosition(clock: number): { x: number; y: number; z: number } {
    const u = (clock - WINDUP) / this.pitch.flight;
    const bend = Math.sin(Math.PI * clamp(u, 0, 1));
    return {
      x: lerp(RELEASE.x, CONTACT.x, u),
      y: lerp(RELEASE.y, CONTACT.y, u) + bend * (0.22 + this.pitch.bend * 0.55),
      z: lerp(RELEASE.z, CONTACT.z, u) + bend * this.pitch.bend * -0.75,
    };
  }

  private subjectOf(f: Flight) {
    return { x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, altitude: f.altitude };
  }

  private update(dt: number, real: number): void {
    const { engine, ui } = this;
    const { batter, pitcher, ball, rig } = engine;
    const show = (x: number, y: number, z: number, r: number) => {
      ball.group.visible = true;
      ball.group.position.set(x, y, z);
      ball.group.scale.setScalar(r);
    };
    ball.cue.visible = ball.target.visible = false;

    if (this.phase === "home") {
      ball.group.visible = ball.shadow.visible = false;
      pitcher.update(-1, this.time);
      batter.load = 0;
    } else if (this.phase === "pitch" || this.phase === "contact") {
      const before = this.clock;
      if (!this.held) this.clock += real;
      pitcher.update(this.clock, this.time);
      batter.load = clamp((this.clock - 0.35) / 0.6, 0, 1);
      if (before < WINDUP && this.clock >= WINDUP) this.audio.pitch();
      let p = this.pitchPosition(this.clock);
      if (this.phase === "contact") {
        const t = clamp(1 - (this.contactAt - this.clock) / TIMING.swingLead, 0, 1);
        p = {
          x: lerp(this.from.x, CONTACT.x, t),
          y: lerp(this.from.y, CONTACT.y, t),
          z: lerp(this.from.z, CONTACT.z, t),
        };
      }
      if (this.clock >= WINDUP) show(p.x, p.y, p.z, 0.125);
      else {
        const h = pitcher.group.localToWorld(ball.group.position.set(0.06, 1.2, 0.26));
        show(h.x, h.y, h.z, 0.1);
        ball.group.visible = this.clock > 0.8;
      }
      ball.spin(20, real);
      ball.shadow.visible = this.clock >= WINDUP;
      ball.shadow.position.set(p.x, 0.07, p.z);
      ball.shadow.scale.setScalar(0.14);
      ball.shadow.material.opacity = 0.35;
      const lead = this.idealTap - this.clock;
      ui.timingRing(
        this.phase === "pitch" && !this.swung && this.clock > WINDUP ? lead : null,
        this.pitch.flight,
        this.project(CONTACT.x, CONTACT.y, CONTACT.z),
      );
      if (this.phase === "contact" && this.clock >= this.contactAt && !this.held) this.connect();
      else if (this.phase === "pitch" && this.clock > WINDUP + this.pitch.flight + 0.3)
        this.whiff();
    } else if (this.flight) {
      ui.timingRing(null, 1, null);
      this.fly(this.flight, dt, real, show);
    }
    batter.update(
      this.time,
      this.held ? 0 : this.phase === "flight" ? Math.max(dt, real * 0.25) : real,
      TIMING.swingLead,
    );
    engine.stadium.update(this.time, real);
    engine.objects.update(this.flight?.objects ?? [], this.time, dt);
    rig.update(real, this.time, this.subject);
  }

  private fly(
    f: Flight,
    dt: number,
    real: number,
    show: (x: number, y: number, z: number, r: number) => void,
  ): void {
    const { ball } = this.engine;
    if (this.phase === "flight" && !this.debug.freeze) {
      this.acc += dt;
      while (this.acc >= PHYSICS.fixedDt && !f.done) {
        this.previous = { x: f.x, y: f.y, z: f.z };
        f.step(PHYSICS.fixedDt);
        this.run?.tick(f);
        this.recorder?.sample(f);
        this.acc -= PHYSICS.fixedDt;
      }
      for (const e of f.events) {
        this.recorder?.mark(e);
        this.react(e, f);
      }
      f.events.length = 0;
    }
    // Draw between the last two physics steps, so motion is smooth at any refresh rate.
    const k = f.done ? 1 : clamp(this.acc / PHYSICS.fixedDt, 0, 1);
    const s = this.subject;
    s.x = lerp(this.previous.x, f.x, k);
    s.y = lerp(this.previous.y, f.y, k);
    s.z = lerp(this.previous.z, f.z, k);
    s.vx = f.vx;
    s.vy = f.vy;
    s.altitude = f.altitude;
    this.ballScale = lerp(
      this.ballScale,
      0.66,
      damp(this.engine.rig.mode === "impact" ? 0.4 : 5, dt),
    );
    show(s.x, s.y + Math.max(0, this.ballScale - PHYSICS.ballRadius), s.z, this.ballScale);
    ball.spin(f.rolling ? f.vx / 0.55 : 9 + f.speed * 0.12, dt);
    this.chase(f);
    const g = groundY(s.x, s.z);
    ball.shadow.visible = true;
    ball.shadow.position.set(s.x, g + 0.09, s.z);
    const spread = this.ballScale * (1 + clamp(s.altitude / 40, 0, 1.6));
    ball.shadow.scale.setScalar(spread);
    ball.shadow.material.opacity = 0.42 * clamp(1 - s.altitude / 90, 0.12, 1);

    if (this.run instanceof TargetRun && this.phase === "flight" && !f.dived && f.time > 0.15) {
      // Where the ball would come down if you tapped now.
      const x = f.diveX();
      ball.target.visible = true;
      ball.target.position.set(x, groundY(x, 0) + 0.2, f.z);
      ball.target.scale.setScalar(3);
      ball.target.material.color.set(0xffd24a);
    }
    if (this.run instanceof TargetRun) this.engine.targets.slide(f.time);
    const charged = f.charges > 0 && !f.rolling && !f.done;
    const t = f.timeToGround();
    if (charged && t < 0.9 && f.vy < 6 && this.phase === "flight") {
      // Closing ring at the landing spot: tap as it meets the gold one.
      const x = f.x + f.vx * t;
      const y = groundY(x, f.z) + 0.12;
      const ready = t <= POWER_BOUNCE.window;
      ball.target.visible = ball.cue.visible = true;
      ball.target.position.set(x, y, f.z);
      ball.target.scale.setScalar(2);
      ball.target.material.color.set(ready ? 0xffffff : 0xffd24a);
      ball.cue.position.set(x, y + 0.02, f.z);
      ball.cue.scale.setScalar(2 + Math.max(0, t - POWER_BOUNCE.window * 0.6) * 9);
      ball.cue.material.color.set(ready ? 0xffd24a : 0xffffff);
      if (!this.cueShown && this.progress.data.tutorial < 3) {
        this.cueShown = true;
        this.progress.data.tutorial++;
        this.ui.hint("Tap just before it lands for a Power Bounce");
      }
    }
    const aura =
      f.fx.rocket > 0
        ? 0xff7a2b
        : f.fx.ghost > 0
          ? 0xbfd8ff
          : f.fx.gravity > 0
            ? 0xa27dff
            : f.meteor
              ? 0xff5a1e
              : f.superArmed
                ? 0x4dff9a
                : f.fx.magnet > 0
                  ? 0xff6a9a
                  : f.doubled
                    ? 0xffd24a
                    : null;
    ball.setAura(f.done ? null : aura, this.time);
    ball.ghost = f.fx.ghost > 0;
    if (f.fx.rocket > 0)
      this.engine.fx.burst(
        s.x - 0.7,
        s.y,
        s.z,
        {
          n: 3,
          color: [0xffd24a, 0xff6a2b, 0xffffff],
          speed: 3,
          size: 0.6,
          life: 0.4,
          gravity: -3,
          carry: 0.3,
        },
        f.vx,
      );

    const mph = mphAt(s.x, f.speed);
    if (this.phase === "flight") {
      this.topMph = Math.max(this.topMph, mph);
      this.ui.live(f, mph);
      if (f.done) this.land();
    } else if (this.phase === "landed") {
      this.landedFor += real;
      if (this.landedFor > (this.result?.record ? 1.7 : 1.3)) this.advance();
    }
  }

  /** The ghost keeps its own time and touches nothing. */
  private chase(f: Flight): void {
    const { rival } = this;
    if (!rival) return this.ui.gap(null);
    this.engine.ghost.show(rival.track, f.time);
    this.ui.gap(f.feet - feetAt(ghostAt(rival.track, f.time).x));
    if (rival.passed || f.x <= rival.track.x.at(-1)!) return;
    rival.passed = true;
    this.ui.pop("Past your ghost!", "gold");
    this.audio.chime([74, 81, 86], 0.06);
  }

  private react(e: FlightEvent, f: Flight): void {
    const { fx, rig, stadium } = this.engine;
    switch (e.t) {
      case "bounce": {
        const dust = SURFACES[e.surface].dust;
        this.audio.bounce(e.surface, e.speed, e.power);
        const n = clamp(e.speed * 0.5, 4, 26);
        fx.burst(
          e.x,
          e.y - 0.4,
          e.z,
          {
            n,
            color: dust,
            speed: 4 + e.speed * 0.1,
            up: 5 + e.speed * 0.12,
            size: 0.42,
            life: 0.7,
            carry: 0.35,
          },
          f.vx,
        );
        if (e.speed > 14)
          fx.shockwave(e.x + f.vx * 0.06, e.y - 0.4, e.z, 2.5 + e.speed * 0.06, dust, true, 0.4);
        rig.shake(clamp(e.speed / 160, 0, 0.3));
        if (e.power) {
          fx.shockwave(e.x + f.vx * 0.08, e.y - 0.35, e.z, 8, 0xffd24a, true, 0.5);
          fx.burst(
            e.x,
            e.y,
            e.z,
            { n: 26, color: [0xffd24a, 0xffffff], speed: 12, up: 6, size: 0.3 },
            f.vx,
          );
          this.ui.pop(e.sweet ? "Sweet bounce!" : "Power bounce!", "gold");
          if (e.sweet) {
            fx.shockwave(e.x + f.vx * 0.1, e.y - 0.3, e.z, 11, 0xffffff, true, 0.45);
            this.audio.chime([88, 95], 0.05);
          }
          this.buzz(e.sweet ? [20, 20, 45] : 30);
        } else if (e.speed > 20) this.buzz(8);
        break;
      }
      case "touch":
        this.touch(e, f);
        break;
      case "combo":
        this.ui.combo(e.count);
        if (e.count > 1) this.audio.combo(e.count);
        break;
      case "comboBreak":
        if (e.count >= 3) this.ui.pop("Combo halved", "bad");
        break;
      case "ability": {
        const a = ABILITY[e.id];
        const color = Number("0x" + a.color.slice(1));
        this.ui.pop(e.free ? `Free ${a.name}!` : `${a.name}!`, "ability", a.color);
        this.audio.boost();
        fx.shockwave(f.x + f.vx * 0.06, f.y, f.z, 6, color, false, 0.5);
        fx.burst(
          f.x,
          f.y,
          f.z,
          { n: 24, color: [color, 0xffffff], speed: 10, size: 0.3, gravity: 0 },
          f.vx,
        );
        break;
      }
      case "dive":
        this.audio.swing();
        fx.shockwave(f.x, f.y, f.z, 4, 0xffffff, false, 0.35);
        rig.shake(0.12);
        break;
      case "tapMiss":
        this.ui.pop("Too soon", "bad");
        this.audio.deny();
        break;
      case "charge":
        this.ui.pop("+1 Power Bounce", "gold");
        this.audio.chime([79, 86], 0.06);
        break;
      case "rule": {
        const r = RULES[e.id];
        const hex = Number("0x" + r.color.slice(1));
        this.ui.pop(r.name, "ability", r.color);
        this.audio.chime([67, 74, 81], 0.05, 0.12);
        fx.shockwave(e.x + f.vx * 0.05, e.y, f.z, 8, hex, e.id !== "canopy", 0.55);
        fx.burst(
          e.x,
          e.y,
          f.z,
          {
            n: 30,
            color: [hex, 0xffffff],
            speed: 13,
            size: 0.32,
            life: 0.8,
            gravity: e.id === "eruption" ? 9 : 1,
          },
          f.vx,
        );
        rig.shake(e.id === "eruption" ? 0.4 : 0.18);
        this.buzz(18);
        break;
      }
      case "biome":
        // Runs keep the view clear. The place is named in the corner anyway.
        if (this.run) break;
        this.ui.place(e.index, e.index > this.progress.data.biomes);
        if (e.index > this.progress.data.biomes) this.audio.discover();
        else this.audio.chime([74, 79], 0.08, 0.13);
        break;
      case "pack": {
        const p = PACK[e.tier];
        const color = Number("0x" + PACK_COLORS[e.tier].slice(1));
        this.ui.pack(e.tier, f.packs.length);
        this.audio.packFound(tierRank(e.tier));
        fx.shockwave(e.x, e.y, e.z, 9, color, false, 0.7);
        fx.shockwave(e.x + f.vx * 0.08, e.y, e.z, 5, 0xffffff, false, 0.5);
        fx.burst(
          e.x,
          e.y,
          e.z,
          {
            n: 60,
            color: [color, 0xffffff, 0xffd24a],
            speed: 14,
            size: 0.36,
            life: 0.9,
            gravity: 2,
          },
          f.vx,
        );
        rig.shake(0.2);
        this.buzz([15, 30, 40]);
        this.ui.pop(`${p.short} pack!`, "gold");
        break;
      }
      case "unique": {
        const u = UNIQUES[e.id];
        this.ui.pop(u.name, "ability", "#" + u.color.toString(16).padStart(6, "0"));
        this.audio.unique(e.id);
        fx.shockwave(f.x + f.vx * 0.05, f.y, f.z, 8, u.color, false, 0.6);
        fx.shockwave(f.x + f.vx * 0.09, f.y, f.z, 5, 0xffffff, e.id === "rubber", 0.4);
        fx.burst(
          f.x,
          f.y,
          f.z,
          { n: 40, color: [u.color, 0xffffff], speed: 13, size: 0.32, life: 0.8, gravity: 0 },
          f.vx,
        );
        const form = this.progress.stats.forms[e.id] ?? 0;
        if (form && !this.run) {
          // Evolved abilities leave a second colour behind, and a third for the last form.
          const glow = GEAR[outfit(this.progress.data).bat].look.accent;
          fx.shockwave(
            f.x + f.vx * 0.12,
            f.y,
            f.z,
            7 + form * 4,
            form > 1 ? 0xb06aff : glow,
            false,
            0.7,
          );
          fx.burst(
            f.x,
            f.y,
            f.z,
            {
              n: 16 * form,
              color: [u.color, form > 1 ? 0xb06aff : 0xffffff],
              speed: 19,
              size: 0.26,
              life: 0.9,
              gravity: 0,
            },
            f.vx,
          );
        }
        if (e.id !== "rubber") rig.shake(0.25);
        this.buzz(25);
        break;
      }
      case "skill": {
        const d = SKILL[e.id];
        const { hex, color } = TREE[d.tree];
        // The ones that fire often speak through their effect alone.
        const loud = !["heavyImpact", "recovery", "goldenCombo"].includes(e.id);
        if (loud) this.ui.pop(d.name, "ability", color);
        fx.shockwave(f.x + f.vx * 0.06, f.y, f.z, loud ? 8 : 4, hex, d.tree === "power", 0.5);
        fx.burst(
          f.x,
          f.y,
          f.z,
          { n: loud ? 28 : 10, color: [hex, 0xffffff], speed: 11, size: 0.3, gravity: 0 },
          f.vx,
        );
        if (e.id === "overdrive" || e.id === "grandSlam" || e.id === "comeback") {
          this.audio.boost();
          rig.shake(0.3);
          this.buzz(30);
        }
        break;
      }
      case "roll":
        stadium.excitement *= 0.8;
        break;
      case "stop":
        break;
    }
  }

  private touch(e: Extract<FlightEvent, { t: "touch" }>, f: Flight): void {
    const { fx, rig, stadium } = this.engine;
    const d = objectDef(e.id);
    if (e.id === "coin") {
      this.audio.coin();
      fx.burst(
        e.x,
        e.y,
        e.z,
        { n: 5, color: [0xffd24a, 0xffffff], speed: 5, size: 0.22, life: 0.4, gravity: 0 },
        f.vx,
      );
      return;
    }
    if (e.id === "portal") {
      this.audio.boost();
      this.audio.chime([69, 76, 81, 88], 0.05);
      fx.shockwave(e.x, e.y, e.z, 12, 0xff9de8, false, 0.6);
      fx.shockwave(e.x, e.y, e.z, 7, 0x7df9ff, false, 0.45);
      this.ui.pop("Through the portal!", "gold");
      this.buzz([15, 20, 40]);
      return;
    }
    if (e.id === "gem") {
      this.audio.chime([84, 88, 91, 96], 0.05);
      fx.burst(e.x, e.y, e.z, { n: 30, color: [0x5af2ff, 0xffffff], speed: 11, size: 0.3 }, f.vx);
      this.ui.pop("Jackpot!", "gold");
      return;
    }
    if (e.id === "fence") {
      if (!e.smashed) {
        this.audio.thud();
        return;
      }
      stadium.gateOpen = true;
      stadium.excitement = 1;
      this.audio.crowd(1);
    }
    if (d.role === "smash" || e.smashed) {
      const color = e.id === "boulder" ? ROUTE[e.biome].rock : (d.debris ?? 0xffffff);
      fx.shatter(e.x, e.y, e.z, color, e.id === "fence" ? 40 : 20, f.vx);
      fx.burst(
        e.x,
        e.y,
        e.z,
        { n: 14, color: [color, 0xffffff], speed: 9, size: 0.5, life: 0.6 },
        f.vx,
      );
    }
    if (e.id === "barrel") {
      this.audio.explode();
      fx.burst(
        e.x,
        e.y,
        e.z,
        {
          n: 60,
          color: [0xffd24a, 0xff6a2b, 0x4a4048, 0xffffff],
          speed: 20,
          up: 8,
          size: 0.95,
          life: 0.9,
          gravity: 4,
        },
        f.vx * 0.6,
      );
      fx.shockwave(e.x, e.y, e.z, 14, 0xffd24a, true, 0.6);
      rig.shake(0.6);
      this.buzz(60);
    } else if (d.role === "smash") {
      this.audio.smash();
      rig.shake(0.18);
      this.buzz(15);
    } else if (d.role === "block") {
      this.audio.thud();
      if (e.smashed) this.audio.smash();
      rig.shake(0.35);
      this.buzz(25);
    } else if (
      [
        "trampoline",
        "platform",
        "cloudTramp",
        "balloon",
        "blimp",
        "plane",
        "ufo",
        "satellite",
      ].includes(e.id)
    ) {
      this.audio.boing();
      fx.shockwave(e.x + 2, e.y + 1, e.z, 7, 0xffffff, true, 0.4);
      rig.shake(0.15);
    } else if (d.role === "launch" || d.role === "zone") {
      this.audio.boost();
      fx.burst(
        e.x,
        e.y,
        e.z,
        { n: 24, color: [0x7dffce, 0xffffff], speed: 8, size: 0.34, gravity: 0 },
        f.vx,
      );
    }
    if (e.label && e.id !== "orb")
      this.ui.pop(e.label + (d.role === "block" ? "" : "!"), d.role === "block" ? "bad" : "good");
  }

  /** World point to CSS pixels. */
  private project(x: number, y: number, z: number): { x: number; y: number } {
    const v = this.engine.ball.group.position.clone().set(x, y, z).project(this.engine.rig.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  /** What the tests and debug panel can see. */
  snapshot() {
    return {
      phase: this.phase,
      clock: this.clock,
      ideal: this.idealTap,
      feet: this.flight?.feet ?? 0,
      quality: this.quality,
      fps: this.engine.fps,
      tier: this.engine.tier,
      calls: this.engine.renderer.info.render.calls,
      triangles: this.engine.renderer.info.render.triangles,
      timeScale: this.timeScale,
      run: this.run && { used: this.run.used, score: this.run.score, over: this.run.over },
    };
  }
}
