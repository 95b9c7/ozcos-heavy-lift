import { describe, expect, it } from "vitest";
import { CARD, CARDS, GEAR, UNIQUES, type UniqueId } from "../src/config/cards";
import { EVOLVE, FORM, TOP_FORM, YARD_CHARGES, baseId, formId } from "../src/config/evolve";
import { MOD_COUNT } from "../src/config/packs";
import { RANKS } from "../src/config/ranks";
import { Rng } from "../src/core/rng";
import { autoplay } from "../src/sim/career";
import { Flight } from "../src/sim/flight";
import { formOf, itemMods, outfit, shapeOf } from "../src/sim/gear";
import { launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import * as loot from "../src/state/loot";
import { exportSave, importSave, newSave, validate } from "../src/state/save";

const special = CARDS.filter((c) => c.unique);
/** A save with one copy that has everything it needs, and a spare. */
const ready = (card = "p-thunder") => {
  const s = newSave();
  s.loot.dice = 5;
  s.allTimeFt = s.bestFt = 1e9;
  s.loot.tokens = 1e6;
  s.xp = RANKS[6].xp;
  s.inductions = 3;
  const id = loot.craft(s, card)!;
  loot.craft(s, card);
  const g = loot.find(s, id)!;
  Object.assign(g, { level: 5, feat: 1e5 });
  return { s, id, g };
};
const full = (card: string) => {
  const r = ready(card);
  loot.evolve(r.s, r.id);
  loot.craft(r.s, card);
  loot.evolve(r.s, r.id);
  loot.wear(r.s, r.id);
  return r;
};

describe("Equipment evolution", () => {
  it("covers every special card, with its own name, look and words for each form", () => {
    expect(special.map((c) => c.unique).sort()).toEqual(Object.keys(EVOLVE).sort());
    expect(new Set(special.flatMap((c) => EVOLVE[c.unique!].names)).size).toBe(special.length * 2);
    for (const c of special)
      for (const n of [1, 2]) {
        const form = GEAR[formId(c.id, n)];
        expect(form.slot).toBe(c.slot);
        expect(form.look.tier).toBe(n);
        expect(form.look.main).not.toBe(c.look.main);
        expect(baseId(form.id)).toBe(c.id);
        expect(EVOLVE[c.unique!].texts[n - 1]).not.toBe(UNIQUES[c.unique!].text);
      }
  });

  it("needs every requirement, and takes nothing when one is missing", () => {
    const short: [string, (r: ReturnType<typeof ready>) => void][] = [
      ["mission", (r) => (r.g.feat = 1)],
      ["level", (r) => (r.g.level = 4)],
      ["copy", (r) => (r.s.loot.items = [r.g])],
      ["rank", (r) => (r.s.xp = 0)],
      ["tokens", (r) => (r.s.loot.tokens = 10)],
    ];
    for (const [name, spoil] of short) {
      const r = ready();
      spoil(r);
      const before = JSON.stringify(r.s);
      expect(loot.evolve(r.s, r.id), name).toBe(false);
      expect(JSON.stringify(r.s), name).toBe(before);
    }
    expect(loot.evolve(ready().s, "g999")).toBe(false);
  });

  it("keeps the copy, its level and its rolls, and adds one good modifier", () => {
    const { s, id, g } = ready();
    const mods = structuredClone(g.mods);
    const had = s.loot.tokens;
    expect(loot.evolve(s, id)).toBe(true);
    expect(s.loot.items).toEqual([g]);
    expect(g.level).toBe(5);
    expect(g.mods.slice(0, mods.length)).toEqual(mods);
    expect(g.mods).toHaveLength(mods.length + 1);
    expect(new Set(g.mods.map((m) => m[0])).size).toBe(g.mods.length);
    expect(g.mods.at(-1)![1]).toBeGreaterThanOrEqual(0.5);
    expect(had - s.loot.tokens).toBe(FORM.tokens.legendary![0]);
    expect(shapeOf(g).name).toBe("Thunderstick Ascended");
  });

  it("asks for three inductions before the last form, and stops there", () => {
    const { s, id, g } = ready();
    loot.evolve(s, id);
    loot.craft(s, g.card);
    s.inductions = 2;
    expect(loot.evolve(s, id)).toBe(false);
    s.inductions = 3;
    expect(loot.evolve(s, id)).toBe(true);
    expect(shapeOf(g).name).toBe("Cosmic Thunderstick");
    loot.craft(s, g.card);
    expect(loot.evolveNeeds(s, g)).toBeNull();
    expect(loot.evolve(s, id)).toBe(false);
  });

  it("lets an earlier form be worn, exactly as it was", () => {
    const { s, id, g } = ready();
    const before = itemMods(g);
    loot.wear(s, id);
    loot.evolve(s, id);
    expect(outfit(s).bat).toBe("p-thunder+1");
    expect(computeStats(s).forms.thunder).toBe(1);
    expect(loot.setForm(s, id, 0)).toBe(true);
    expect(itemMods(g)).toEqual(before);
    expect(outfit(s).bat).toBe("p-thunder");
    expect(computeStats(s).forms.thunder).toBeUndefined();
    expect(loot.setForm(s, id, 2)).toBe(false);
  });

  it("is a trade: less of the fixed bonus in every later form", () => {
    for (const c of special) {
      const { s, id, g } = full(c.id);
      g.mods = [];
      const [key] = Object.keys(c.mods) as (keyof typeof c.mods)[];
      const at = [0, 1, 2].map((f) => (loot.setForm(s, id, f), itemMods(g)[key]!));
      expect(at[0]).toBeGreaterThan(at[1]);
      expect(at[1]).toBeGreaterThan(at[2]);
    }
  });

  it("never lets an evolved card be scrapped or used up", () => {
    const { s, id, g } = ready();
    loot.evolve(s, id);
    s.loot.guard = null;
    expect(loot.scrap(s, [id])).toBe(0);
    const other = loot.find(s, loot.craft(s, g.card)!)!;
    expect(loot.mergeable(s, other)).not.toContain(g);
  });

  it("counts missions only for what is worn", () => {
    const { s, id, g } = ready();
    g.feat = 0;
    const f = new Flight(
      launchFor("perfect", 0, computeStats(s), new Rng(1)),
      computeStats(s),
      1,
      [],
    );
    loot.practise(s, f, false);
    expect(g.feat).toBe(0);
    loot.wear(s, id);
    loot.practise(s, f, false);
    expect(g.feat).toBe(1);
  });

  it("survives saving, codes and damage, and leaves older saves alone", () => {
    const { s, g } = full("m-quantum");
    expect(validate(JSON.parse(JSON.stringify(s)))!.loot.items).toEqual(s.loot.items);
    expect(importSave(exportSave(s))!.loot.items).toEqual(s.loot.items);
    const bad = JSON.parse(JSON.stringify(s));
    Object.assign(bad.loot.items[0], { stage: 99, form: 50, feat: -4 });
    const fixed = validate(bad)!.loot.items[0];
    expect(fixed.stage).toBe(TOP_FORM);
    expect(formOf(fixed)).toBe(TOP_FORM);
    expect(fixed.mods).toHaveLength(MOD_COUNT.mythic + 2);
    // A copy from before evolution, and a plain card that claims a form.
    const old = JSON.parse(JSON.stringify(ready().s));
    for (const i of old.loot.items) delete i.feat;
    const back = validate(old)!;
    expect(back.loot.items).toEqual(old.loot.items);
    const plain = JSON.parse(JSON.stringify(ready("p-cannon").s));
    plain.loot.items[0].stage = 2;
    expect(validate(plain)!.loot.items[0].stage).toBeUndefined();
    expect(CARD[g.card].unique).toBe("quantum");
  });

  it("gives the double abilities a second go, and no third", () => {
    const count = (card: string, id: UniqueId, form: number) => {
      const { s, id: copy } = full(card);
      loot.setForm(s, copy, form);
      const stats = computeStats(s);
      let most = 0;
      for (let i = 0; i < 40; i++) {
        const f = new Flight(launchFor("great", 0, stats, new Rng(i)), stats, 100 + i, []);
        let n = 0;
        const step = f.step.bind(f);
        f.step = (dt) => {
          step(dt);
          n += f.events.filter((e) => e.t === "unique" && e.id === id).length;
        };
        autoplay(f, new Rng(i), 0.5);
        expect(Number.isFinite(f.feet)).toBe(true);
        most = Math.max(most, n);
      }
      return most;
    };
    expect([0, 1, 2].map((n) => count("m-phoenix", "phoenix", n))).toEqual([1, 1, 2]);
    expect([0, 1, 2].map((n) => count("m-quantum", "quantum", n))).toEqual([1, 1, 2]);
  });

  it("helps in the Infinite Yard, up to a limit", () => {
    const { s } = full("p-thunder");
    const plain = computeStats(s).charges;
    s.world = "infinite";
    expect(computeStats(s).charges).toBe(plain + 1);
    for (const c of ["b-rubber", "d-wind", "x-moon"]) {
      const { g } = full(c);
      g.id = `g9${s.loot.items.length}`;
      s.loot.items.push(g);
      s.equipped[CARD[c].slot] = g.id;
    }
    // Set pieces can lend charges of their own, so compare with the same outfit on Earth.
    const yard = computeStats(s).charges;
    s.world = "earth";
    expect(yard - computeStats(s).charges).toBe(YARD_CHARGES);
  });
});
