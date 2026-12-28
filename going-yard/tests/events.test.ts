import { describe, expect, it } from "vitest";
import { EVENTS, EVENT_RULES } from "../src/config/events";
import { PHYSICS } from "../src/config/balance";
import { Rng } from "../src/core/rng";
import { payout } from "../src/sim/economy";
import { eventFor } from "../src/sim/events";
import { Flight, type FlightRules } from "../src/sim/flight";
import { type Ghost, HZ, Recorder, ghostAt, readGhost } from "../src/sim/ghost";
import { launchFor } from "../src/sim/hitting";
import { computeStats } from "../src/sim/stats";
import { Progress } from "../src/state/progress";
import { SaveManager, exportSave, importSave, newSave, validate } from "../src/state/save";

const stats = computeStats(newSave());
const strong = computeStats({ ...newSave(), rings: 40 });
const flight = (seed: number, rules: FlightRules = {}, s = stats) =>
  new Flight(launchFor("perfect", 0, s, new Rng(seed)), s, seed, ["rocket"], rules);
const finish = (f: Flight, rec?: Recorder) => {
  rec?.sample(f);
  while (!f.done && f.time < 200) {
    f.step(PHYSICS.fixedDt);
    rec?.sample(f);
    for (const e of f.events) rec?.mark(e);
    f.events.length = 0;
    if (f.vy < 0 && f.timeToGround() < 0.06) f.tap();
  }
  return f;
};
const career = (attempts: number, allTimeFt = 1e6, worldSeed = 7) => ({
  worldSeed,
  allTimeFt,
  stats: { attempts },
});

describe("world events: when", () => {
  it("come once in every eight hits, never back to back, never to a beginner", () => {
    for (let seed = 1; seed < 30; seed++) {
      const at = Array.from({ length: 400 }, (_, n) => n).filter((n) =>
        eventFor(career(n, 1e6, seed)),
      );
      expect(at.length).toBe(49);
      expect(at[0]).toBeGreaterThanOrEqual(EVENT_RULES.after);
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(2);
    }
  });
  it("cannot be changed by reloading or missing", () => {
    const s = newSave();
    s.stats.attempts = 60;
    s.allTimeFt = 1e5;
    for (let i = 0; i < 16; i++, s.stats.attempts++) {
      const now = eventFor(s);
      s.stats.misses += 5;
      expect(eventFor(validate(JSON.parse(JSON.stringify(s)))!)).toBe(now);
    }
  });
  it("shows every kind before repeating, and only kinds that are open", () => {
    const seen = Array.from({ length: 72 }, (_, n) => eventFor(career(n + 64))).filter(Boolean);
    expect(new Set(seen.slice(0, 8)).size).toBe(8);
    for (let n = 0; n < 300; n++) {
      const e = eventFor(career(n, 500));
      if (e) expect(EVENTS.find((x) => x.id === e)!.unlockFt).toBeLessThanOrEqual(500);
    }
  });
});

describe("world events: what", () => {
  it("leaves an ordinary hit exactly as it was", () => {
    const a = finish(flight(4));
    const b = finish(flight(4, { event: null }));
    const c = finish(flight(4, { event: "golden" }));
    expect(b.x).toBe(a.x);
    expect(c.x).toBe(a.x);
  });
  it("plays the same way twice, and always ends", () => {
    for (const { id } of EVENTS)
      for (const s of [stats, strong]) {
        const a = finish(flight(11, { event: id }, s));
        const b = finish(flight(11, { event: id }, s));
        expect(a.done, id).toBe(true);
        expect(a.time).toBeLessThan(110);
        expect(a.x).toBe(b.x);
      }
  });
  it("keeps to its limits", () => {
    for (let seed = 1; seed < 40; seed++) {
      expect(finish(flight(seed, { event: "portal" }, strong)).touched.portal ?? 0).toBeLessThan(3);
      const plain = finish(flight(seed, {}, strong)).gems;
      expect(finish(flight(seed, { event: "jackpot" }, strong)).gems).toBeLessThanOrEqual(
        plain + EVENT_RULES.jackpot.most + 12,
      );
    }
  });
  it("Golden Hour doubles pickups and nothing else", () => {
    const pitch = { bonus: 0, name: "Fastball" };
    for (let seed = 1; seed < 12; seed++) {
      const plain = payout(finish(flight(seed)), pitch, 1e9, 15);
      const gold = payout(finish(flight(seed, { event: "golden" })), pitch, 1e9, 15);
      const picked = plain.lines
        .filter((l) => /coin|jackpot/.test(l.label))
        .reduce((t, l) => t + l.amount, 0);
      const extra = gold.lines.find((l) => l.label === "Golden Hour")?.amount ?? 0;
      expect(extra).toBeCloseTo(picked, 5);
    }
  });
  it("Supercharged gives two more Power Bounces", () => {
    expect(flight(1, { event: "supercharged" }).charges).toBe(flight(1).charges + 2);
  });
});

describe("ghost", () => {
  const record = (seed: number, s = strong): { f: Flight; g: Ghost } => {
    const f = flight(seed, {}, s);
    const rec = new Recorder();
    finish(f, rec);
    return { f, g: rec.finish(f, null) };
  };
  it("follows the real hit within a quarter of a unit, and lands on its mark", () => {
    const f = flight(3, {}, strong);
    const rec = new Recorder();
    const real: [number, number][] = [];
    rec.sample(f);
    let next = 1 / HZ;
    while (!f.done) {
      f.step(PHYSICS.fixedDt);
      rec.sample(f);
      f.events.length = 0;
      if (f.time + 1e-9 >= next) {
        real.push([f.x, f.y]);
        next += 1 / HZ;
      }
    }
    const t = readGhost(rec.finish(f, null))!;
    real.forEach(([x, y], i) => {
      expect(Math.abs(t.x[i + 1] - x)).toBeLessThan(0.25);
      expect(Math.abs(t.y[i + 1] - y)).toBeLessThan(0.25);
    });
    expect(ghostAt(t, 999)).toMatchObject({ done: true });
    expect(Math.abs(ghostAt(t, 999).x - f.x)).toBeLessThan(0.25);
  });
  it("stays small and readable, even for the longest hits", () => {
    for (let seed = 1; seed < 20; seed++) {
      const { g } = record(seed);
      expect(JSON.stringify(g).length).toBeLessThan(6000);
      const t = readGhost(g)!;
      expect(t.marks.length).toBeGreaterThan(0);
    }
  });
  it("survives a save code, and a damaged one is dropped without harming the save", () => {
    const s = newSave();
    s.coins = 77;
    s.ghost = record(2).g;
    s.events = { golden: 3 };
    const back = importSave(exportSave(s))!;
    expect(back.ghost).toEqual(s.ghost);
    expect(back.events).toEqual({ golden: 3 });
    const bad = JSON.parse(JSON.stringify(s));
    bad.ghost.path = "nonsense!!";
    expect(validate(bad)).toMatchObject({ ghost: null, coins: 77 });
    delete bad.ghost;
    delete bad.events;
    delete bad.settings.ghost;
    expect(validate(bad)).toMatchObject({ ghost: null, events: {}, settings: { ghost: true } });
  });
  it("keeps the best hit of the career and starts again after an induction", () => {
    const p = new Progress(new SaveManager(null));
    const pitch = { kind: "fastball", name: "Fastball", bonus: 0, flight: 1, bend: 0 } as never;
    const far = record(5);
    const near = record(5, stats);
    p.settle(near.f, pitch, 1, near.g);
    expect(p.data.ghost).toBe(near.g);
    p.settle(far.f, pitch, 1, far.g);
    p.settle(near.f, pitch, 1, near.g);
    expect(p.data.ghost).toBe(far.g);
    p.data.hallReady = true;
    p.data.events = { ufo: 2 };
    p.induct();
    expect(p.data.ghost).toBeNull();
    expect(p.data.events).toEqual({ ufo: 2 });
  });
});
