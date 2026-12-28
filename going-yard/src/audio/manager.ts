import { lerp } from "../core/math";
import { RECIPES, type Recipe, type SampleId, hz } from "./samples";
import {
  EIGHTH,
  type Event,
  LAYERS,
  type Layer,
  MEASURE,
  MEASURES,
  PROGRESSION,
  type Sting,
  chordAt,
  compose,
  sting,
  swung,
} from "./score";
import { type Mix, type Scene, THEMES, mixFor } from "./themes";

interface Sound {
  recipe: Recipe;
  buffer: AudioBuffer;
}
interface Strip {
  /** Where voices plug in: the two sides of the layer. */
  sides: [AudioNode, AudioNode];
  level: GainNode;
  want: number;
}
/** Loudness of each instrument when its layer is full, set from measured levels above 250 Hz. */
const TRIM: Record<Layer, number> = {
  drums: 0.62,
  perc: 0.8,
  bass: 0.24,
  keys: 0.22,
  lead: 0.2,
  pads: 0.12,
  pluck: 0.7,
  arp: 0.2,
  bell: 0.4,
  brass: 0.24,
  pulse: 0.3,
};
/** Left and right spread. */
const WIDTH: Partial<Record<Layer, number>> = {
  keys: 0.22,
  pluck: 0.5,
  arp: 0.4,
  bell: 0.45,
  perc: 0.4,
  brass: 0.25,
};
/** How much of each instrument goes to the echo and the hall. */
const ECHO: Partial<Record<Layer, number>> = { lead: 0.35, arp: 0.5, pluck: 0.3, bell: 0.5 };
const HALL: Partial<Record<Layer, number>> = {
  keys: 0.35,
  lead: 0.3,
  pads: 0.8,
  pluck: 0.3,
  arp: 0.35,
  bell: 0.6,
  brass: 0.5,
  perc: 0.25,
  drums: 0.08,
};
const TICK_MS = 25;
/** Seconds of music queued ahead. Grows if this device turns out to need more. */
const AHEAD = { least: 0.15, most: 0.45 };
const MAX_VOICES = 48;
/** Always played, even when the voice limit is reached. */
const CORE: Layer[] = ["drums", "bass", "keys", "lead"];

export interface MusicStats {
  voices: number;
  peak: number;
  dropped: number;
  late: number;
  ahead: number;
  tickMs: number;
  built: number;
}

/**
 * Plays "Out of the Park". There is one transport, it starts once and never restarts: the measure is
 * always worked out from the audio clock. Screens and scenery only change which players are heard.
 */
export class AdaptiveMusicManager {
  /** What the game is doing. Set it as often as you like. */
  scene: Scene = { theme: "ballpark", place: "neighborhood", energy: 0 };
  /** Off means the ballpark arrangement everywhere. */
  adaptive = true;
  audible = true;
  /** For the development music lab. */
  readonly lab = {
    solo: new Set<Layer>(),
    trim: Object.fromEntries(LAYERS.map((l) => [l, 1])) as Record<Layer, number>,
    swing: 1,
    bass: 1,
    lead: 1,
    echo: 1,
    hall: 1,
    paused: false,
    /** Overrides whatever the game asks for. */
    force: null as Scene | null,
  };
  readonly stats: MusicStats = {
    voices: 0,
    peak: 0,
    dropped: 0,
    late: 0,
    ahead: AHEAD.least,
    tickMs: 0,
    built: 0,
  };
  /** Accents have their own bus, so ducking the band never swallows them. */
  readonly stings: GainNode;

  private readonly sounds = new Map<SampleId, Sound[]>();
  private readonly strips = {} as Record<Layer, Strip>;
  private readonly band: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly duckGain: GainNode;
  private readonly duckTone: BiquadFilterNode;
  private readonly echoLevel: GainNode;
  private readonly hallLevel: GainNode;
  private lead!: { a: OscillatorNode; b: OscillatorNode; env: GainNode; filter: BiquadFilterNode };
  private bass!: {
    a: OscillatorNode;
    b: OscillatorNode;
    sub: GainNode;
    env: GainNode;
    filter: BiquadFilterNode;
  };
  private mix: Mix = THEMES.ballpark;
  private origin = -1;
  private measure = 0;
  private events: Event[] = [];
  private cursor = 0;
  private swing = 0;
  private side = 0;
  private timer = 0;
  private lastMix = -1;
  private hushed = false;
  private readonly lastSting = new Map<Sting, number>();

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    stingsOut: AudioNode,
  ) {
    const c = ctx;
    const gain = (v: number, to?: AudioNode) => {
      const g = c.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    };
    const lowpass = (f: number, to: AudioNode, q = 0.5) => {
      const n = c.createBiquadFilter();
      n.type = "lowpass";
      n.frequency.value = f;
      n.Q.value = q;
      n.connect(to);
      return n;
    };
    // Band, glue, tone, duck, out. A gentle dip keeps small speakers from getting harsh.
    this.duckTone = lowpass(18000, out);
    this.duckGain = gain(1, this.duckTone);
    const glue = c.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.knee.value = 14;
    glue.ratio.value = 2.6;
    glue.attack.value = 0.012;
    glue.release.value = 0.22;
    glue.connect(this.duckGain);
    const soften = c.createBiquadFilter();
    soften.type = "highshelf";
    soften.frequency.value = 6500;
    soften.gain.value = -3;
    soften.connect(glue);
    this.tone = lowpass(14000, soften);
    this.band = gain(1, this.tone);
    this.stings = gain(0.8, stingsOut);

    // Echo: a dotted eighth, crossing from side to side and darker every time.
    this.echoLevel = gain(0.3);
    const left = c.createDelay(1);
    const right = c.createDelay(1);
    left.delayTime.value = EIGHTH * 1.5;
    right.delayTime.value = EIGHTH * 1.5;
    this.echoLevel.connect(left);
    const dark = lowpass(2400, gain(0.36, right));
    left.connect(dark);
    right.connect(gain(0.36, left));
    left.connect(gain(0.5, this.pan(-0.6, this.band)));
    right.connect(gain(0.5, this.pan(0.6, this.band)));

    this.hallLevel = gain(0.3);
    const room = c.createConvolver();
    room.buffer = this.impulse();
    this.hallLevel.connect(room);
    room.connect(gain(0.6, this.band));

    for (const l of LAYERS) {
      const level = gain(0, this.band);
      const w = WIDTH[l] ?? 0;
      this.strips[l] = {
        sides: w ? [this.pan(-w, level), this.pan(w, level)] : [level, level],
        level,
        want: 0,
      };
      if (ECHO[l]) level.connect(gain(ECHO[l]!, this.echoLevel));
      if (HALL[l]) level.connect(gain(HALL[l]!, this.hallLevel));
    }
    this.instruments(gain, lowpass);
  }

  private pan(v: number, to: AudioNode): AudioNode {
    if (!this.ctx.createStereoPanner) return to;
    const p = this.ctx.createStereoPanner();
    p.pan.value = v;
    p.connect(to);
    return p;
  }
  private impulse(): AudioBuffer {
    const { ctx } = this;
    const n = Math.floor(ctx.sampleRate * 1.7);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let s = 77 + ch * 991;
      let low = 0;
      for (let i = 0; i < n; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const t = i / n;
        low += (s / 2147483648 - low) * lerp(0.5, 0.08, t);
        d[i] = low * (1 - t) ** 2 * Math.exp(-t * 3.2) * Math.min(1, i / 400);
      }
    }
    return b;
  }

  /** The two solo instruments run all the time and are played by moving their pitch and volume. */
  private instruments(
    gain: (v: number, to?: AudioNode) => GainNode,
    lowpass: (f: number, to: AudioNode, q?: number) => BiquadFilterNode,
  ): void {
    const c = this.ctx;
    const osc = (type: OscillatorType, to: AudioNode, f = 110) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(to);
      o.start();
      return o;
    };
    const warm = (drive: number, to: AudioNode) => {
      const w = c.createWaveShaper();
      const k = Math.tanh(drive);
      w.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * drive) / k);
      w.connect(to);
      return w;
    };
    const lfo = (hz_: number, depth: number, to: AudioParam) => {
      const d = gain(depth);
      osc("sine", d, hz_);
      d.connect(to);
    };
    {
      const filter = lowpass(2300, warm(1.3, this.strips.lead.level), 1.2);
      const env = gain(0, filter);
      const a = osc("triangle", gain(0.85, env));
      const b = osc("sawtooth", gain(0.16, env));
      b.detune.value = 6;
      lfo(5.2, 7, a.detune);
      lfo(5.2, 7, b.detune);
      this.lead = { a, b, env, filter };
    }
    {
      const filter = lowpass(950, warm(2.4, this.strips.bass.level), 1.6);
      const env = gain(0, filter);
      const sub = gain(0.62, env);
      const a = osc("triangle", sub);
      const b = osc("sawtooth", gain(0.55, env));
      b.detune.value = -4;
      this.bass = { a, b, sub, env, filter };
    }
    // The electric piano's tremolo, side to side, and the slow drift of the pads and arpeggio.
    const sway = (l: Layer, hz_: number, depth: number) =>
      this.strips[l].sides.forEach((s) => {
        if ("pan" in s) lfo(hz_, depth, (s as StereoPannerNode).pan);
      });
    sway("keys", 3.7, 0.16);
    sway("arp", 0.09, 0.35);
    const breath = lowpass(1900, this.strips.pads.level);
    lfo(0.07, 700, breath.frequency);
    this.strips.pads.sides = [breath, breath];
  }

  // ----------------------------------------------------------------- lifetime

  private add(r: Recipe): void {
    const data = r.make();
    const buffer = this.ctx.createBuffer(data.length, data[0].length, r.rate);
    data.forEach((d, i) => buffer.copyToChannel(d, i));
    const list = this.sounds.get(r.id) ?? [];
    list.push({ recipe: r, buffer });
    this.sounds.set(r.id, list);
    this.stats.built++;
  }
  /** Builds every instrument at once. For offline rendering. */
  buildAll(): void {
    for (const r of RECIPES) this.add(r);
  }
  /** Builds instruments one at a time between frames, and starts as soon as the groove is ready. */
  start(): void {
    if (this.timer) return;
    const queue = [...RECIPES];
    const next = () => {
      if (!this.timer) return;
      const r = queue.shift();
      if (r) this.add(r);
      if (queue.length) setTimeout(next, 8);
    };
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    setTimeout(next, 0);
  }
  stop(): void {
    clearInterval(this.timer);
    this.timer = 0;
  }
  private tick(): void {
    if (this.ctx.state !== "running" || this.lab.paused || this.stats.built < 10) return;
    const from = performance.now();
    this.pump(this.ctx.currentTime);
    this.stats.tickMs = lerp(this.stats.tickMs, performance.now() - from, 0.05);
  }

  // ---------------------------------------------------------------- transport

  /** Queues everything due soon after `now`. */
  pump(now: number): void {
    const s = this.stats;
    if (this.origin < 0) {
      this.origin = now + 0.12;
      this.remix(now, 0.02);
      this.open(0);
    }
    if (now - this.lastMix > 0.2) this.remix(now, 0.55);
    // After a long stall, skip to where the music would be by now. It is never replayed or shifted.
    const due = Math.floor((now - this.origin) / MEASURE);
    if (due > this.measure) this.open(due);
    for (;;) {
      const start = this.origin + this.measure * MEASURE;
      const e = this.events[this.cursor];
      if (!e) {
        if (start + MEASURE > now + s.ahead) break;
        this.open(this.measure + 1);
        continue;
      }
      const t = start + swung(e.at, this.swing) * EIGHTH;
      if (t > now + s.ahead) break;
      this.cursor++;
      if (t < now - 0.04) {
        // This device needs a longer run-up.
        s.late++;
        s.ahead = Math.min(AHEAD.most, s.ahead + 0.02);
        continue;
      }
      if (this.audible && this.strips[e.layer].want > 0.01) this.play(e, Math.max(t, now));
    }
  }
  private open(measure: number): void {
    this.measure = measure;
    this.cursor = 0;
    // Arrangements change on the downbeat. Volumes are free to move at any time.
    this.swing = this.mix.swing * this.lab.swing;
    this.events = compose(measure, this.mix.style);
  }
  private remix(now: number, glide: number): void {
    this.lastMix = now;
    const scene: Scene =
      this.lab.force ??
      (this.adaptive ? this.scene : { theme: "ballpark", place: "neighborhood", energy: 0 });
    const m = mixFor(scene);
    this.mix = m;
    const { lab } = this;
    for (const l of LAYERS) {
      const strip = this.strips[l];
      const on = !lab.solo.size || lab.solo.has(l);
      const want = on ? m.gain[l] * TRIM[l] * lab.trim[l] : 0;
      if (Math.abs(want - strip.want) < 0.004) continue;
      strip.want = want;
      strip.level.gain.setTargetAtTime(want, now, glide);
    }
    // Each trip round the loop is voiced a touch differently.
    const drift = [1, 0.86, 1.1, 0.94][Math.floor(this.measure / MEASURES) % 4];
    this.tone.frequency.setTargetAtTime(m.tone, now, glide * 1.5);
    this.lead.filter.frequency.setTargetAtTime(m.lead * drift * lab.lead, now, glide);
    this.echoLevel.gain.setTargetAtTime(m.echo * lab.echo, now, glide);
    this.hallLevel.gain.setTargetAtTime(m.hall * lab.hall, now, glide);
  }

  // ------------------------------------------------------------------- voices

  private play(e: Event, t: number): void {
    const dur = e.len * EIGHTH;
    if (e.layer === "lead") return this.sing(e.note, dur, t, e.vel);
    if (e.layer === "bass") return this.thump(e.note, dur, t, e.vel);
    if (this.stats.voices >= MAX_VOICES && !CORE.includes(e.layer)) {
      this.stats.dropped++;
      return;
    }
    const strip = this.strips[e.layer];
    const to = strip.sides[(this.side ^= 1)];
    if (e.drum) return this.sample(e.drum, e.note, 0, t, e.vel, to);
    switch (e.layer) {
      case "pads":
        return this.sample("pads", e.note, dur, t, e.vel, to, 0.7, 0.4);
      case "pulse":
        return this.sample("arp", e.note, dur, t, e.vel, to, 0.004, 0.03);
      case "pluck":
        return this.sample("pluck", e.note, 0, t, e.vel, to);
      case "brass":
        return this.sample("brass", e.note, dur, t, e.vel, to, 0.02, 0.09);
      case "keys":
        return this.sample("keys", e.note, dur, t, e.vel, to, 0.002, 0.09);
      default:
        return this.sample(e.layer as SampleId, e.note, 0, t, e.vel, to);
    }
  }

  private sample(
    id: SampleId,
    note: number,
    /** Zero lets it ring out. */
    dur: number,
    t: number,
    vel: number,
    to: AudioNode,
    attack = 0,
    release = 0.08,
  ): void {
    const list = this.sounds.get(id);
    if (!list) return;
    let best = list[0];
    if (best.recipe.base)
      for (const s of list)
        if (Math.abs(s.recipe.base - note) < Math.abs(best.recipe.base - note)) best = s;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = best.buffer;
    src.playbackRate.value = 2 ** ((note - best.recipe.base) / 12);
    const g = c.createGain();
    if (attack) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + attack);
    } else g.gain.setValueAtTime(vel, t);
    src.connect(g).connect(to);
    if (best.recipe.loop) {
      src.loop = true;
      // Start somewhere else each time, so stacked pads don't beat in step.
      src.start(t, (note * 0.37) % 4);
    } else src.start(t);
    if (dur) {
      g.gain.setTargetAtTime(0, t + Math.max(attack, dur), release);
      src.stop(t + Math.max(attack, dur) + release * 4.5);
    }
    this.stats.voices++;
    this.stats.peak = Math.max(this.stats.peak, this.stats.voices);
    src.onended = () => {
      this.stats.voices--;
      src.disconnect();
      g.disconnect();
    };
  }

  private sing(note: number, dur: number, t: number, vel: number): void {
    const { a, b, env } = this.lead;
    // A short slide into every note.
    for (const o of [a, b]) o.frequency.setTargetAtTime(hz(note), t, 0.016);
    env.gain.setTargetAtTime(vel, t, 0.013);
    env.gain.setTargetAtTime(vel * 0.66, t + 0.07, 0.22);
    env.gain.setTargetAtTime(0, t + dur * 0.88, 0.055);
  }
  private thump(note: number, dur: number, t: number, vel: number): void {
    const { a, b, env, filter } = this.bass;
    for (const o of [a, b]) o.frequency.setTargetAtTime(hz(note), t, 0.006);
    const cutoff = this.mix.bass * this.lab.bass;
    filter.frequency.setTargetAtTime(cutoff * (1 + vel * 0.7), t, 0.006);
    filter.frequency.setTargetAtTime(cutoff * 0.55, t + 0.04, 0.12);
    env.gain.setTargetAtTime(vel, t, 0.005);
    env.gain.setTargetAtTime(vel * 0.62, t + 0.05, 0.16);
    env.gain.setTargetAtTime(0, t + dur * 0.92, 0.03);
  }

  // ------------------------------------------------------------------ accents

  /** Where the music is right now. */
  where(): { measure: number; loop: number; at: number; chord: string } {
    const x = this.origin < 0 ? 0 : Math.max(0, this.ctx.currentTime - this.origin) / MEASURE;
    const m = Math.floor(x);
    return {
      measure: m % MEASURES,
      loop: Math.floor(m / MEASURES),
      at: (x % 1) * 14,
      chord: PROGRESSION[m % MEASURES],
    };
  }

  /** A short accent in the harmony of the moment. `soft` ones wait for the next sixteenth. */
  accent(id: Sting, soft = false): void {
    const now = this.ctx.currentTime;
    if (now - (this.lastSting.get(id) ?? -1) < 0.12) return;
    this.lastSting.set(id, now);
    let t = now + 0.005;
    if (soft && this.origin >= 0) {
      const grid = EIGHTH / 2;
      t = this.origin + Math.ceil((t - this.origin) / grid) * grid;
    }
    const m = Math.floor(Math.max(0, t - this.origin) / MEASURE);
    const trim = { keys: 0.36, bell: 0.3, brass: 0.4, arp: 0.3, pads: 0.2 };
    for (const n of sting(id, chordAt(m)))
      this.sample(
        n.voice,
        n.note,
        n.len,
        t + n.at,
        n.vel * trim[n.voice],
        this.stings,
        n.voice === "pads" ? 0.25 : 0.004,
        n.voice === "pads" ? 0.5 : 0.12,
      );
    if (id === "legendary" || id === "mythic" || id === "induct" || id === "record")
      this.duck(0.4, 1800, id === "induct" ? 3 : 1);
  }

  /** Steps the band back for a moment. The transport keeps running underneath. */
  duck(level: number, cutoff: number, hold: number, back = 0.3): void {
    if (this.hushed) return;
    const t = this.ctx.currentTime;
    this.dip(t, level, cutoff, 0.006);
    this.duckGain.gain.setTargetAtTime(1, t + hold, back);
    this.duckTone.frequency.setTargetAtTime(18000, t + hold, back * 1.4);
  }
  /** Holds the band back until released. */
  hush(on: boolean): void {
    this.hushed = on;
    const t = this.ctx.currentTime;
    if (on) this.dip(t, 0.04, 350, 0.006);
    else this.dip(t, 1, 18000, 0.32);
  }
  private dip(t: number, level: number, cutoff: number, speed: number): void {
    for (const [p, v] of [
      [this.duckGain.gain, level],
      [this.duckTone.frequency, cutoff],
    ] as const) {
      p.cancelScheduledValues(t);
      p.setTargetAtTime(v, t, speed);
    }
  }
}
