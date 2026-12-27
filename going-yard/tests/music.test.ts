import { describe, expect, it } from "vitest";
import { SONGS, chordOf, parseBar } from "../src/audio/music";

describe("soundtrack", () => {
  for (const [name, song] of Object.entries(SONGS))
    for (const [id, s] of Object.entries(song.sections))
      it(`${name} ${id}: every bar is full and its strong beat fits the chord`, () => {
        expect(s.chords).toHaveLength(8);
        expect(s.lead).toHaveLength(8);
        s.lead.forEach((bar, i) => {
          const notes = parseBar(bar);
          expect(
            notes.reduce((n, x) => n + x.len, 0),
            bar,
          ).toBe(16);
          const { root, tones } = chordOf(s.chords[i].split(" ")[0]);
          const first = notes[0].note;
          if (first !== null) expect(tones, bar).toContain((((first - root) % 12) + 12) % 12);
        });
      });
});
