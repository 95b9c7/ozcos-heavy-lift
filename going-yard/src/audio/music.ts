/**
 * The soundtrack: two written tunes, played live by a small synthesized band so they can change key
 * with the scenery without a download. Notes are "name octave / length in sixteenths"; "-" rests.
 */
export interface Song {
  bpm: number;
  sections: Record<string, { chords: string[]; lead: string[]; lift?: boolean; sparse?: boolean }>;
  form: string[];
}

const BALLPARK_A = [
  "E5/3 G5/3 C6/2 B5/2 G5/2 E5/4",
  "C5/3 E5/3 A5/2 G5/2 E5/2 C5/4",
  "F5/3 A5/3 C6/2 A5/2 F5/2 A5/4",
  "G5/3 A5/1 B5/2 D6/4 B5/2 G5/4",
  "E5/3 G5/3 C6/2 B5/2 G5/2 E5/4",
  "C5/3 E5/3 A5/2 B5/2 C6/2 A5/4",
  "A5/2 C6/2 A5/2 F5/2 G5/2 B5/2 D6/2 B5/2",
  "C6/6 -/2 G5/2 G5/2 C6/4",
];
const CHORDS_A = ["C", "Am", "F", "G", "C", "Am", "F G", "C"];

export const SONGS: Record<"ballpark" | "stars", Song> = {
  /** Bouncy ballpark organ-pop, for everywhere under a blue sky. */
  ballpark: {
    bpm: 122,
    sections: {
      a: { chords: CHORDS_A, lead: BALLPARK_A },
      a2: { chords: CHORDS_A, lead: BALLPARK_A, lift: true },
      b: {
        chords: ["F", "G", "Em", "Am", "F", "G", "C", "G"],
        lead: [
          "A5/6 G5/2 F5/4 C5/4",
          "B5/6 A5/2 G5/4 D5/4",
          "G5/4 B5/4 E6/6 D6/2",
          "C6/8 A5/4 -/4",
          "A5/2 A5/2 C6/2 A5/2 F5/4 A5/4",
          "B5/2 B5/2 D6/2 B5/2 G5/4 B5/4",
          "C6/4 G5/4 E5/4 G5/4",
          "D5/2 E5/2 F5/2 G5/2 A5/2 B5/2 D6/4",
        ],
        lift: true,
      },
      vamp: {
        chords: ["C", "F", "C", "G", "C", "F", "G", "G"],
        lead: [
          "-/16",
          "-/8 A5/2 C6/2 A5/4",
          "-/16",
          "-/8 G5/2 B5/2 D6/4",
          "-/16",
          "-/8 A5/2 C6/2 F6/4",
          "G5/2 G5/2 -/4 G5/2 G5/2 -/4",
          "G5/2 A5/2 B5/2 C6/2 D6/2 -/2 G5/4",
        ],
        sparse: true,
      },
    },
    form: ["a", "a2", "b", "a2", "vamp"],
  },
  /** Slower and wide open, for neon cities and space. */
  stars: {
    bpm: 104,
    sections: {
      a: {
        chords: ["Am", "F", "C", "G", "Am", "F", "Dm", "E"],
        lead: [
          "A4/6 C5/2 E5/8",
          "F5/6 E5/2 C5/8",
          "G5/6 E5/2 C5/4 D5/4",
          "B4/8 D5/8",
          "E5/6 A5/2 C6/8",
          "A5/6 G5/2 F5/8",
          "F5/4 E5/4 D5/4 F5/4",
          "E5/8 G#5/8",
        ],
        sparse: true,
      },
      b: {
        chords: ["F", "G", "Am", "Am", "F", "G", "E", "E"],
        lead: [
          "C6/4 A5/4 F5/8",
          "D6/4 B5/4 G5/8",
          "E6/6 D6/2 C6/8",
          "A5/12 -/4",
          "A5/4 C6/4 F6/8",
          "G5/4 B5/4 D6/8",
          "E6/8 D6/4 B5/4",
          "G#5/12 -/4",
        ],
        lift: true,
      },
    },
    form: ["a", "b"],
  },
};

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "G#5" to a MIDI number. */
export function midi(name: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error("bad note " + name);
  return STEP[m[1]] + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1);
}
/** Root pitch class and triad intervals. */
export function chordOf(name: string): { root: number; tones: number[] } {
  return { root: STEP[name[0]], tones: [0, name.endsWith("m") ? 3 : 4, 7] };
}
export function parseBar(bar: string): { at: number; len: number; note: number | null }[] {
  let at = 0;
  return bar.split(" ").map((w) => {
    const [n, l] = w.split("/");
    const e = { at, len: Number(l), note: n === "-" ? null : midi(n) };
    at += e.len;
    return e;
  });
}

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const BAR = 16;

export class Band {
  private name: keyof typeof SONGS = "ballpark";
  private key = 0;
  private step = 0;
  /** What the scenery asks for. Taken up at the next bar, so changes land in time. */
  want: { song: keyof typeof SONGS; key: number; energy: number } = {
    song: "ballpark",
    key: 0,
    energy: 0,
  };

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly noise: AudioBuffer,
  ) {}

  /** Plays one sixteenth at time `t` and returns when the next one is due. */
  play(t: number): number {
    if (this.step % BAR === 0) {
      if (this.want.song !== this.name) {
        this.name = this.want.song;
        this.step = 0;
      }
      // Keep every key within half an octave of home, so the tune never turns shrill or muddy.
      this.key = this.want.key > 6 ? this.want.key - 12 : this.want.key;
    }
    const song = SONGS[this.name];
    const sixteenth = 60 / song.bpm / 4;
    const bars = song.form.length * 8;
    const bar = Math.floor(this.step / BAR) % bars;
    const s = song.sections[song.form[Math.floor(bar / 8)]];
    this.bar(song, s, bar % 8, this.step % BAR, t, sixteenth);
    this.step = (this.step + 1) % (bars * BAR);
    return t + sixteenth;
  }

  private bar(
    song: Song,
    s: Song["sections"][string],
    b: number,
    i: number,
    t: number,
    beat: number,
  ): void {
    const calm = song === SONGS.stars;
    const names = s.chords[b].split(" ");
    const { root, tones } = chordOf(
      names[Math.min(names.length - 1, Math.floor((i / 16) * names.length))],
    );
    const key = this.key;
    const drive = this.want.energy;

    for (const n of parseBar(s.lead[b]))
      if (n.at === i && n.note !== null) {
        const len = n.len * beat;
        this.lead(n.note + key, len * 0.92, t, calm ? 0.15 : 0.17, calm);
        // A harmony a chord tone below fills out the repeats.
        if (s.lift) this.lead(this.below(n.note, root, tones) + key, len * 0.88, t, 0.07, calm);
      }

    // Bass, in a register small speakers can still reproduce.
    const low = 36 + (root > 7 ? root - 12 : root) + key;
    const walk: Record<number, number> = calm
      ? { 0: 0, 6: 7, 8: 12 }
      : { 0: 0, 3: 0, 4: 12, 6: 7, 8: 0, 11: 0, 12: 7, 14: 12 };
    if (i in walk) this.bass(low + walk[i], beat * (calm ? 3.4 : 1.7), t);

    if (calm) {
      const run = [0, 7, 12, tones[1] + 12, 19, tones[1] + 12, 12, 7];
      if (i % 2 === 0) this.bell(60 + root + key + run[(i / 2) % 8], t);
      if (i === 0) this.organ(root, tones, beat * 15, t, 0.045);
    } else if ([2, 6, 10, 14].includes(i) || (s.lift && i === 15))
      this.organ(root, tones, beat * 1.3, t, 0.075);

    // Drums: always a pulse, fuller once the ball is flying.
    const kick = calm ? [0, 10] : s.sparse ? [0, 8] : [0, 6, 8];
    if (kick.includes(i)) this.kick(t, 0.5 + drive * 0.2);
    if (i === 4 || i === 12) this.snare(t, (calm ? 0.16 : 0.22) + drive * 0.1);
    if (!calm && b === 7 && i >= 13) this.snare(t, 0.1 + (i - 12) * 0.04);
    if (i % 4 === 2 || (drive > 0.3 && i % 2 === 0)) this.shaker(t, i % 4 === 2 ? 0.05 : 0.025);
  }

  private below(note: number, root: number, tones: number[]): number {
    for (let n = note - 3; n > note - 12; n--)
      if (tones.includes((((n - root) % 12) + 12) % 12)) return n;
    return note - 12;
  }

  private voice(
    type: OscillatorType,
    freq: number,
    t: number,
    dur: number,
    vol: number,
    to: AudioNode = this.out,
    attack = 0.008,
    hold = 0.55,
  ): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setTargetAtTime(vol * hold, t + attack, dur * 0.4);
    g.gain.setTargetAtTime(0, t + Math.max(attack, dur - 0.03), 0.02);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + dur + 0.12);
    return o;
  }
  private soft(type: BiquadFilterType, freq: number): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.connect(this.out);
    return f;
  }

  private lead(n: number, dur: number, t: number, vol: number, airy: boolean): void {
    const f = this.soft("lowpass", airy ? 1700 : 2600);
    const a = this.voice(
      airy ? "triangle" : "square",
      hz(n),
      t,
      dur,
      airy ? vol * 1.7 : vol * 0.7,
      f,
    );
    const b = this.voice("triangle", hz(n) * 1.004, t, dur, vol, f);
    // Vibrato on held notes, so they sing rather than beep.
    if (dur > 0.3)
      for (const o of [a, b]) {
        const wobble = this.ctx.createOscillator();
        const depth = this.ctx.createGain();
        wobble.frequency.value = 5.6;
        depth.gain.setValueAtTime(0, t);
        depth.gain.linearRampToValueAtTime(hz(n) * 0.007, t + dur);
        wobble.connect(depth).connect(o.frequency);
        wobble.start(t + 0.14);
        wobble.stop(t + dur + 0.12);
      }
  }
  /** Drawbar organ: a few pure harmonics per note. */
  private organ(root: number, tones: number[], dur: number, t: number, vol: number): void {
    for (const x of tones) {
      // Voice every chord inside one octave, so changes glide instead of leaping.
      const n = 60 + ((root + x) % 12) + this.key;
      this.voice("sine", hz(n), t, dur, vol, this.out, 0.012, 0.85);
      this.voice("sine", hz(n) * 2, t, dur, vol * 0.6, this.out, 0.012, 0.8);
      this.voice("sine", hz(n) * 3, t, dur, vol * 0.22, this.out, 0.012, 0.7);
    }
  }
  private bass(n: number, dur: number, t: number): void {
    const f = this.soft("lowpass", 900);
    this.voice("triangle", hz(n), t, dur, 0.34, f);
    this.voice("sawtooth", hz(n), t, dur, 0.12, f, 0.006, 0.35);
  }
  private bell(n: number, t: number): void {
    this.voice("sine", hz(n), t, 0.4, 0.06, this.out, 0.004, 0.15);
    this.voice("sine", hz(n) * 2, t, 0.25, 0.025, this.out, 0.004, 0.1);
  }
  private kick(t: number, vol: number): void {
    const o = this.voice("sine", 170, t, 0.16, vol, this.out, 0.002, 0.3);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
  }
  private snare(t: number, vol: number): void {
    const o = this.voice("triangle", 230, t, 0.09, vol, this.out, 0.002, 0.2);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    this.burst(t, 0.1, 1800, vol * 0.55);
  }
  private shaker(t: number, vol: number): void {
    this.burst(t, 0.03, 6500, vol);
  }
  private burst(t: number, dur: number, freq: number, vol: number): void {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }
}
