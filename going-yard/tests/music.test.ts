import { DIAMOND, PLACES as WORLDS } from "../src/config/places";
import { describe, expect, it } from "vitest";
import { BIOMES } from "../src/config/biomes";
import {
  CHORDS,
  type ChordId,
  EIGHTH,
  LAYERS,
  LOOPS,
  MEASURE,
  MEASURES,
  MELODY,
  PROGRESSION,
  SCALE,
  type Sting,
  chordAt,
  compose,
  midi,
  sting,
} from "../src/audio/score";
import { PLACES, type PlaceId, THEMES, type Theme, mixFor, placeOf } from "../src/audio/themes";
import { newSave, validate } from "../src/state/save";

const styles = [
  ...Object.values(THEMES).map((t) => t.style),
  ...(Object.keys(PLACES) as PlaceId[]).map(
    (place) => mixFor({ theme: "flight", place, energy: 1 }).style,
  ),
];

describe("Out of the Park", () => {
  it("is sixteen 7/4 measures at 112 BPM, a minute a loop", () => {
    expect(MEASURE).toBeCloseTo((60 / 112) * 7);
    expect(MEASURE * MEASURES).toBeCloseTo(60, 0);
    expect(PROGRESSION).toHaveLength(MEASURES);
    expect(MELODY).toHaveLength(MEASURES);
  });
  it("keeps the signature exactly as written", () => {
    expect(MELODY[0]).toEqual([
      [0, "A4", 2],
      [3, "C5", 1],
      [5, "E5", 2],
      [8, "D5", 2],
      [11, "A4", 1],
      [13, "G4", 1],
    ]);
    expect(CHORDS.Dm9.full).toEqual(["D3", "F3", "A3", "C4", "E4"].map(midi));
  });
  it("sings one note at a time, inside the measure, in D Dorian", () => {
    MELODY.forEach((bar, m) => {
      let end = 0;
      for (const [at, note, len] of bar) {
        expect(at, `measure ${m + 1}`).toBeGreaterThanOrEqual(end);
        end = at + len;
        expect(SCALE).toContain(midi(note) % 12);
      }
      expect(end).toBeLessThanOrEqual(14);
    });
  });
  it("never holds a melody note a semitone above a chord note", () => {
    MELODY.forEach((bar, m) => {
      const chord = chordAt(m).full.map((n) => n % 12);
      for (const [, note, len] of bar) {
        const pc = midi(note) % 12;
        if (len < 2 || chord.includes(pc)) continue;
        expect(chord, `measure ${m + 1} ${note}`).not.toContain((pc + 11) % 12);
      }
    });
  });
  it("moves no voice of the piano more than a fourth between chords", () => {
    for (const v of ["warm", "bright"] as const)
      for (let m = 0; m < MEASURES; m++) {
        const [a, b] = [chordAt(m)[v], chordAt(m + 1)[v]];
        a.forEach((n, i) => expect(Math.abs(n - b[i]), `${m + 1} ${v}`).toBeLessThanOrEqual(5));
      }
  });
  it("stays in key and in the bar for every arrangement, over all four loops", () => {
    for (const style of styles)
      for (let n = 0; n < MEASURES * LOOPS; n++)
        for (const e of compose(n, style)) {
          expect(LAYERS).toContain(e.layer);
          expect(e.at).toBeGreaterThanOrEqual(0);
          expect(e.at).toBeLessThan(14.1);
          expect(e.vel).toBeLessThanOrEqual(1);
          if (!e.drum) expect(SCALE, `${e.layer} ${n} ${e.note}`).toContain(e.note % 12);
        }
  });
  it("repeats itself exactly, but varies from loop to loop", () => {
    const s = THEMES.ballpark.style;
    expect(compose(5, s)).toEqual(compose(5, s));
    const loops = [0, 1, 2, 3].map((l) => JSON.stringify(compose(l * MEASURES + 4, s)));
    expect(new Set(loops).size).toBe(4);
  });
  it("rests the lead for part of the time", () => {
    let sung = 0;
    for (let n = 0; n < 64; n++)
      if (compose(n, THEMES.ballpark.style).some((e) => e.layer === "lead")) sung++;
    expect(sung).toBeGreaterThan(24);
    expect(sung).toBeLessThan(48);
  });
  it("builds every accent from the chord that is sounding", () => {
    const ids: Sting[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
    ids.push("perfect", "legendaryHit", "critical", "power", "combo", "record", "place", "pack");
    for (const id of ids)
      for (const c of Object.keys(CHORDS) as ChordId[]) {
        const pcs = CHORDS[c].full.map((n) => n % 12);
        const notes = sting(id, CHORDS[c]);
        expect(notes.length).toBeGreaterThan(0);
        for (const n of notes) expect(pcs, `${id} on ${c}`).toContain(n.note % 12);
      }
  });
  it("starts the induction fanfare with the hook", () => {
    const top = sting("induct", CHORDS.Dm9).filter((n) => n.vel === 0.95);
    expect(top.slice(0, 4).map((n) => n.note)).toEqual(["A4", "C5", "E5", "D5"].map(midi));
    expect(top[1].at / top[2].at).toBeCloseTo(3 / 5);
    expect(EIGHTH).toBeGreaterThan(0.2);
  });
});

describe("arrangements", () => {
  it("gives every environment a place", () => {
    const listed = Object.values(PLACES).flatMap((p) => p.biomes);
    expect(listed.sort()).toEqual([...BIOMES, ...WORLDS, DIAMOND].map((b) => b.id).sort());
    expect(placeOf("moon")).toBe("gloop");
  });
  it("drifts outward from the ballpark and trades drums for pads", () => {
    const far = ["neighborhood", "clouds", "orbit", "interstellar"] as PlaceId[];
    const mixes = far.map((place) => mixFor({ theme: "flight", place, energy: 0.5 }));
    for (let i = 1; i < mixes.length; i++) {
      expect(mixes[i].gain.pads).toBeGreaterThan(mixes[i - 1].gain.pads);
      expect(PLACES[far[i]].cosmos).toBeGreaterThan(PLACES[far[i - 1]].cosmos);
    }
    expect(mixes[3].gain.drums).toBeLessThan(mixes[0].gain.drums);
    for (const m of mixes) expect(m.gain.lead).toBeGreaterThan(0.3);
  });
  it("gets busier with energy, and keeps menus the same everywhere", () => {
    const at = (energy: number) => mixFor({ theme: "flight", place: "city", energy }).gain;
    for (const l of ["perc", "pluck", "arp"] as const) expect(at(1)[l]).toBeGreaterThan(at(0)[l]);
    for (const theme of ["clubhouse", "packs", "hall"] as Theme[])
      expect(mixFor({ theme, place: "interstellar", energy: 1 })).toBe(THEMES[theme]);
  });
  it("keeps the music switches in the save, and turns them on for older saves", () => {
    const s = newSave();
    s.settings.musicOn = false;
    s.settings.adaptiveMusic = false;
    const back = validate(JSON.parse(JSON.stringify(s)))!;
    expect(back.settings).toMatchObject({ musicOn: false, sfxOn: true, adaptiveMusic: false });
    const old = JSON.parse(JSON.stringify(newSave()));
    for (const k of ["musicOn", "sfxOn", "adaptiveMusic"]) delete old.settings[k];
    old.settings.music = 0.25;
    expect(validate(old)!.settings).toMatchObject({ music: 0.25, musicOn: true, sfxOn: true });
  });
});
