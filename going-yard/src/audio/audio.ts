import type { Biome } from "../config/biomes";
import type { SurfaceId } from "../config/objects";
import { clamp } from "../core/math";
import type { Quality } from "../sim/hitting";
import { Band } from "./music";

const PENTA = [0, 2, 4, 7, 9];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** All sound is synthesised, so there is nothing to download. Starts on the first touch. */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private sfx!: GainNode;
  /** Faders for hush(), kept apart from the player's volume settings. */
  private musicDuck!: GainNode;
  private sfxDuck!: GainNode;
  /** Bypasses the mix compressor. Only the critical crack uses it. */
  private punch!: GainNode;
  private noise!: AudioBuffer;
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private crowdBed!: GainNode;
  private volumes = { music: 0.6, sfx: 0.9 };
  private nextNote = 0;
  private timer = 0;
  private band!: Band;
  private coinRun = 0;
  private lastCoin = 0;

  /** Must be called from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor({ latencyHint: "interactive" });
    } catch {
      return;
    }
    const c = this.ctx;
    const master = c.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 5;
    master.connect(c.destination);
    this.music = c.createGain();
    this.sfx = c.createGain();
    this.musicDuck = c.createGain();
    this.sfxDuck = c.createGain();
    this.music.connect(this.musicDuck).connect(master);
    this.sfx.connect(this.sfxDuck).connect(master);
    this.punch = c.createGain();
    // Rounds off the very top of the crack instead of clipping it.
    const shape = c.createWaveShaper();
    shape.curve = Float32Array.from(
      { length: 1025 },
      (_, i) => Math.tanh((i / 512 - 1) * 2.2) * 0.92,
    );
    this.punch.connect(shape).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.wind = this.loop("bandpass", 500, 0.8);
    this.crowdBed = this.loop("bandpass", 900, 0.6).gain;
    this.setVolumes(this.volumes.music, this.volumes.sfx);
    this.band = new Band(c, this.music, this.noise);
    this.nextNote = c.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 60);
    void c.resume();
  }

  setVolumes(music: number, sfx: number): void {
    this.volumes = { music, sfx };
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * 0.72, this.ctx.currentTime, 0.05);
    this.sfx.gain.setTargetAtTime(sfx * 0.8, this.ctx.currentTime, 0.02);
    this.punch.gain.setTargetAtTime(sfx * 0.42, this.ctx.currentTime, 0.02);
  }
  pause(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private loop(type: BiquadFilterType, freq: number, q: number) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = 0;
    s.connect(filter).connect(gain).connect(this.sfx);
    s.start(0, Math.random());
    return { gain, filter };
  }

  private tone(
    freq: number,
    dur: number,
    o: {
      type?: OscillatorType;
      vol?: number;
      to?: number;
      at?: number;
      out?: AudioNode;
      attack?: number;
    } = {},
  ): void {
    const c = this.ctx;
    if (!c) return;
    const t = o.at ?? c.currentTime;
    const osc = c.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t + (o.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(o.out ?? this.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  private hiss(
    dur: number,
    o: {
      type?: BiquadFilterType;
      freq?: number;
      to?: number;
      q?: number;
      vol?: number;
      at?: number;
      out?: AudioNode;
      attack?: number;
    } = {},
  ): void {
    const c = this.ctx;
    if (!c) return;
    const t = o.at ?? c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = o.type ?? "bandpass";
    f.frequency.setValueAtTime(o.freq ?? 1500, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f)
      .connect(g)
      .connect(o.out ?? this.sfx);
    s.start(t, Math.random() * 1.4);
    s.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------------- sounds

  swing(): void {
    this.hiss(0.2, { freq: 500, to: 2600, vol: 0.4, q: 1.6, attack: 0.07 });
  }
  pitch(): void {
    this.hiss(0.25, { freq: 1800, to: 700, vol: 0.12, q: 2 });
  }
  strike(): void {
    this.hiss(0.08, { type: "lowpass", freq: 900, vol: 0.7 });
    this.tone(150, 0.16, { to: 60, vol: 0.5 });
  }
  crack(q: Quality, metal: boolean): void {
    if (this.ctx) {
      // The band ducks for a moment so contact always cuts through.
      const t = this.ctx.currentTime;
      this.musicDuck.gain.cancelScheduledValues(t);
      this.musicDuck.gain.setTargetAtTime(0.25, t, 0.005);
      this.musicDuck.gain.setTargetAtTime(1, t + 0.18, 0.25);
    }
    const p = {
      miss: 0,
      poor: 0.45,
      early: 0.6,
      late: 0.6,
      good: 0.78,
      great: 0.9,
      perfect: 1,
      legendary: 1,
    }[q];
    this.hiss(0.05, { type: "highpass", freq: 1800, vol: 0.9 * p });
    this.tone(1500 * (0.7 + p * 0.3), 0.07, { type: "square", to: 380, vol: 0.38 * p });
    this.tone(320, 0.18, { type: "triangle", to: 110, vol: 0.7 * p });
    if (metal) this.tone(2350, 0.5, { vol: 0.13 * p, to: 2280 });
  }

  /**
   * The critical hit: one enormous dry crack, close to the microphone, then its echo coming back off
   * the empty stands. It has its own output, so the mix limiter cannot soften the attack.
   */
  criticalCrack(metal: boolean): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const out = c.createGain();
    out.connect(this.punch);
    // The bite: a click, then wood fibres tearing a few milliseconds apart.
    this.hiss(0.02, { type: "highpass", freq: 3200, vol: 1.5, at: t, out, attack: 0.0005 });
    for (const [dt, vol] of [
      [0, 1.5],
      [0.011, 0.9],
      [0.026, 0.7],
      [0.047, 0.4],
    ]) {
      this.hiss(0.055, { freq: 2300, q: 0.9, vol, at: t + dt, out, attack: 0.0005 });
      this.hiss(0.03, { freq: 4600, q: 1.4, vol: vol * 0.6, at: t + dt, out, attack: 0.0005 });
    }
    // The body of the bat: short wooden modes, or a bright ping for metal.
    for (const [f, d, vol] of metal
      ? [
          [1180, 0.3, 0.5],
          [2360, 0.75, 0.3],
          [3910, 0.5, 0.14],
        ]
      : [
          [620, 0.13, 0.7],
          [1130, 0.09, 0.6],
          [1790, 0.06, 0.4],
        ])
      this.tone(f, d, { type: "triangle", to: f * 0.93, vol, at: t, out, attack: 0.0008 });
    this.tone(260, 0.2, { to: 55, vol: 1.1, at: t, out, attack: 0.001 });
    // Slapback off the grandstand, darker each time.
    for (const [dt, vol, freq] of [
      [0.15, 0.4, 1900],
      [0.31, 0.2, 1300],
      [0.49, 0.1, 900],
    ]) {
      this.hiss(0.09, { freq, q: 0.8, vol, at: t + dt, out });
      this.tone(330, 0.09, { type: "triangle", to: 120, vol: vol * 0.6, at: t + dt, out });
    }
    // A thin ring in the ears holds the frozen moment.
    this.tone(5200, 0.7, { vol: 0.03, at: t + 0.02, out, attack: 0.05 });
  }

  /** Pulls music, crowd and wind away so the crack hangs in silence. */
  hush(on: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [this.musicDuck.gain, this.sfxDuck.gain]) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(on ? 0.04 : 1, t, on ? 0.006 : g === this.musicDuck.gain ? 0.35 : 0.004);
    }
  }

  /** What follows a big hit: the boom, and a fanfare for the best timing. */
  payoff(q: Quality, crit: boolean): void {
    if (!this.ctx || (!crit && !["great", "perfect", "legendary"].includes(q))) return;
    if (crit) {
      this.tone(95, 0.8, { to: 28, vol: 1.1 });
      this.hiss(0.9, { type: "lowpass", freq: 3200, to: 80, vol: 0.8 });
    }
    this.tone(120, 0.55, { to: 32, vol: 0.9 });
    this.hiss(0.6, { type: "lowpass", freq: 1200, to: 90, vol: 0.5 });
    if (q !== "perfect" && q !== "legendary") return;
    const t = this.ctx.currentTime;
    const notes = q === "legendary" ? [72, 76, 79, 84, 88, 91] : [72, 76, 79, 84];
    notes.forEach((n, i) =>
      this.tone(hz(n), 0.6, { type: "triangle", at: t + 0.05 + i * 0.05, vol: 0.2 }),
    );
    if (q === "legendary") {
      this.tone(60, 1.4, { to: 26, vol: 0.9 });
      this.hiss(1.4, { freq: 300, to: 5000, vol: 0.22, attack: 0.5, q: 0.6 });
    }
  }
  crowd(level: number): void {
    if (!this.ctx) return;
    const g = this.crowdBed.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.13 * level, t, 0.12);
    g.setTargetAtTime(0, t + 0.9 + level, 0.7);
    // Voices, so a cheer sounds like people rather than static.
    for (let i = 0; i < 9 * level; i++) {
      const f = 260 + Math.random() * 420;
      const at = t + Math.random() * 0.25;
      this.tone(f, 0.5 + level * 0.7, {
        type: "sawtooth",
        at,
        to: f * 1.25,
        vol: 0.016,
        attack: 0.12,
      });
    }
    if (level > 0.8)
      for (let i = 0; i < 4; i++)
        this.tone(900 + Math.random() * 700, 0.35, {
          at: t + 0.15 + i * 0.13,
          to: 1900,
          vol: 0.035,
        });
  }
  aww(): void {
    for (const n of [57, 60, 64])
      this.tone(hz(n), 0.6, { type: "triangle", to: hz(n - 4), vol: 0.09, attack: 0.05 });
  }
  bounce(s: SurfaceId, speed: number, power: boolean): void {
    const v = clamp(speed / 45, 0.15, 1);
    if (power) {
      this.tone(170, 0.4, { to: 560, vol: 0.5 });
      this.tone(80, 0.3, { to: 36, vol: 0.8 });
      this.hiss(0.3, { freq: 700, to: 3400, vol: 0.3 });
      return;
    }
    if (s === "water") {
      this.hiss(0.4, { freq: 900, to: 2600, vol: 0.45 * v, q: 0.7 });
      this.tone(300, 0.16, { to: 900, vol: 0.2 * v });
    } else if (s === "sand" || s === "mud" || s === "cloud") {
      this.hiss(0.22, { type: "lowpass", freq: 700, to: 200, vol: 0.6 * v });
      this.tone(110, 0.14, { to: 50, vol: 0.5 * v });
    } else {
      const hard = s === "concrete" || s === "metal" || s === "ice" || s === "starlight";
      this.tone(hard ? 240 : 150, 0.13, { type: "triangle", to: hard ? 90 : 48, vol: 0.8 * v });
      this.hiss(0.06, { freq: hard ? 2400 : 900, vol: 0.4 * v });
      if (s === "metal" || s === "starlight") this.tone(1180, 0.4, { vol: 0.1 * v });
    }
  }
  boing(): void {
    this.tone(150, 0.45, { type: "triangle", to: 720, vol: 0.5 });
    this.tone(75, 0.35, { to: 300, vol: 0.4 });
  }
  boost(): void {
    this.hiss(0.6, { freq: 300, to: 4200, vol: 0.45, q: 1.2, attack: 0.05 });
    this.tone(200, 0.5, { type: "sawtooth", to: 900, vol: 0.12 });
  }
  explode(): void {
    this.hiss(0.8, { type: "lowpass", freq: 2600, to: 60, vol: 1 });
    this.tone(110, 0.6, { to: 26, vol: 1 });
  }
  smash(): void {
    this.hiss(0.28, { freq: 1900, to: 500, vol: 0.6 });
    for (let i = 0; i < 4; i++)
      this.tone(600 + Math.random() * 1500, 0.07, {
        type: "square",
        at: (this.ctx?.currentTime ?? 0) + i * 0.028,
        vol: 0.07,
      });
  }
  thud(): void {
    this.tone(105, 0.24, { to: 42, vol: 0.9 });
    this.hiss(0.16, { type: "lowpass", freq: 600, vol: 0.55 });
  }
  coin(): void {
    const t = this.ctx?.currentTime ?? 0;
    this.coinRun = t - this.lastCoin < 0.5 ? Math.min(14, this.coinRun + 1) : 0;
    this.lastCoin = t;
    const n = 79 + PENTA[this.coinRun % 5] + 12 * Math.floor(this.coinRun / 5);
    this.tone(hz(n), 0.09, { type: "square", vol: 0.07 });
    this.tone(hz(n + 7), 0.22, { type: "triangle", at: t + 0.045, vol: 0.14 });
  }
  chime(notes: number[], gap = 0.07, vol = 0.16): void {
    const t = this.ctx?.currentTime ?? 0;
    notes.forEach((n, i) => this.tone(hz(n), 0.4, { type: "triangle", at: t + i * gap, vol }));
  }
  tap(): void {
    this.tone(520, 0.06, { type: "triangle", to: 700, vol: 0.18 });
  }
  buy(): void {
    this.chime([76, 83, 88], 0.055, 0.18);
    this.hiss(0.12, { type: "highpass", freq: 5000, vol: 0.12 });
  }
  deny(): void {
    this.tone(170, 0.14, { type: "square", to: 130, vol: 0.1 });
  }
  /** A pack caught in flight. Richer for better packs. */
  packFound(rank: number): void {
    this.chime(
      [72, 76, 79, 84, 88].map((n) => n + rank),
      0.06,
      0.18,
    );
    this.hiss(0.5, { freq: 900, to: 6000, vol: 0.2, q: 1.4, attack: 0.05 });
    if (rank >= 3) this.tone(98, 0.7, { to: 49, vol: 0.45 });
  }
  /** Special abilities of legendary and mythic gear. */
  unique(id: string): void {
    if (id === "rubber") return this.boing();
    if (id === "thunder" || id === "meteorBat") {
      this.hiss(1.1, { type: "lowpass", freq: 3000, to: 60, vol: 0.8 });
      this.tone(70, 0.9, { to: 28, vol: 0.9 });
      return;
    }
    this.boost();
    this.chime(id === "phoenix" ? [67, 74, 79, 86] : [71, 78, 83, 90], 0.07, 0.15);
  }
  /** Foil ripping open. */
  tear(): void {
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 7; i++)
      this.hiss(0.07, { freq: 2600 + i * 420, vol: 0.32, q: 1.1, at: t + i * 0.045 });
    this.hiss(0.4, { type: "highpass", freq: 3000, to: 7000, vol: 0.18, at: t + 0.05 });
  }
  /** The hum before a big card turns over. */
  swell(rank: number, seconds: number): void {
    const root = rank >= 5 ? 45 : 50;
    for (const n of rank >= 5 ? [0, 7, 13] : [0, 7, 12])
      this.tone(hz(root + n), seconds + 0.25, {
        type: "triangle",
        to: hz(root + n + 12),
        vol: 0.13,
        attack: seconds,
      });
  }
  /** A card turning over, by rarity from 0 to 5. */
  flip(rank: number): void {
    this.hiss(0.09, { freq: 1800, to: 3600, vol: 0.28, q: 0.8 });
    if (rank === 0) return this.tone(330, 0.12, { type: "triangle", vol: 0.16 });
    if (rank < 4)
      return this.chime(
        [
          [72, 79],
          [72, 76, 83],
          [72, 76, 79, 86],
        ][rank - 1],
        0.06,
        0.15,
      );
    this.tone(82, 1.1, { to: 41, vol: 0.8 });
    if (rank === 4) {
      // Gold: a bright major fanfare with a ring on top.
      this.chime([67, 72, 76, 79, 84, 88, 91], 0.075, 0.2);
      this.tone(hz(96), 1.6, { vol: 0.07, attack: 0.3 });
    } else {
      // Mythic: slower, wider and a little unearthly.
      this.chime([57, 64, 71, 75, 80, 87, 92, 99], 0.11, 0.2);
      this.hiss(2, { freq: 400, to: 7000, vol: 0.2, attack: 0.8, q: 0.7 });
      this.tone(hz(45), 2.4, { type: "sawtooth", vol: 0.07, attack: 0.5 });
    }
  }
  scrap(): void {
    this.hiss(0.25, { freq: 2600, to: 700, vol: 0.35 });
    this.chime([84, 79, 86], 0.05, 0.1);
  }
  achievement(): void {
    this.chime([72, 76, 79, 84, 79, 84], 0.09, 0.2);
  }
  record(): void {
    this.chime([67, 72, 76, 79, 84, 88], 0.08, 0.2);
    this.crowd(1);
  }
  combo(n: number): void {
    this.tone(hz(67 + PENTA[n % 5] + 12 * Math.min(2, Math.floor(n / 5))), 0.16, {
      type: "triangle",
      vol: 0.16,
    });
  }
  tick(i: number): void {
    this.tone(hz(72 + (i % 12)), 0.03, { type: "square", vol: 0.03 });
  }

  /** Wind for fast flight only, kept under the music, and the tune that suits the place. */
  air(speed: number, b: Biome, playing: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = playing ? clamp((speed - 40) / 160, 0, 1) : 0;
    this.wind.gain.gain.setTargetAtTime(b.stars === 1 ? 0 : v * 0.07, t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(350 + v * 900, t, 0.15);
    const [key, bright] = b.mood;
    this.band.want = { song: bright > 0.5 ? "ballpark" : "stars", key, energy: playing ? 1 : 0 };
  }

  /** Queues music slightly ahead of time, so a slow frame never makes it stumble. */
  private schedule(): void {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.05;
    while (this.nextNote < c.currentTime + 0.3) this.nextNote = this.band.play(this.nextNote);
  }
  dispose(): void {
    clearInterval(this.timer);
    void this.ctx?.close();
  }
}
