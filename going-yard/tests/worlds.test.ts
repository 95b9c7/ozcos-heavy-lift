import { afterEach, describe, expect, it } from "vitest";
import { BIOMES, ROUTE, setRoute } from "../src/config/biomes";
import { FEATS, HALL, placesOf } from "../src/config/hall";
import { ITEMS } from "../src/config/equipment";
import { OBJECTS } from "../src/config/objects";
import { PLACES, ROUTES, RULES, SLOT, WORLDS } from "../src/config/places";
import { LANDMARKS, OBJECT_MODELS, PROPS } from "../src/render/models";
import { placeOf } from "../src/audio/themes";
import { BIOME_START } from "../src/sim/distance";
import { Flight } from "../src/sim/flight";
import { launchFor } from "../src/sim/hitting";
import { Rng } from "../src/core/rng";
import { computeStats } from "../src/sim/stats";
import { routeFor, yardRoute } from "../src/sim/yard";
import { Progress } from "../src/state/progress";
import { SaveManager, exportSave, importSave, newSave, validate } from "../src/state/save";

afterEach(() => setRoute());
const progress = () => {
  const p = new Progress(new SaveManager(null));
  p.data = newSave();
  return p;
};
const drop = (place: string, over: Partial<Flight> = {}) => {
  const p = PLACES.find((x) => x.id === place)!;
  const i = BIOMES.findIndex((b) => b.id === SLOT[place]);
  setRoute(BIOMES.map((b, k) => (k === i ? p : b)));
  const f = new Flight(
    launchFor("great", 0, computeStats(newSave()), new Rng(60)),
    computeStats(newSave()),
    5,
    [],
    { empty: true },
  );
  Object.assign(f, { x: BIOME_START[i] + 60, y: 40, vx: 60, vy: 20, ...over });
  return f;
};
const fly = (f: Flight, seconds: number) => {
  const rules: string[] = [];
  for (let t = 0; t < seconds * 120 && !f.done; t++) {
    f.step(1 / 120);
    for (const e of f.events) if (e.t === "rule") rules.push(e.id);
    f.events.length = 0;
  }
  return rules;
};

describe("other worlds", () => {
  it("adds fifteen places, each with its own scenery, things to hit and rule", () => {
    expect(PLACES).toHaveLength(15);
    expect(new Set(PLACES.map((p) => p.rule)).size).toBe(15);
    expect(new Set(PLACES.map((p) => p.landmark)).size).toBe(15);
    expect(new Set(PLACES.map((p) => p.sky.join())).size).toBe(15);
    for (const p of PLACES) {
      for (const [id] of p.props) expect(PROPS[id], id).toBeTypeOf("function");
      expect(LANDMARKS[p.landmark!]).toBeDefined();
      for (const id of [...Object.keys(p.objects), ...Object.keys(p.air)]) {
        expect(OBJECTS[id as never], id).toBeDefined();
        expect(OBJECT_MODELS[id], id).toBeTypeOf("function");
      }
      const roles = Object.keys(p.objects).map((k) => OBJECTS[k as keyof typeof OBJECTS].role);
      expect(roles.filter((r) => r === "launch").length, p.id).toBeGreaterThan(1);
      expect(RULES[p.rule!]).toBeDefined();
      if (p.id !== "neonhood") expect(placeOf(p.id), p.id).not.toBe("neighborhood");
    }
  });
  it("keeps every stretch as long as it was in every world", () => {
    for (const r of [...Object.values(ROUTES), yardRoute(3, 0, 5), yardRoute(9, 900, 15)]) {
      expect(r).toHaveLength(BIOMES.length);
      expect(r.map((b) => [b.ft, b.len])).toEqual(BIOMES.map((b) => [b.ft, b.len]));
      expect(new Set(r.map((b) => b.id)).size).toBe(BIOMES.length);
    }
    for (const w of ["parallel", "multiverse", "beyond"] as const)
      expect(placesOf(w)).toHaveLength(5);
    expect(ROUTES.multiverse.filter((b) => SLOT[b.id])).toHaveLength(10);
  });
  it("applies its rules in flight, a limited number of times", () => {
    expect(fly(drop("inverted"), 1).filter((r) => r === "canopy").length).toBeGreaterThan(0);
    expect(fly(drop("volcanic"), 40)).toContain("eruption");
    expect(fly(drop("celestial"), 40)).toContain("grace");
    expect(fly(drop("cosmicsea"), 60)).toContain("bubbles");
    const flips = fly(drop("skycity"), 60).filter((r) => r === "flip").length;
    expect(flips).toBeGreaterThan(0);
    expect(flips).toBeLessThanOrEqual(6);
    const f = drop("islands", { y: 300, vy: -60 });
    fly(f, 2);
    expect(f.vy).toBeGreaterThan(-40);
  });
  it("always ends a hit, whatever the rules", () => {
    for (let seed = 1; seed <= 12; seed++) {
      setRoute(yardRoute(seed, 2000, 15));
      const f = new Flight(
        launchFor("perfect", 0, computeStats(newSave()), new Rng(130)),
        computeStats(newSave()),
        seed,
        [],
      );
      for (let i = 0; i < 120 * 400 && !f.done; i++) f.step(1 / 120);
      expect(f.done, `seed ${seed}`).toBe(true);
      expect(Number.isFinite(f.x)).toBe(true);
    }
  });
});

describe("the Infinite Yard", () => {
  it("is fixed by the save, changes with every hit and grows stranger", () => {
    const s = {
      world: "infinite" as const,
      worldSeed: 4,
      yard: 0,
      biomes: 9,
      stats: { attempts: 7 },
    };
    const names = (x: typeof s) =>
      routeFor(x)
        .map((b) => b.id + (b.twist ?? ""))
        .join();
    expect(names(s)).toBe(names({ ...s }));
    expect(names({ ...s, stats: { attempts: 8 } })).not.toBe(names(s));
    const twists = (yard: number) => {
      let n = 0;
      for (let i = 0; i < 200; i++) n += yardRoute(i, yard, 9).filter((b) => b.twist).length;
      return n;
    };
    expect(twists(1000)).toBeGreaterThan(twists(0) * 2);
  });
  it("sometimes holds the Perfect Diamond, within reach", () => {
    let found = 0;
    for (let i = 0; i < 1000; i++) {
      const at = yardRoute(i, 0, 6).findIndex((b) => b.id === "diamond");
      if (at >= 0) found++;
      expect(at).toBeLessThanOrEqual(7);
    }
    expect(found).toBeGreaterThan(60);
    expect(found).toBeLessThan(150);
  });
});

describe("Hall tiers", () => {
  it("opens worlds and finishes only with enough inductions", () => {
    const p = progress();
    for (const w of WORLDS.slice(1)) {
      p.data.inductions = w.inductions - 1;
      expect(p.travelTo(w.id)).toBe(false);
      p.data.inductions = w.inductions;
      expect(p.travelTo(w.id)).toBe(true);
      expect(HALL.find((t) => t.world === w.id)!.inductions).toBe(w.inductions);
    }
    p.data.inductions = 3;
    expect(p.engrave({ finish: "solar" })).toBe(false);
    expect(p.engrave({ finish: "neon", emblem: "star" })).toBe(true);
    expect(p.data.plaque).toEqual({ finish: "neon", emblem: "star" });
  });
  it("records places seen, pays each feat once and keeps it all through an induction", () => {
    const p = progress();
    p.data.inductions = 3;
    p.travelTo("parallel");
    setRoute(ROUTES.parallel);
    const f = drop("abandoned");
    setRoute(ROUTES.parallel);
    fly(f, 200);
    f.furthestBiome = 10;
    const r = p.settle(f, { bonus: 0, name: "x" } as never, 1);
    expect(p.data.visited.sort()).toEqual(placesOf("parallel").sort());
    expect(r.discovered).toContain("Neon Neighborhood");
    expect(p.data.loot.claimed).toContain("tour-parallel");
    expect(p.data.owned).toContain("trail-parallel");
    p.data.equipped.trail = "trail-parallel";
    p.data.hallReady = true;
    p.induct();
    expect(p.data.world).toBe("parallel");
    expect(p.data.visited).toHaveLength(5);
    expect(p.data.equipped.trail).toBe("trail-parallel");
  });
  it("has a reward behind every souvenir", () => {
    for (const i of ITEMS.filter((x) => x.feat)) {
      expect(FEATS.map((f) => f.id)).toContain(i.feat);
      expect(i.mods).toEqual({});
    }
  });
  it("loads older saves on Earth, and mends anything it can't trust", () => {
    const old = JSON.parse(JSON.stringify(newSave()));
    for (const k of ["world", "visited", "yard", "plaque"]) delete old[k];
    old.inductions = 4;
    old.coins = 777;
    expect(validate(old)).toMatchObject({ world: "earth", visited: [], yard: 0, coins: 777 });
    const s = { ...newSave(), inductions: 5, world: "multiverse", visited: ["crystal"], yard: 9 };
    expect(importSave(exportSave(s as never))).toMatchObject({
      world: "multiverse",
      visited: ["crystal"],
      yard: 9,
    });
    expect(
      validate({ ...s, inductions: 1, visited: ["nope", 3], plaque: { finish: "infinite" } }),
    ).toMatchObject({ world: "earth", visited: [], plaque: { finish: "bronze", emblem: "hall" } });
  });
  it("leaves the ordinary route in place until told otherwise", () => {
    expect(ROUTE.map((b) => b.id)).toEqual(BIOMES.map((b) => b.id));
  });
});
