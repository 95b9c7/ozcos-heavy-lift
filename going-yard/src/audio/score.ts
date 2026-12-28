/**
 * "Out of the Park": the composition, as plain data and pure functions. No audio here.
 *
 * 112 BPM, 7/4 felt as 3+2+2, D Dorian, sixteen measures a loop. Positions count eighth notes from 0
 * to 13, and halves are sixteenths. The hook is the rhythm 0-3-5-8-11-13 over a climbing Dm9.
 */
export const BPM = 112;
export const EIGHTH = 60 / BPM / 2;
export const POSITIONS = 14;
export const MEASURE = EIGHTH * POSITIONS;
export const MEASURES = 16;
/** Where the 3+2+2 groups begin. */
export const GROUPS = [0, 6, 10] as const;
/** D Dorian, as pitch classes. */
export const SCALE = [2, 4, 5, 7, 9, 11, 0];

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A4" to a MIDI number. */
export function midi(name: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error("bad note " + name);
  return STEP[m[1]] + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1);
}
const notes = (s: string) => s.split(" ").map(midi);

export type ChordId = "Dm9" | "G9" | "Cmaj9" | "Am9" | "Em7b9" | "Fmaj9";
export interface Chord {
  /** Bass root, low but still audible on a phone. */
  root: number;
  /** Intervals of the fifth and seventh above it. */
  fifth: number;
  seventh: number;
  /** All five notes in root position. */
  full: number[];
  /** Two rootless inversions, each a step away from its neighbors in the progression. */
  warm: number[];
  bright: number[];
}
export const CHORDS: Record<ChordId, Chord> = {
  Dm9: {
    root: midi("D2"),
    fifth: 7,
    seventh: 10,
    full: notes("D3 F3 A3 C4 E4"),
    warm: notes("F3 A3 C4 E4"),
    bright: notes("C4 E4 F4 A4"),
  },
  G9: {
    root: midi("G2"),
    fifth: 7,
    seventh: 10,
    full: notes("G3 B3 D4 F4 A4"),
    warm: notes("F3 A3 B3 D4"),
    bright: notes("B3 D4 F4 A4"),
  },
  Cmaj9: {
    root: midi("C2"),
    fifth: 7,
    seventh: 11,
    full: notes("C3 E3 G3 B3 D4"),
    warm: notes("E3 G3 B3 D4"),
    bright: notes("B3 D4 E4 G4"),
  },
  Am9: {
    root: midi("A2"),
    fifth: 7,
    seventh: 10,
    full: notes("A3 C4 E4 G4 B4"),
    warm: notes("G3 B3 C4 E4"),
    bright: notes("B3 C4 E4 G4"),
  },
  Em7b9: {
    root: midi("E2"),
    fifth: 7,
    seventh: 10,
    full: notes("E3 G3 B3 D4 F4"),
    warm: notes("F3 G3 B3 D4"),
    bright: notes("B3 D4 F4 G4"),
  },
  Fmaj9: {
    root: midi("F2"),
    fifth: 7,
    seventh: 11,
    full: notes("F3 A3 C4 E4 G4"),
    warm: notes("E3 G3 A3 C4"),
    bright: notes("A3 C4 E4 G4"),
  },
};
export const PROGRESSION: ChordId[] = [
  ...(["Dm9", "G9", "Cmaj9", "Am9"] as const),
  ...(["Dm9", "G9", "Em7b9", "Am9"] as const),
  ...(["Dm9", "Fmaj9", "G9", "Cmaj9"] as const),
  ...(["Em7b9", "G9", "Am9", "Dm9"] as const),
];
export const chordAt = (measure: number): Chord => CHORDS[PROGRESSION[wrap(measure)]];
const wrap = (m: number) => ((m % MEASURES) + MEASURES) % MEASURES;

/** Position, note, length in eighths. */
export type Note = [at: number, note: string, len: number];
export const MELODY: Note[][] = [
  // The signature.
  [
    [0, "A4", 2],
    [3, "C5", 1],
    [5, "E5", 2],
    [8, "D5", 2],
    [11, "A4", 1],
    [13, "G4", 1],
  ],
  [
    [1, "B4", 2],
    [4, "D5", 1],
    [6, "F5", 2],
    [9, "E5", 1],
    [12, "A4", 2],
  ],
  [
    [0, "G4", 2],
    [3, "B4", 1],
    [5, "D5", 2],
    [8, "E5", 1],
    [11, "C5", 2],
  ],
  [
    [0, "A4", 2],
    [3, "C5", 1],
    [5, "E5", 2],
    [8, "G5", 2],
    [11, "E5", 1],
    [13, "D5", 1],
  ],
  // The answer: same opening, softer landing, and room to breathe.
  [
    [0, "A4", 2],
    [3, "C5", 1],
    [5, "E5", 2],
    [8, "F5", 2],
    [11, "E5", 1],
    [13, "C5", 1],
  ],
  [
    [1, "D5", 2],
    [4, "B4", 1],
    [6, "A4", 3],
    [12, "A4", 1],
    [13, "B4", 1],
  ],
  [
    [0, "B4", 2],
    [3, "D5", 1],
    [5, "F5", 2],
    [8, "E5", 2],
    [11, "D5", 1],
    [13, "B4", 1],
  ],
  [
    [0, "C5", 3],
    [5, "B4", 1],
    [6, "A4", 5],
  ],
  // The lift: a rising call, then the same shape a step higher.
  [
    [0, "D5", 1],
    [1, "E5", 1],
    [3, "F5", 2],
    [5, "A5", 3],
    [9, "G5", 1],
    [10, "E5", 2],
    [13, "C5", 1],
  ],
  [
    [1, "G5", 2],
    [4, "E5", 1],
    [6, "C5", 2],
    [9, "D5", 1],
    [11, "E5", 3],
  ],
  [
    [0, "D5", 1],
    [1, "F5", 1],
    [3, "A5", 2],
    [5, "B5", 3],
    [9, "A5", 1],
    [10, "F5", 2],
    [13, "D5", 1],
  ],
  [
    [0, "G5", 3],
    [5, "E5", 1],
    [6, "D5", 5],
  ],
  // Home again: the hook over new chords, walking down to where it began.
  [
    [0, "G4", 2],
    [3, "B4", 1],
    [5, "D5", 2],
    [8, "F5", 2],
    [11, "E5", 1],
    [13, "D5", 1],
  ],
  [
    [1, "B4", 2],
    [4, "D5", 1],
    [6, "F5", 2],
    [9, "A5", 1],
    [12, "G5", 2],
  ],
  [
    [0, "E5", 2],
    [3, "C5", 1],
    [5, "B4", 2],
    [8, "A4", 2],
    [11, "G4", 1],
    [13, "E4", 1],
  ],
  [
    [0, "A4", 2],
    [3, "C5", 1],
    [5, "D5", 6],
  ],
];

/** What the parts can sound like. The manager fades layers. These choose the notes within them. */
export interface Style {
  drums: "groove" | "light" | "drive" | "float";
  bass: "funk" | "easy" | "long";
  keys: "stabs" | "easy" | "wide";
  lead: "sing" | "float";
  arp: "eighths" | "sixteenths" | "orbit";
}
export type Layer =
  | "drums"
  | "perc"
  | "bass"
  | "keys"
  | "lead"
  | "pads"
  | "pluck"
  | "arp"
  | "bell"
  | "brass"
  | "pulse";
export const LAYERS: Layer[] = [
  "drums",
  "perc",
  "bass",
  "keys",
  "lead",
  "pads",
  "pluck",
  "arp",
  "bell",
  "brass",
  "pulse",
];
export type Drum =
  "kick" | "snare" | "ghost" | "hat" | "open" | "tom" | "conga" | "wood" | "shaker";
export interface Event {
  layer: Layer;
  at: number;
  len: number;
  /** MIDI note, or for drums how far to retune the hit. */
  note: number;
  vel: number;
  drum?: Drum;
}

/** Repeatable "chance", so the same measure always plays the same way. */
export function dice(measure: number, salt: number): number {
  let h = Math.imul(measure + 101, 374761393) ^ Math.imul(salt + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Voice = "lead" | "echo" | "rest";
/** Who carries each four-measure phrase. Four loops go by before the plan repeats. */
export const PHRASES: Voice[][] = [
  ["lead", "lead", "lead", "lead"],
  ["rest", "echo", "lead", "rest"],
  ["lead", "rest", "lead", "echo"],
  ["echo", "rest", "rest", "lead"],
];
export const LOOPS = PHRASES.length;

const down = (note: number, chord: Chord): number => {
  // The nearest chord note a third or more below.
  const pcs = chord.full.map((n) => n % 12);
  for (let n = note - 3; n > note - 10; n--) if (pcs.includes(n % 12)) return n;
  return note - 12;
};
/** The scale note next to `target`, approached from `side`. */
const approach = (target: number, side: 1 | -1): number => {
  for (let n = target + side; ; n += side) if (SCALE.includes(n % 12)) return n;
};

/** Every note of one measure, for every layer. `n` counts measures since the music began. */
export function compose(n: number, style: Style): Event[] {
  const m = wrap(n);
  const loop = Math.floor(n / MEASURES) % LOOPS;
  const phrase = Math.floor(m / 4);
  const voice = PHRASES[loop][phrase];
  const chord = chordAt(m);
  const next = chordAt(m + 1);
  const out: Event[] = [];
  const add = (layer: Layer, at: number, len: number, note: number, vel: number) =>
    out.push({ layer, at, len, note, vel });
  const hit = (layer: "drums" | "perc", drum: Drum, at: number, vel: number, note = 0) =>
    out.push({ layer, at, len: 0, note, vel, drum });
  /** One loop in four thins out before the hook comes back. */
  const breakdown = loop === 3 && (m === 10 || m === 11);

  // ---- melody
  const tune = MELODY[m];
  if (style.lead === "float") {
    // Only the pillars of the tune, held long and an octave up. Still the same tune.
    if (voice !== "rest")
      tune
        .filter(([, , len], i) => i === 0 || len >= 2)
        .forEach(([at, note, len], i, all) => {
          const until = all[i + 1]?.[0] ?? POSITIONS;
          add("lead", at, Math.min(until - at, len + 3), midi(note) + (loop % 2 ? 12 : 0), 0.8);
        });
  } else if (voice === "lead")
    tune.forEach(([at, note, len], i) => {
      // Later loops leave out a passing note now and then.
      if (loop > 0 && len === 1 && i > 1 && dice(n, i) < 0.3) return;
      add("lead", at, len, midi(note), at === 0 || len >= 2 ? 0.95 : 0.75);
    });
  if (voice === "echo" && style.lead === "sing")
    // The keys answer with the hook, lower and without the lead.
    tune.forEach(([at, note, len]) => add("keys", at, len + 1, midi(note) - 12, 0.6));

  // Bells pick single notes out of the tune, late, like a memory of it.
  tune.forEach(([at, note, len], i) => {
    if ((i + m) % 2 === 0) add("bell", (at + 2) % POSITIONS, len + 2, midi(note) + 12, 0.7);
  });
  if (m % 4 === 3) add("bell", 12, 4, chord.bright[3] + 24, 0.45);

  // Brass leans on the groups and harmonizes the long notes.
  for (const at of GROUPS)
    chord.bright.slice(1).forEach((x) => add("brass", at, at === 0 ? 2.5 : 1, x, at ? 0.6 : 0.8));
  tune.forEach(([at, note, len]) => {
    if (len >= 2 && at > 0) add("brass", at, len, down(midi(note), chord), 0.55);
  });

  // ---- keys
  const inversion = (loop + phrase) % 2 ? chord.bright : chord.warm;
  const stab = (at: number, len: number, vel: number, drop = 0) =>
    inversion.forEach((x, i) => {
      if (i >= drop) add("keys", at + i * 0.012, len, x, vel * (i === 3 ? 1 : 0.86));
    });
  if (style.keys === "wide") {
    chord.full.forEach((x, i) => add("keys", i * 0.5, 13 - i * 0.5, x + (i > 2 ? 0 : 12), 0.6));
  } else if (style.keys === "easy") {
    stab(0, 5.5, 0.85);
    stab(6, 3.5, 0.6, 1);
    stab(m % 2 ? 11 : 10, 3, 0.65);
    // A little turn into the next chord.
    if (m % 4 === 1) add("keys", 9, 1, inversion[3] + 5, 0.5);
  } else if ((m + loop) % 2 === 0) {
    stab(0, 4.5, 0.95);
    stab(6, 1, 0.75);
    stab(9, 0.7, 0.55, 2);
    stab(10, 2.5, 0.85);
  } else {
    stab(0, 1.5, 0.85);
    stab(3, 0.8, 0.55, 2);
    stab(6, 3, 0.9);
    stab(10, 1, 0.65, 1);
    stab(12, 1.5, 0.75);
  }

  // ---- bass
  const r = chord.root;
  const lift = r + 12;
  // Every other measure steps into the next root instead of repeating the fifth.
  const lead = m % 2 ? approach(next.root, dice(n, 40) < 0.5 ? 1 : -1) : r + chord.fifth;
  if (style.bass === "long") {
    add("bass", 0, 5.5, r, 0.85);
    add("bass", 6, 3.5, r + chord.fifth, 0.6);
    add("bass", 10, 3.8, m % 2 ? r + chord.seventh : lift, 0.6);
  } else if (style.bass === "easy") {
    add("bass", 0, 2.6, r, 0.9);
    add("bass", 4, 1.5, r + chord.fifth, 0.6);
    add("bass", 6, 2.4, lift, 0.7);
    add("bass", 10, 2, r + chord.fifth, 0.7);
    add("bass", 13, 0.9, lead, 0.6);
  } else {
    add("bass", 0, 1.8, r, 1);
    add("bass", 3, 0.6, r, 0.75);
    if ((loop + m) % 4 !== 3) add("bass", 4, 1, r + chord.fifth, 0.8);
    add("bass", 6, 1.2, lift, 0.95);
    add("bass", 8, 1.3, r + chord.seventh, 0.85);
    if (dice(n, 41) < 0.35) add("bass", 9.5, 0.4, lift, 0.5);
    add("bass", 10, 0.8, r + chord.fifth, 0.9);
    add("bass", 11, 0.8, lift, 0.8);
    add("bass", 13, 0.8, lead, 0.8);
  }

  // ---- drums
  const fill = m === 7 || m === 15;
  if (style.drums === "float") {
    hit("drums", "kick", 0, 0.7);
    if (m % 2) hit("drums", "kick", 8, 0.45);
    hit("drums", "ghost", 10, 0.8);
    for (const at of [3, 7, 12]) hit("drums", "shaker", at, 0.5);
  } else if (!breakdown) {
    const light = style.drums === "light";
    for (const at of light ? [0, 8] : [0, 6, 8, 13])
      if (!(fill && at === 13)) hit("drums", "kick", at, at === 0 ? 1 : at === 13 ? 0.7 : 0.85);
    hit("drums", light ? "ghost" : "snare", 4, light ? 1 : 0.9);
    hit("drums", light ? "ghost" : "snare", 10, light ? 1 : 0.95);
    for (let at = 0; at < POSITIONS; at += 2)
      hit("drums", "hat", at, (GROUPS as readonly number[]).includes(at) ? 0.9 : 0.6);
    if (!light) {
      // Ghost notes between the beats are what make it funk.
      hit("drums", "ghost", 5.5, 0.4);
      hit("drums", "ghost", 11.5, 0.45);
      if (dice(n, 42) < 0.5) hit("drums", "ghost", 2.5, 0.3);
      hit("drums", (m + loop) % 4 === 1 ? "open" : "hat", 13, 0.55);
      if (style.drums === "drive")
        for (let at = 1.5; at < POSITIONS; at += 2) hit("drums", "hat", at, 0.32);
      if (fill)
        [11, 12, 12.5, 13, 13.5].forEach((at, i) =>
          hit("drums", m === 15 ? "tom" : "ghost", at, 0.6 + i * 0.08, m === 15 ? 5 - i * 2 : 0),
        );
    }
  } else hit("drums", "hat", 0, 0.5);

  for (const [at, vel, tune_] of [
    [1, 0.5, 0],
    [2.5, 0.35, 5],
    [5, 0.6, 5],
    [7, 0.7, 0],
    [9, 0.45, 5],
    [11.5, 0.5, 5],
    [12, 0.7, 0],
  ])
    hit("perc", "conga", at, vel, tune_);
  for (const at of (m + loop) % 2 ? [3, 8.5] : [3, 6.5, 12.5]) hit("perc", "wood", at, 0.5);
  for (let at = 0.5; at < POSITIONS; at++) hit("perc", "shaker", at, at % 2 === 0.5 ? 0.5 : 0.3);

  // ---- color
  // Pads re-voice on the second group, so they breathe instead of holding one block.
  chord.full.slice(1).forEach((x) => add("pads", 0, 6, x + (x < 53 ? 12 : 0), 0.7));
  chord.bright.forEach((x) => add("pads", 6, 8, x, 0.7));
  const tops = [chord.bright[1], chord.bright[2], chord.bright[3]];
  const chops: [number, number, number][] =
    (m + loop) % 2
      ? [
          [1, 0, 0.7],
          [2.5, 1, 0.5],
          [5, 2, 0.9],
          [7, 1, 0.6],
          [9.5, 1, 0.5],
          [12, 2, 0.8],
        ]
      : [
          [2, 1, 0.8],
          [4.5, 0, 0.5],
          [7, 2, 0.8],
          [9, 1, 0.6],
          [11.5, 0, 0.5],
          [12, 1, 0.8],
        ];
  for (const [at, i, vel] of chops) {
    add("pluck", at, 0.5, tops[i], vel);
    add("pluck", at, 0.5, tops[(i + 1) % 3] + 12 * Number(i === 2), vel * 0.7);
  }

  // Five notes against fourteen steps, so the pattern keeps turning over itself.
  const ladder = [
    ...chord.bright,
    chord.bright[0] + 12,
    chord.bright[1] + 12,
    chord.bright[2] + 12,
  ];
  const shape = [
    [0, 2, 4, 5, 3],
    [0, 3, 1, 4, 2, 5],
    [5, 4, 2, 0, 3],
    [0, 2, 1, 3, 2, 4, 5],
  ][loop];
  const gap = style.arp === "eighths" ? 1 : 0.5;
  for (let i = 0; i * gap < POSITIONS; i++) {
    const at = i * gap;
    if (style.arp === "orbit" && i % 7 === 5) continue;
    const accent = (GROUPS as readonly number[]).includes(at) ? 1 : at % 1 ? 0.5 : 0.7;
    const hop = style.arp === "orbit" && i % 5 === 3 ? 12 : 0;
    add("arp", at, gap, ladder[shape[i % shape.length]] + hop, accent);
  }
  for (let at = 0; at < POSITIONS; at++)
    add("pulse", at, 0.5, r + 24 + (at % 7 === 5 ? chord.fifth : 0), at % 2 ? 0.5 : 0.8);

  return out.sort((a, b) => a.at - b.at);
}

/** Lazier off-beats. Eighths lean back a little, sixteenths a little more. */
export function swung(at: number, swing: number): number {
  const half = at % 1;
  const eighth = Math.floor(at + 1e-6);
  if (Math.abs(half - 0.5) < 0.01) return at + swing * 0.9;
  return eighth % 2 ? at + swing : at;
}

// -------------------------------------------------------------------- stingers

export type Sting =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "perfect"
  | "legendaryHit"
  | "critical"
  | "power"
  | "combo"
  | "record"
  | "place"
  | "pack"
  | "induct";
export interface StingNote {
  /** Seconds after the call. */
  at: number;
  note: number;
  len: number;
  vel: number;
  voice: "keys" | "bell" | "brass" | "arp" | "pads";
}
const T = EIGHTH / 4;
/** Chord notes from `from` upward. */
export function climb(chord: Chord, from: number, count: number): number[] {
  const pcs = new Set(chord.full.map((x) => x % 12));
  const out: number[] = [];
  for (let n = from; out.length < count; n++) if (pcs.has(n % 12)) out.push(n);
  return out;
}
/** Short accents, built from whatever chord is sounding, so they always belong. */
export function sting(id: Sting, chord: Chord): StingNote[] {
  const run = (
    voice: StingNote["voice"],
    ns: number[],
    gap: number,
    len: number,
    vel: number,
    at = 0,
  ) => ns.map((note, i) => ({ at: at + i * gap, note, len, vel, voice }));
  const up = (from: number, count: number) => climb(chord, from, count);
  switch (id) {
    case "common":
      return run("keys", up(64, 1), 0, 0.4, 0.5);
    case "uncommon":
      return run("keys", up(67, 2), T * 1.5, 0.6, 0.6);
    case "rare":
      return [
        ...run("keys", up(67, 4), T, 0.8, 0.65),
        ...run("bell", up(84, 1), 0, 1.2, 0.5, T * 4),
      ];
    case "epic":
      return [
        ...run(
          "keys",
          chord.full.map((x) => x + 12),
          0,
          1.6,
          0.55,
        ),
        ...run("bell", up(74, 6), T, 1.2, 0.5, T),
      ];
    case "legendary":
      return [
        ...run("brass", up(60, 4), 0, T * 5, 0.8),
        ...run("brass", up(64, 4), 0, T * 14, 0.9, T * 6),
        ...run("bell", up(79, 7), T, 1.6, 0.6, T * 6),
      ];
    case "mythic":
      return [
        ...run(
          "pads",
          chord.full.map((x) => x + 12),
          0,
          3,
          1,
        ),
        ...run("arp", up(60, 12), T, 0.6, 0.9),
        ...run("bell", up(81, 7), T * 2, 2, 0.6, T * 8),
        ...run("brass", up(62, 4), 0, 1.6, 0.7, T * 12),
      ];
    case "perfect":
      return run("brass", up(67, 3), T, 0.5, 0.75);
    case "legendaryHit":
      return [
        ...run("brass", up(65, 5), T, 0.9, 0.85),
        ...run("bell", up(84, 4), T, 1.2, 0.6, T * 5),
      ];
    case "critical":
      return [
        ...run("brass", up(57, 5), 0, 0.7, 0.9),
        ...run("arp", up(72, 6), T * 0.75, 0.4, 0.8, T * 2),
      ];
    case "power":
      return run("bell", up(76, 2), T, 0.5, 0.45);
    case "combo":
      return run("bell", up(79, 4), T, 0.7, 0.55);
    case "record":
      return [
        ...run("brass", up(64, 4), T * 2, 0.35, 0.8),
        ...run("brass", up(67, 4), 0, 1.3, 0.85, T * 8),
        ...run("bell", up(84, 5), T, 1.4, 0.5, T * 8),
      ];
    case "place":
      return run("bell", up(74, 4), T * 2, 1, 0.55);
    case "pack":
      return run("arp", up(69, 5), T, 0.6, 0.9);
    case "induct": {
      // The first four notes of the hook, broadened into a fanfare. It brings its own chords.
      const line: [number, string, number][] = [
        [0, "A4", 2],
        [3, "C5", 1],
        [5, "E5", 2],
        [8, "D5", 2],
        [11, "E5", 1],
        [12, "G5", 1],
        [13, "A5", 6],
      ];
      const beds: [number, Chord, number][] = [
        [0, CHORDS.Dm9, 7],
        [8, CHORDS.G9, 4.5],
        [13, CHORDS.Am9, 7],
      ];
      const e = EIGHTH * 0.72;
      return [
        ...line.flatMap(([at, n, len]) => [
          { at: at * e, note: midi(n), len: len * e, vel: 0.95, voice: "brass" as const },
          { at: at * e, note: midi(n) + 12, len: len * e + 0.5, vel: 0.5, voice: "bell" as const },
        ]),
        ...beds.flatMap(([at, c, len]) =>
          c.bright.map((note) => ({
            at: at * e,
            note,
            len: len * e,
            vel: 0.6,
            voice: "brass" as const,
          })),
        ),
        ...climb(CHORDS.Am9, 81, 7).map((note, i) => ({
          at: 13 * e + i * T,
          note,
          len: 1.6,
          vel: 0.5,
          voice: "bell" as const,
        })),
      ];
    }
  }
}
