import * as THREE from "three";
import { Builder } from "./builder";

/** Everything that stands, hangs or floats in the other worlds. Same conventions as models.ts. */
const B = () => new Builder();
type Make = () => Builder;
const PI = Math.PI;
const TAU = PI * 2;
const PINK = 0xff4fb8;
const CYAN = 0x35e8ff;
const GOLD = 0xffc93d;
const LIT = 0xffe39a;

/** Calls back for each of `n` steps round a circle. */
const round = (n: number, f: (cos: number, sin: number, angle: number, i: number) => void) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    f(Math.cos(a), Math.sin(a), a, i);
  }
};
/** A toothed wheel facing along the z axis. */
function gear(b: Builder, r: number, x: number, y: number, z: number, color: number, d = 1.2) {
  b.cyl(r, r, d, x, y - d / 2, z, color, 16, { rx: PI / 2 })
    .cyl(r * 0.62, r * 0.62, d * 1.15, x, y - d * 0.575, z, 0x6a4a2c, 14, { rx: PI / 2 })
    .cyl(r * 0.24, r * 0.24, d * 1.5, x, y - d * 0.75, z, 0xffe0a0, 8, { rx: PI / 2 });
  round(10, (c, s, a) =>
    b.box(r * 0.3, r * 0.3, d, x + c * r * 1.06, y + s * r * 1.06 - r * 0.15, z, color, { rz: a }),
  );
  return b;
}
const spike = (
  b: Builder,
  r: number,
  h: number,
  x: number,
  z: number,
  c: number,
  tilt = 0,
  glow = 0.3,
) =>
  b
    .cyl(r, r * 0.8, h * 0.72, x, 0, z, c, 5, { flat: true, rz: tilt, glow })
    .cone(r, h * 0.28, x - Math.sin(tilt) * h * 0.5, h * 0.72 * Math.cos(tilt), z, 0xf4eaff, 5, {
      rz: tilt,
      glow: glow + 0.15,
    });
const puffs = (b: Builder, r: number, y: number, c = 0xffffff) =>
  b
    .ball(r, 0, y, 0, c, { s: [1.5, 0.55, 1.1] })
    .ball(r * 0.7, r, y + r * 0.15, r * 0.3, c, { s: [1.2, 0.6, 1] })
    .ball(r * 0.75, -r, y + r * 0.1, -r * 0.2, c, { s: [1.2, 0.6, 1] });
function isle(b: Builder, r: number, y: number, top = 0x6ec25a) {
  return b
    .cyl(r, r * 0.9, r * 0.25, 0, y, 0, top, 9, { flat: true })
    .cyl(r * 0.9, r * 0.45, r * 0.7, 0, y - r * 0.7, 0, 0xa88a68, 9, { flat: true })
    .cone(r * 0.45, r * 0.8, 0, y - r * 1.5, 0, 0x8a6e54, 7, { rx: PI });
}
function wall(b: Builder, w: number, h: number, color: number, lit: number, cols = 3, rows = 5) {
  return b.box(w, h, w, 0, 0, 0, color).windows(w * 0.9, w, 3, h - 1, cols, rows, lit, 0.6, 0.5);
}
const flatPatch = (a: number, c: number, glow = 0) =>
  B()
    .cyl(1, 1.05, 0.2, 0, -0.08, 0, a, 14, { s: [5, 1, 5], glow })
    .cyl(1, 1, 0.2, 0.8, -0.03, 0.4, c, 12, { s: [3.4, 1, 3], glow: glow * 1.6 });

export const PLACE_PROPS: Record<string, Make> = {
  // ------------------------------------------------------------- Parallel Earth
  neonHouse: () => {
    const b = B()
      .box(8, 4.4, 7, 0, 0, 0, 0x3a2f7a)
      .roof(9.2, 3.2, 8, 0, 4.4, 0, 0x241a55)
      .box(1.5, 2.7, 0.2, 0.4, 0.2, -3.55, CYAN, { glow: 0.8 })
      .box(8.3, 0.25, 0.3, 0, 4.2, -3.6, PINK, { glow: 1 })
      .box(0.25, 4.3, 0.3, -4, 0, -3.6, PINK, { glow: 1 })
      .box(0.25, 4.3, 0.3, 4, 0, -3.6, PINK, { glow: 1 });
    for (const s of [-1, 1])
      b.box(5.6, 0.3, 0.3, s * 2.3, 5.85, -4, CYAN, { rz: -s * 0.61, glow: 1 }).box(
        1.8,
        1.6,
        0.2,
        s * 2.5,
        1.5,
        -3.55,
        GOLD,
        { glow: 0.8 },
      );
    return b;
  },
  neonPalm: () => {
    const b = B();
    for (let i = 0; i < 5; i++)
      b.cyl(0.24, 0.3, 1.5, i * i * 0.07, i * 1.4, 0, i % 2 ? PINK : 0x8a4fff, 6, { glow: 0.85 });
    round(7, (c, s, a) =>
      b.box(3, 0.16, 0.7, 1.2 + c * 1.4, 6.8, s * 1.4, CYAN, { ry: -a, rz: -0.35, glow: 0.8 }),
    );
    return b;
  },
  cabinet: () =>
    B()
      .box(2, 4.2, 1.8, 0, 0, 0, 0xd8369c)
      .box(1.7, 1.4, 0.2, 0, 2, -0.95, 0x7dfff0, { rx: -0.2, glow: 0.9 })
      .box(1.9, 0.35, 1, 0, 1.4, -1.1, 0x241a55)
      .ball(0.18, -0.4, 1.95, -1.3, 0xff4a4a, { glow: 0.7 }, 6)
      .box(1.9, 0.7, 0.3, 0, 3.4, -0.95, GOLD, { glow: 1 }),
  frozenTower: () => {
    const b = wall(B(), 12, 32, 0x7fa6cc, 0xd8f4ff, 3, 6)
      .box(13, 2.4, 13, 0, 32, 0, 0xffffff)
      .box(12.8, 12, 12.8, 0.3, 0, 0.3, 0xbfe6fb, { glow: 0.12 })
      .rock(5, 5, 0, -5, 0xeaf8ff)
      .rock(4, -5, 0, -6, 0xd4ecfa);
    for (let i = 0; i < 6; i++)
      b.cone(0.7, 3 + (i % 3) * 2, -5 + i * 2, 32 - 3 - (i % 3) * 2, -6.4, 0xeaf8ff, 5, {
        rx: PI,
        glow: 0.2,
      });
    return b;
  },
  snowdrift: () =>
    B()
      .ball(2.4, 0, 0, 0, 0xffffff, { s: [1.6, 0.5, 1] })
      .ball(1.6, 2.4, 0, 0.6, 0xeaf4fc, { s: [1.4, 0.5, 1] }),
  frozenBus: () =>
    B()
      .box(9, 3, 3, 0, 0.6, 0, 0xf0a83a, { rz: 0.06 })
      .box(8, 1, 3.1, 0, 2, 0, 0x4a6a8a, { rz: 0.06 })
      .box(9.4, 0.8, 3.4, 0, 3.6, 0, 0xffffff, { rz: 0.06 })
      .rock(2.4, 4, 0.4, -0.4, 0xc4ecff, { glow: 0.15 })
      .rock(1.8, -3, 0.2, 1, 0xdff4ff, { glow: 0.15 }),
  hangPine: () =>
    B()
      .cyl(0.7, 1.1, 8, 0, 58, 0, 0x7a5638, 6)
      .cone(5.4, 9, 0, 50, 0, 0x2f7d5a, 8, { rx: PI })
      .cone(4.4, 8, 0, 45, 0, 0x3a9068, 8, { rx: PI })
      .cone(3.2, 7, 0, 40, 0, 0x52a878, 8, { rx: PI })
      .ball(6, 0, 67, 0, 0x4f7a4a, { s: [1.3, 0.35, 1.3] }),
  rootRoof: () => {
    const b = B().ball(11, 0, 54, 0, 0x4a5f3e, { s: [1.6, 0.3, 1.2] }, 9);
    round(6, (c, s, a, i) =>
      b
        .cyl(0.9, 0.4, 9, c * 7, 45, s * 6, 0x8a6a48, 5, { rz: c * 0.7, rx: -s * 0.7 })
        .ball(0.6, c * 9.5, 46 - (i % 3), s * 8, 0xffe07a, { glow: 0.9 }, 6),
    );
    return b;
  },
  // The branches that make the roof, right where the ball meets it.
  branchSpan: () => {
    const b = B();
    for (const s of [-1, 1])
      b.cyl(0.5, 1.1, 26, 0, 32, s * 13, 0x7a5638, 6, { rx: s * (PI / 2 - 0.12) });
    for (let i = -4; i <= 4; i++)
      if (i) b.ball(0.7, 0, 43 - Math.abs(i) * 0.3, i * 5, 0xffe07a, { glow: 0.9 }, 6);
    return b;
  },
  mushroomTall: () =>
    B()
      .cyl(0.5, 0.8, 5, 0, 0, 0, 0xf4ead4, 8)
      .ball(3, 0, 5, 0, 0xd8486a, { s: [1, 0.6, 1] })
      .ball(0.6, 1.3, 6.3, -1.2, 0xffffff, { glow: 0.2 }, 6)
      .ball(0.5, -1.4, 6.2, -1, 0xffffff, { glow: 0.2 }, 6)
      .ball(0.45, 0, 6.7, 0.5, 0xffffff, { glow: 0.2 }, 6)
      .cyl(0.3, 0.4, 2.4, 2.4, 0, 1, 0xf4ead4, 6)
      .ball(1.2, 2.4, 2.4, 1, 0xf0a83a, { s: [1, 0.6, 1] }, 8),
  lavaCone: () => {
    const b = B()
      .cyl(5, 22, 34, 0, 0, 0, 0x4f3638, 9, { flat: true })
      .cyl(4.4, 5, 1.4, 0, 33, 0, 0xffa23a, 9, { glow: 1 })
      .ball(4, 0, 38, 0, 0x6a5058, { s: [1.3, 1, 1.2] }, 7)
      .ball(5, 3, 44, 1, 0x7d626a, { s: [1.3, 1, 1.2] }, 7);
    for (const a of [0.6, 2.4, 4.2])
      b.box(1.5, 38, 0.7, Math.cos(a) * 13.4, -2, Math.sin(a) * 13.4, 0xff6a1f, {
        ry: -a + PI / 2,
        rx: -0.46,
        glow: 1,
      });
    return b;
  },
  basalt: () => {
    const b = B();
    for (let i = 0; i < 7; i++) {
      const h = 3 + ((i * 5) % 7);
      b.cyl(1, 1, h, (i % 3) * 1.7 - 1.7, 0, Math.floor(i / 3) * 1.6 - 1.6, 0x4a4048, 6, {
        flat: true,
      }).cyl(0.7, 0.7, 0.1, (i % 3) * 1.7 - 1.7, h, Math.floor(i / 3) * 1.6 - 1.6, 0x6e5f68, 6);
    }
    return b;
  },
  lavaRiver: () =>
    B()
      .cyl(1, 1, 0.5, 0, -0.1, 0, 0xff6a1f, 9, { s: [9, 1, 3], glow: 0.9 })
      .cyl(1, 1, 0.5, 6, -0.08, 2.4, 0xffa23a, 9, { s: [7, 1, 2.4], glow: 1 })
      .rock(1.2, 1, 0.3, 0.3, 0x3a282c)
      .rock(0.9, -4, 0.2, -0.6, 0x3a282c),
  burntTree: () =>
    B()
      .cyl(0.2, 0.6, 6, 0, 0, 0, 0x2f2226, 5)
      .cyl(0.08, 0.22, 3, 1, 3.6, 0, 0x2f2226, 5, { rz: -0.8 })
      .cyl(0.08, 0.2, 2.6, -0.8, 2.8, 0.3, 0x2f2226, 5, { rz: 0.8 })
      .ball(0.3, 0, 0.6, -0.4, 0xff7a2a, { glow: 1 }, 5),
  ruinTower: () =>
    wall(B(), 13, 22, 0x9a9a88, 0x5a7a60, 3, 4)
      .box(7, 9, 13, -3, 22, 0, 0x8a8c7c)
      .box(3, 4, 6, 3.4, 22, 3, 0x9a9a88)
      .box(0.4, 9, 0.4, 4, 21, -5, 0x8a5a34, { rz: 0.3 })
      .box(0.4, 7, 0.4, 1.4, 21, -5, 0x8a5a34, { rz: -0.4 })
      .ball(3.6, 5, 21.5, -5, 0x5f9a4c, { s: [1.2, 0.6, 0.8] }, 7)
      .box(3, 15, 0.5, 4, 6, -6.7, 0x4f8a44)
      .box(2, 9, 0.5, 1, 12, -6.7, 0x6aa656)
      .rock(3, 7, 0, -7, 0x8f9080)
      .rock(2, -7, 0, -8, 0x7d7f70),
  brokenArch: () =>
    B()
      .box(3, 16, 4, -8, 0, 0, 0xa8a898)
      .box(3, 11, 4, 9, 0, 0, 0xa8a898)
      .box(12, 2, 5, -2.4, 16, 0, 0x8f9080)
      .box(7, 2, 5, 10, 8.6, 0, 0x8f9080, { rz: -0.7 })
      .ball(3, -7, 18, 0, 0x5f9a4c, { s: [1.6, 0.5, 1] }, 7),
  overgrowth: () =>
    B()
      .ball(1.8, 0, 0.8, 0, 0x5f9a4c, { s: [1.3, 0.8, 1] }, 7)
      .ball(1.2, 1.7, 0.6, 0.5, 0x7ab05a, {}, 7)
      .box(0.3, 4, 0.3, -0.6, 0, 0, 0x8a5a34, { rz: 0.25 })
      .ball(0.35, 0.4, 2.2, -0.9, 0xffd0e4, {}, 5),

  // -------------------------------------------------------------- The Multiverse
  gearTower: () => {
    const b = B()
      .box(11, 26, 11, 0, 0, 0, 0xa87a48)
      .box(12.4, 2, 12.4, 0, 0, 0, 0x6a4a2c)
      .box(12.4, 1.4, 12.4, 0, 13, 0, 0x6a4a2c)
      .box(12.4, 1.8, 12.4, 0, 26, 0, 0x6a4a2c)
      .cyl(3, 4.6, 6, 0, 27.8, 0, 0xc99a5a, 8)
      .cyl(1, 1, 7, 3.6, 27, 3, 0x8a5a34, 7);
    gear(b, 3.7, -1, 20, -6, 0xd8a24a);
    gear(b, 2.4, 3.4, 8.4, -6, 0xb87a4a);
    return gear(b, 2.9, -2.4, 6.4, -6, 0xe8c070);
  },
  bigGear: () => gear(B(), 5, 0, 4.4, 0, 0xc9924a, 1.6),
  pipeStack: () => {
    const b = B().box(5, 1, 3, 0, 0, 0, 0x6a4a2c);
    for (let i = 0; i < 3; i++)
      b.cyl(0.55, 0.55, 6 + i * 2, i * 1.5 - 1.5, 1, 0, [0xd8a24a, 0xb8683a, 0xe8c070][i], 8)
        .cyl(0.85, 0.85, 0.6, i * 1.5 - 1.5, 6.6 + i * 2, 0, 0x8a5a34, 8)
        .ball(0.9, i * 1.5 - 1.2, 8.6 + i * 2, 0, 0xfff4e4, {}, 6);
    return b;
  },
  hangTower: () => {
    const b = B()
      .box(12, 44, 12, 0, 46, 0, 0xb0a4d8)
      .box(13, 2, 13, 0, 44, 0, 0x7a6cb0)
      .cone(6, 9, 0, 35, 0, 0x7a6cb0, 4, { rx: PI, ry: PI / 4 })
      .box(30, 3, 30, 0, 90, 0, 0x8f88b8);
    for (let r = 0; r < 7; r++)
      for (let k = 0; k < 3; k++)
        for (const s of [-1, 1])
          b.box(
            2.4,
            2.6,
            0.2,
            k * 3.6 - 3.6,
            49 + r * 5,
            s * 6.05,
            (r * 3 + k) % 4 ? LIT : 0x4a4478,
            {
              glow: (r * 3 + k) % 4 ? 0.7 : 0,
            },
          );
    return b;
  },
  floatCar: () =>
    B()
      .box(4.4, 1, 2, 0, 8, 0, 0xf4705a, { rz: 0.3 })
      .box(2.4, 0.9, 1.7, -0.2, 9, 0, 0xbfe6f5, { rz: 0.3 })
      .cyl(0.5, 0.5, 2.3, -1.4, 6.4, 0, 0x2b2f3a, 8, { rx: PI / 2 })
      .cyl(0.5, 0.5, 2.3, 1.4, 7.3, 0, 0x2b2f3a, 8, { rx: PI / 2 })
      .torus(2.4, 0.16, 0, 5.6, 0, 0xc9a2ff, { rx: PI / 2, glow: 0.9 }, 14),
  crystalSpire: () => {
    const b = spike(B(), 1.7, 13, 0, 0, 0xb98aff);
    spike(b, 1.1, 8, 2.2, 0.8, 0x8ae4ff, -0.35);
    spike(b, 1, 7, -2, -0.4, 0xff9ae8, 0.4);
    return spike(b, 0.8, 5, 0.4, -2, 0x9fb4ff, 0.1);
  },
  crystalFan: () => {
    const b = B();
    for (let i = 0; i < 5; i++)
      b.gem(
        1.1,
        (i - 2) * 1.3,
        2.2 - Math.abs(i - 2) * 0.4,
        0,
        [0x8ae4ff, 0xd4a2ff, 0xffb0ec][i % 3],
        {
          s: [0.7, 2.6, 0.7],
          rz: (2 - i) * 0.4,
          glow: 0.4,
        },
      );
    return b;
  },
  floatShard: () =>
    B()
      .gem(2.4, 0, 17, 0, 0xc7a0ff, { s: [0.8, 2.2, 0.8], glow: 0.45 })
      .gem(1.1, 3, 13, 1, 0x8ae4ff, { s: [0.7, 1.8, 0.7], glow: 0.5 })
      .gem(0.8, -2.6, 20, -1, 0xffb0ec, { s: [0.7, 1.8, 0.7], glow: 0.5 }),
  bigWave: () =>
    B()
      .ball(6, 0, -1, 0, 0x2a86ac, { s: [1.7, 0.7, 0.8] }, 9)
      .ball(4.4, 1, 1.2, 1.2, 0x55b4cc, { s: [1.7, 0.6, 0.6] }, 9)
      .ball(1.3, -4, 3.2, 1.4, 0xffffff, {}, 6)
      .ball(1.6, -0.6, 4, 1.8, 0xffffff, {}, 6)
      .ball(1.4, 3, 3.9, 1.8, 0xffffff, {}, 6)
      .ball(1.1, 6, 2.9, 1.5, 0xffffff, {}, 6),
  lighthouse: () =>
    B()
      .rock(6, 0, -1, 0, 0x6a7a84, {}, 1)
      .cyl(2.2, 3.4, 9, 0, 3, 0, 0xffffff, 12)
      .cyl(1.75, 2.2, 5, 0, 12, 0, 0xe8452c, 12)
      .cyl(1.4, 1.75, 5, 0, 17, 0, 0xffffff, 12)
      .cyl(2.2, 2.2, 0.5, 0, 22, 0, 0x2b3a52, 12)
      .cyl(1.2, 1.2, 2.4, 0, 22.5, 0, 0xfff0a0, 10, { glow: 1 })
      .cone(1.8, 1.8, 0, 24.9, 0, 0xe8452c, 12),
  tentacle: () => {
    const b = B();
    let x = 0;
    let y = 0;
    for (let i = 0; i < 9; i++) {
      const a = 1.55 - Math.max(0, i - 3) * 0.55;
      const r = 1.5 - i * 0.14;
      b.ball(r * 1.15, x, y, 0, i % 2 ? 0x8a4fc0 : 0x9a5cd0, {}, 8).ball(
        r * 0.45,
        x + Math.sin(a) * r,
        y - Math.cos(a) * r,
        0,
        0xffb8d8,
        {},
        5,
      );
      x += Math.cos(a) * r * 1.5;
      y += Math.sin(a) * r * 1.5;
    }
    return b;
  },
  shipwreck: () =>
    B()
      .box(16, 5, 6, 0, -1, 0, 0x7a5638, { rz: 0.35 })
      .box(17, 0.6, 6.6, -0.8, 4, 0, 0xa87a4e, { rz: 0.35 })
      .cyl(0.3, 0.5, 15, -2, 3, 0, 0x5b4030, 6, { rz: 0.35 })
      .box(0.2, 6, 6.6, -5, 9, 0, 0xe8e0cc, { rz: 0.35 })
      .rock(3, 8, -1, 2, 0x4a6a7a),
  isleSmall: () => {
    const b = isle(B(), 3.6, 9);
    return b
      .cyl(0.25, 0.35, 2, 0.8, 9.8, 0, 0x8a5a34, 5)
      .ball(1.5, 0.8, 12.6, 0, 0x8ed06a, {}, 7)
      .ball(0.7, -1.4, 10.2, 0.8, 0xffd0e4, {}, 6);
  },
  isleFalls: () => {
    const b = isle(B(), 8, 24);
    b.box(2.2, 24, 0.7, 2, 2, -8, 0x9fe4ff, { glow: 0.35 })
      .box(1, 24, 0.8, 1.6, 2, -8.05, 0xffffff, { glow: 0.35 })
      .cyl(3, 3, 0.3, 1.6, 26, -4.5, 0x7fd4ff, 10, { glow: 0.2 });
    puffs(b, 2.4, 1.6);
    for (const [x, z] of [
      [-3, 2],
      [2, 3.4],
      [-4.6, -2],
    ])
      b.cyl(0.4, 0.5, 2.4, x, 25.8, z, 0x8a5a34, 5).cone(2, 4.6, x, 27.6, z, 0x3f9657, 7);
    return b;
  },

  // -------------------------------------------------------------- Beyond Reality
  marbleTemple: () => {
    const b = B()
      .box(18, 1, 12, 0, 0, 0, 0xffffff)
      .box(16, 1, 10, 0, 1, 0, 0xf4ecdc)
      .box(17, 1.4, 11, 0, 9, 0, 0xffffff)
      .roof(18, 4, 11.4, 0, 10.4, 0, GOLD)
      .ball(1.2, 0, 15.4, 0, 0xfff4b8, { glow: 0.9 }, 8)
      .box(9, 6, 5, 0, 2, 1, 0xf0dcc4);
    for (let i = 0; i < 5; i++)
      for (const z of [-4.2, 4.2]) b.cyl(0.6, 0.7, 7, -7 + i * 3.5, 2, z, 0xffffff, 8);
    return b;
  },
  goldColumn: () =>
    B()
      .box(3, 0.8, 3, 0, 0, 0, GOLD)
      .cyl(0.9, 1.05, 9, 0, 0.8, 0, 0xffffff, 9)
      .box(3, 0.8, 3, 0, 9.8, 0, GOLD)
      .ball(1, 0, 12, 0, 0xfff2b0, { glow: 0.9 }, 8)
      .torus(1.7, 0.14, 0, 12, 0, GOLD, { rx: PI / 2 - 0.2, glow: 0.7 }, 14),
  haloTree: () =>
    B()
      .cyl(0.3, 0.5, 4, 0, 0, 0, 0xffffff, 6)
      .ball(2.4, 0, 5.4, 0, 0xffe48a, { glow: 0.2 }, 8)
      .ball(1.6, 1.6, 4.8, 0.6, 0xffd0c0, { glow: 0.2 }, 7)
      .ball(1.5, -1.5, 4.7, -0.4, 0xfff6d0, { glow: 0.2 }, 7)
      .torus(1.9, 0.18, 0, 9, 0, GOLD, { rx: PI / 2 - 0.2, glow: 0.9 }, 16),
  solarPanel: () => {
    const b = B()
      .cyl(0.4, 0.6, 4, 0, 0, 0, 0x7a88a8, 7)
      .box(9, 0.4, 6, 0, 4.4, 0, 0x24386a, { rz: 0.5 });
    for (let i = 0; i < 3; i++)
      for (const z of [-1.5, 1.5]) {
        const u = (i - 1) * 2.9;
        b.box(2.5, 0.2, 2.6, u * Math.cos(0.5) - 0.15, 4.72 + u * Math.sin(0.5), z, 0x3f8aff, {
          rz: 0.5,
          glow: 0.45,
        });
      }
    return b.box(9.4, 0.5, 0.3, 0, 4.4, 3.1, GOLD, { rz: 0.5, glow: 0.4 });
  },
  ribSegment: () => {
    const b = B();
    // One arc of the shell, with the light of the star coming through the gaps.
    for (let i = 0; i < 6; i++) {
      const a = 0.15 + i * 0.3;
      b.box(9.4, 7, 2.6, Math.sin(a) * -4 + 4, i * 6.4, 16 - Math.cos(a) * 16, 0x3a4468, {
        rx: a * 0.8,
      }).box(6, 0.9, 2.8, Math.sin(a) * -4 + 4, i * 6.4 + 5.6, 16 - Math.cos(a) * 16, 0xffa83a, {
        rx: a * 0.8,
        glow: 1,
      });
    }
    return b;
  },
  coolTower: () =>
    B()
      .cyl(3, 4.6, 6, 0, 0, 0, 0x6a7694, 10)
      .cyl(3.8, 3, 5, 0, 6, 0, 0x7a88a8, 10)
      .cyl(3.3, 3.3, 0.3, 0, 10.9, 0, 0xff8a2a, 10, { glow: 1 })
      .torus(3.6, 0.3, 0, 6, 0, 0xffb04a, { rx: PI / 2, glow: 0.9 }, 14),
  bentTower: () => {
    const b = B();
    let x = 0;
    let y = 0;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.17;
      const w = 6 * (1 - i * 0.08);
      b.box(w, 5, w, x, y, 0, i % 2 ? 0x6a5a6a : 0x7d6a74, { rz: -a });
      if (i % 2) b.box(w * 0.6, 1.4, w + 0.2, x, y + 1.6, 0, 0xffa860, { rz: -a, glow: 0.8 });
      x += Math.sin(a + 0.08) * 4.7;
      y += Math.cos(a + 0.08) * 4.7;
    }
    return b;
  },
  debrisArc: () => {
    const b = B();
    for (let i = 0; i < 9; i++) {
      const a = 0.2 + i * 0.22;
      const x = Math.cos(a) * -12 + 6;
      const y = 5 + Math.sin(a) * 16;
      if (i % 3 === 1)
        b.box(1.8, 1, 2.6, x, y, Math.sin(i * 4) * 2, 0x9aa4b8, { rz: a * 2, ry: i });
      else b.rock(1.5 - i * 0.09, x, y, Math.sin(i * 4) * 2, i % 2 ? 0x8a6a5a : 0x6a5048);
    }
    return b;
  },
  starCoral: () => {
    const b = B();
    for (const [x, z, h, c] of [
      [0, 0, 5, 0xff7ac0],
      [1.4, 0.6, 3.6, 0xffb45a],
      [-1.3, 0.4, 4, 0x9a7aff],
      [0.2, -1.3, 3, 0x5ae8d8],
    ])
      b.cyl(0.25, 0.4, h, x, 0, z, c, 6)
        .cyl(0.12, 0.22, h * 0.5, x + 0.6, h * 0.5, z, c, 5, { rz: -0.7 })
        .ball(0.5, x, h, z, 0xffffff, { glow: 0.9 }, 6)
        .ball(0.32, x + 1.1, h * 0.95, z, 0xffffff, { glow: 0.9 }, 5);
    return b;
  },
  jelly: () => {
    const b = B()
      .ball(3, 0, 14, 0, 0x8a7aff, { s: [1, 0.75, 1], glow: 0.45 }, 10)
      .ball(1.6, 0, 13.6, 0, 0xffa8f0, { glow: 0.8 }, 8);
    round(6, (c, s, _, i) =>
      b.cyl(0.18, 0.06, 6 + (i % 2) * 2, c * 1.9, 6.4 - (i % 2) * 2, s * 1.9, 0xc4b8ff, 5, {
        glow: 0.6,
        rz: c * 0.12,
      }),
    );
    return b;
  },
  starFish: () => {
    const b = B().ball(1.1, 0, 0.6, 0, 0xffb45a, { s: [1, 0.6, 1], glow: 0.2 }, 8);
    round(5, (c, s, a) =>
      b.cone(0.75, 2.8, c * 1.7, 0.6 - 1.4, s * 1.7, 0xff8a5a, 5, {
        rz: -PI / 2,
        ry: -a,
        glow: 0.2,
      }),
    );
    return b;
  },
  bubbleColumn: () => {
    const b = B();
    for (let i = 0; i < 8; i++)
      b.ball(
        0.5 + (i % 3) * 0.45,
        Math.sin(i * 2.2) * 1.4,
        1 + i * 2.6,
        Math.cos(i * 1.7) * 1.2,
        0x9ff0ff,
        { glow: 0.55 },
        7,
      ).ball(
        0.2,
        Math.sin(i * 2.2) * 1.4 - 0.3,
        1.5 + i * 2.6,
        Math.cos(i * 1.7) * 1.2 - 0.5,
        0xffffff,
        { glow: 1 },
        5,
      );
    return b;
  },
  glassShard: () =>
    B()
      .add(new THREE.CylinderGeometry(1, 1, 0.3, 3), 0, 4, 0, 0xff8ac0, {
        s: [2.4, 1, 6],
        rx: PI / 2,
        rz: 0.4,
        flat: true,
        glow: 0.45,
      })
      .add(new THREE.CylinderGeometry(1, 1, 0.3, 3), 2.4, 2.4, 1, 0x7df0ff, {
        s: [1.4, 1, 3.6],
        rx: PI / 2,
        rz: -0.5,
        flat: true,
        glow: 0.5,
      })
      .add(new THREE.CylinderGeometry(1, 1, 0.3, 3), -2, 2, -0.6, 0xffd27a, {
        s: [1.2, 1, 2.8],
        rx: PI / 2,
        rz: 0.9,
        flat: true,
        glow: 0.5,
      }),
  houseShard: () =>
    // Somebody's front garden, a long way from the rest of the street.
    isle(B(), 6, 9, 0x74b85a)
      .box(5, 3.4, 4.4, 0, 10.4, 0, 0xfff0d2)
      .roof(5.8, 2.4, 5, 0, 13.8, 0, 0xd5553f)
      .box(1, 2, 0.2, 0, 10.4, -2.3, 0x2f6fb0)
      .box(1, 1, 0.2, 1.6, 11.6, -2.3, LIT, { glow: 0.8 })
      .cyl(0.12, 0.12, 2.4, -3.6, 10.4, -3, 0xffffff, 5)
      .box(1, 0.6, 0.6, -3.6, 12.4, -3, 0xe8452c),
};

export const PLACE_LANDMARKS: Record<string, { make: Make; z: number; every: number }> = {
  jukebox: {
    z: 34,
    every: 0,
    make: () => {
      const b = B()
        .box(18, 20, 9, 0, 0, 0, 0x5a2f8a)
        .cyl(9, 9, 9, 0, 15.5, 0, 0x5a2f8a, 20, { rx: PI / 2 })
        .box(13, 7, 0.4, 0, 2, -4.6, 0x241a55)
        .cyl(6, 6, 0.5, 0, 17, -4.6, 0x7dfff0, 20, { rx: PI / 2, glow: 0.7 })
        .cyl(2, 2, 0.6, 0, 17, -4.8, PINK, 14, { rx: PI / 2, glow: 1 });
      for (let i = 0; i < 3; i++)
        b.torus(8.6 - i * 0.9, 0.4, 0, 20, -4.6, [PINK, GOLD, CYAN][i], { glow: 1 }, 22, PI);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          b.box(0.8, 19, 0.8, s * (8.6 - i * 0.9), 1, -4.6, [PINK, GOLD, CYAN][i], { glow: 1 });
      for (let i = 0; i < 6; i++) b.box(1, 5, 0.3, -5 + i * 2, 3, -4.9, GOLD, { glow: 0.6 });
      return b;
    },
  },
  frozenLiberty: {
    z: 36,
    every: 0,
    make: () => {
      const b = B()
        .box(16, 8, 16, 0, 0, 0, 0xb8c8d8)
        .cyl(4, 7, 24, 0, 8, 0, 0x7fc4b4, 9, { flat: true })
        .ball(3.4, 0, 35, 0, 0x8fd0c0)
        .cyl(1.2, 1.5, 15, 5, 28, 0, 0x7fc4b4, 7, { rz: -0.3 })
        .cone(1.6, 3.4, 7.6, 43, 0, 0x9fe8ff, 7, { glow: 0.9 })
        .box(4, 6, 1.4, -4.6, 22, -2, 0x8fd0c0, { rz: 0.2 })
        .rock(11, 0, 4, 0, 0xd4f0ff, { s: [1.1, 0.9, 1.1], glow: 0.08 }, 1)
        .rock(5, -4, 24, -2, 0xe4f6ff, { glow: 0.1 });
      for (let i = -3; i <= 3; i++)
        b.cone(0.45, 3.4, Math.sin(i * 0.4) * 4, 36.6 + Math.cos(i * 0.4) * 1.6, 0, 0xffffff, 5, {
          rz: -i * 0.4,
        });
      return b;
    },
  },
  hangHouse: {
    z: 26,
    every: 6000,
    make: () => {
      const b = B()
        .cyl(2, 3.4, 40, 0, 44, 0, 0x7a5638, 8)
        .ball(16, 0, 82, 0, 0x3f7a4a, { s: [1, 0.4, 1] })
        .box(13, 9, 11, 0, 32, 0, 0xc98a52)
        .cone(11, 8, 0, 24, 0, 0xd8486a, 4, { rx: PI, ry: PI / 4 })
        .box(16, 0.8, 14, 0, 41, 0, 0x8a5a34);
      for (const x of [-3.6, 0, 3.6]) b.box(2, 3, 0.3, x, 35, -5.6, LIT, { glow: 0.9 });
      for (let i = 0; i < 7; i++) b.box(3, 0.4, 0.6, 9, 4 + i * 4, 0, 0xa8703e);
      return b.box(0.2, 36, 0.2, 7.6, 4, 0, 0xe8d8b0).box(0.2, 36, 0.2, 10.4, 4, 0, 0xe8d8b0);
    },
  },
  calderas: {
    z: 150,
    every: 9000,
    make: () => {
      const b = B();
      for (const [x, h, r] of [
        [-52, 74, 44],
        [16, 104, 56],
        [74, 64, 38],
      ]) {
        b.cyl(r * 0.18, r, h, x, -4, 0, 0x4a3034, 10, { flat: true })
          .cyl(r * 0.16, r * 0.19, 3, x, h - 5, 0, 0xffa23a, 10, { glow: 1 })
          .cyl(1.2, 3.2, h * 0.55, x, h - 6, 0, 0xffd06a, 7, { glow: 1 })
          .ball(9, x + 5, h * 1.62, 0, 0x7d626a, { s: [1.6, 0.8, 1.2] }, 8)
          .ball(12, x + 14, h * 1.74, 4, 0x94787e, { s: [1.6, 0.7, 1.2] }, 8);
        for (const t of [-0.5, 0.45])
          b.box(3, h * 0.92, 1, x + Math.sin(t) * r * 0.58, -4, -Math.cos(t) * r * 0.58, 0xff6a1f, {
            ry: -t,
            rx: Math.atan((r * 0.82) / h),
            glow: 1,
          });
      }
      return b;
    },
  },
  fallenRobot: {
    z: 40,
    every: 30000,
    make: () =>
      B()
        .box(20, 13, 14, 0, 0, 0, 0x8a9a9a, { rz: 0.12 })
        .box(11, 10, 10, -17, 0, -1, 0xa8b4b0, { rz: 0.35 })
        .box(2.4, 2.4, 0.5, -19, 5, -6.3, 0xff5a3a, { glow: 1 })
        .box(2.4, 2.4, 0.5, -15, 6.3, -6.3, 0x2b2f3a)
        .cyl(2.4, 2.4, 22, 9, 3, -11, 0x7a8686, 9, { rz: PI / 2 - 0.12 })
        .box(6, 5, 6, 20, 0, -11, 0xa8b4b0)
        .cyl(2.8, 2.8, 24, 20, 0, 5, 0x7a8686, 9, { rz: 0.6 })
        .box(9, 5, 7, 12, 20, 5, 0x9a5a34, { rz: 0.4 })
        .ball(7, 1, 12, 1, 0x5f9a4c, { s: [1.4, 0.4, 1] }, 8)
        .ball(4, -17, 10, 0, 0x7ab05a, { s: [1.3, 0.5, 1] }, 7)
        .box(3, 9, 0.6, 5, 2, -7.4, 0x4f8a44),
  },
  greatClock: {
    z: 38,
    every: 0,
    make: () => {
      const b = B()
        .box(24, 46, 14, 0, 0, 0, 0x8a5a34)
        .box(27, 4, 17, 0, 46, 0, 0x6a4a2c)
        .roof(27, 9, 17, 0, 50, 0, 0xb8683a)
        .cyl(9, 9, 1, 0, 33.5, -7.2, 0xfff6dc, 24, { rx: PI / 2, glow: 0.6 })
        .box(0.9, 7, 0.5, 0, 34, -8.2, 0x2b2016)
        .box(5, 0.9, 0.5, 2.2, 33.6, -8.2, 0x2b2016);
      round(12, (c, s) => b.box(0.8, 0.8, 0.5, c * 7.6, 33.6 + s * 7.6, -8, 0x8a5a34));
      gear(b, 5, -5, 14, -8, 0xd8a24a, 1.6);
      gear(b, 3.6, 4, 17.6, -8, 0xb87a4a, 1.6);
      return gear(b, 4.2, 6, 8.4, -8, 0xe8c070, 1.6);
    },
  },
  twistTower: {
    z: 40,
    every: 8000,
    make: () => {
      const b = B();
      for (let i = 0; i < 14; i++) {
        const w = 18 - Math.abs(i - 6.5) * 1.1;
        b.box(w, 5.4, w, 0, i * 6, 0, i % 2 ? 0xc9b8f0 : 0x9a8cd0, { ry: i * 0.22 }).box(
          w + 0.4,
          0.8,
          w + 0.4,
          0,
          i * 6 + 5.2,
          0,
          0xff9ae0,
          { ry: i * 0.22, glow: 0.8 },
        );
      }
      return b;
    },
  },
  geode: {
    z: 44,
    every: 12000,
    make: () => {
      const b = B()
        .add(new THREE.SphereGeometry(20, 14, 9, 0, PI), 0, 14, 5, 0x6a5a7a, { flat: true })
        .torus(18.6, 2.4, 0, 14, 3.4, 0x8a7a9a, {}, 18);
      round(15, (c, s, _, i) => {
        const r = 6 + (i % 3) * 4.4;
        b.gem(3, c * r, 14 + s * r, 9 - (i % 3) * 2, [0xc48aff, 0x8ae4ff, 0xffa0ec][i % 3], {
          s: [0.8, 0.8, 2.6],
          glow: 0.65,
        });
      });
      return b.gem(4, 0, 14, 8, 0xffffff, { s: [1, 1, 2.6], glow: 0.9 });
    },
  },
  kraken: {
    z: 60,
    every: 70000,
    make: () => {
      const b = B()
        .ball(17, 0, 16, 0, 0x8a3fb0, { s: [1, 1.35, 0.95] }, 14)
        .ball(4.6, -7, 12, -14, 0xfff6d0, { glow: 0.4 }, 10)
        .ball(4.6, 7, 12, -14, 0xfff6d0, { glow: 0.4 }, 10)
        .ball(2.2, -6.6, 12, -17.6, 0x22162e, {}, 8)
        .ball(2.2, 6.6, 12, -17.6, 0x22162e, {}, 8)
        .box(7, 1.2, 2, -7.4, 16.4, -16.4, 0x6a2a8c, { rz: -0.35 })
        .box(7, 1.2, 2, 7.4, 16.4, -16.4, 0x6a2a8c, { rz: 0.35 });
      for (const [x, z, f] of [
        [-28, -14, 1],
        [28, -12, -1],
        [-20, 12, 1],
        [22, 14, -1],
      ])
        for (let i = 0; i < 9; i++)
          b.ball(
            3.4 - i * 0.3,
            x + f * Math.max(0, i - 4) ** 1.5 * 1.6,
            i * 4.4 - Math.max(0, i - 5) * 3,
            z,
            i % 2 ? 0x8a3fb0 : 0xa055c4,
            {},
            8,
          );
      return b;
    },
  },
  skyTemple: {
    z: 52,
    every: 200000,
    make: () => {
      const b = isle(B(), 26, 26)
        .box(22, 2, 18, 0, 32, 0, 0xf4e8d0)
        .box(20, 2, 16, 0, 44, 0, 0xf4e8d0)
        .cone(15, 9, 0, 46, 0, 0x3f8ad0, 4, { ry: PI / 4 })
        .box(3, 34, 1, 14, 2, -21.4, 0x9fe4ff, { glow: 0.35 });
      for (const x of [-8, -2.7, 2.7, 8])
        for (const z of [-6.6, 6.6]) b.cyl(1, 1.2, 10, x, 34, z, 0xffffff, 8);
      for (const [x, z] of [
        [-18, 4],
        [17, 8],
        [-15, -12],
      ])
        b.cyl(0.8, 1, 5, x, 32, z, 0x8a5a34, 6).ball(4.4, x, 39, z, 0xffa8c8, {}, 8);
      return puffs(b, 9, 4);
    },
  },
  pearlGate: {
    z: 0,
    every: 400000,
    make: () => {
      const b = B();
      for (const s of [-1, 1]) {
        b.cyl(4, 5, 42, 0, 0, s * 24, 0xffffff, 12)
          .cyl(6, 6, 3, 0, 42, s * 24, GOLD, 12)
          .cone(5.4, 12, 0, 45, s * 24, 0xfff4d8, 12)
          .ball(1.6, 0, 58, s * 24, 0xfff2b0, { glow: 1 }, 8);
        for (let i = 0; i < 5; i++)
          b.cyl(0.5, 0.5, 30 - i * 2.4, 6 + i * 0.6, 0, s * (19 - i * 1.7), GOLD, 6, {
            glow: 0.25,
          });
      }
      return b
        .torus(24, 1.8, 0, 42, 0, 0xffffff, { ry: PI / 2 }, 30, PI)
        .torus(21, 0.7, 0, 42, 0, GOLD, { ry: PI / 2, glow: 0.7 }, 30, PI)
        .torus(7, 0.7, 0, 78, 0, GOLD, { ry: PI / 2, glow: 1 }, 24);
    },
  },
  caughtStar: {
    z: 120,
    every: 1500000,
    make: () => {
      const b = B()
        .ball(30, 0, 62, 0, 0xffd06a, { glow: 1 }, 18)
        .ball(31, 0, 62, 0, 0xffa030, { s: [1.02, 0.12, 1.02], glow: 1 }, 18);
      for (let i = 0; i < 3; i++)
        b.torus(42 + i * 3, 2, 0, 62, 0, 0x3a4468, { ry: i * 1.05, rx: i * 0.5 }, 30).torus(
          42 + i * 3,
          0.8,
          0,
          62,
          -1.8,
          0xffb04a,
          { ry: i * 1.05, rx: i * 0.5, glow: 0.9 },
          30,
        );
      return b.box(8, 22, 8, 0, -2, 0, 0x3a4468);
    },
  },
  eventRing: {
    z: 0,
    every: 3000000,
    make: () => {
      const b = B()
        .torus(46, 3, 0, 30, 0, 0xffb060, { ry: PI / 2, glow: 1 }, 44)
        .torus(41, 1.4, 1, 30, 0, 0xfff0d0, { ry: PI / 2, glow: 1 }, 44)
        .torus(52, 1.2, -1, 30, 0, 0xff6a3a, { ry: PI / 2, glow: 0.9 }, 44);
      round(12, (c, s, a) => b.rock(2.6, Math.sin(a * 5) * 3, 30 + s * 58, c * 58, 0x6a5048));
      return b;
    },
  },
  starWhaleRest: {
    z: 60,
    every: 9000000,
    make: () => {
      const b = B()
        .ball(16, 0, 40, 0, 0x3f6ad8, { s: [2.2, 0.9, 1], glow: 0.15 }, 16)
        .ball(15, 0, 36, -1, 0xc4e4ff, { s: [2, 0.75, 0.95], glow: 0.25 }, 14)
        .box(12, 1.6, 12, 40, 47, 0, 0x3f6ad8, { rz: 0.4 })
        .box(9, 1.6, 9, 45, 48, -9, 0x3f6ad8, { rz: 0.4, ry: 0.5 })
        .box(9, 1.6, 9, 45, 48, 9, 0x3f6ad8, { rz: 0.4, ry: -0.5 })
        .ball(1.6, -24, 41, -11, 0xffffff, { glow: 0.8 }, 8)
        .box(14, 1.4, 8, -4, 26, -17, 0x3f6ad8, { rx: 0.7 });
      for (let i = 0; i < 16; i++)
        b.gem(1, -20 + i * 2.8, 50 + Math.sin(i * 1.9) * 3, Math.cos(i * 2.6) * 9, 0xfff6c0, {
          glow: 1,
        });
      return b;
    },
  },
  crackedSky: {
    z: 0,
    every: 40000000,
    make: () => {
      const b = B();
      round(16, (c, s, a, i) => {
        const r = 30 + (i % 3) * 7;
        b.add(
          new THREE.CylinderGeometry(1, 1, 0.8, 3),
          (i % 4) * 2 - 3,
          34 + s * r,
          c * r,
          [0xff6ab0, 0x7df0ff, 0xffd27a, 0xb08aff][i % 4],
          { s: [6 + (i % 3) * 2, 1, 11], rz: PI / 2, rx: a, flat: true, glow: 0.7 },
        );
      });
      return b;
    },
  },
};

export const PLACE_DROP: Record<string, number> = { whale: -1.6, wreck: -0.95 };
const steam = (b: Builder, c: number, y: number, glow: number) => {
  for (let i = 0; i < 5; i++)
    b.ball(
      0.7 + i * 0.35,
      Math.sin(i * 2) * 0.6,
      y + i * 1.7,
      Math.cos(i * 2) * 0.5,
      c,
      { glow },
      7,
    );
  return b;
};

export const PLACE_OBJECTS: Record<string, Make> = {
  bumper: () =>
    B()
      .cyl(3, 3.4, 1.2, 0, -1.6, 0, 0x241a55, 16)
      .cyl(2.4, 2.4, 1.6, 0, -0.5, 0, PINK, 16, { glow: 0.6 })
      .cyl(3, 2.6, 0.7, 0, 1, 0, 0xffffff, 16, { glow: 0.4 })
      .cyl(1.3, 1.3, 0.2, 0, 1.7, 0, GOLD, 12, { glow: 1 })
      .torus(3.2, 0.24, 0, -0.4, 0, CYAN, { rx: PI / 2, glow: 1 }, 18),
  vent: () =>
    steam(
      B()
        .cyl(2.6, 2.8, 0.6, 0, -0.9, 0, 0x5b6474, 12)
        .cyl(2, 2, 0.3, 0, -0.4, 0, 0xff8a4a, 12, { glow: 0.7 })
        .box(4, 0.3, 0.3, 0, -0.1, 0, 0x2b3a52)
        .box(4, 0.3, 0.3, 0, -0.1, 1, 0x2b3a52)
        .box(4, 0.3, 0.3, 0, -0.1, -1, 0x2b3a52),
      0xffffff,
      0.9,
      0.35,
    ),
  mushroom: () => {
    const b = B()
      .cyl(1, 1.5, 2.4, 0, -1.9, 0, 0xf4ead4, 9)
      .ball(3.3, 0, 0.5, 0, 0xe8452c, { s: [1, 0.5, 1] }, 12)
      .cyl(1.1, 1.1, 0.2, 0, 1.95, 0, 0xffffff, 10, { glow: 0.4 });
    round(5, (c, s) => b.ball(0.55, c * 2.3, 1.4, s * 2.3, 0xffffff, { glow: 0.3 }, 6));
    return b;
  },
  geyser: () => {
    const b = B()
      .cyl(1.8, 3.2, 1.6, 0, -1.1, 0, 0x5a3a38, 9, { flat: true })
      .cyl(1.5, 1.5, 0.3, 0, 0.4, 0, 0xffa23a, 9, { glow: 1 })
      .cyl(0.6, 1.2, 5, 0, 0.4, 0, 0xffd06a, 7, { glow: 1 });
    round(5, (c, s, _, i) => b.rock(0.6, c * 1.8, 3.6 + (i % 3), s * 1.8, 0xff7a2a, { glow: 0.9 }));
    return b;
  },
  vineNet: () => {
    const b = B();
    for (const s of [-1, 1])
      b.cyl(0.35, 0.5, 7, 0, -3.4, s * 4.2, 0x8a6a48, 7).ball(1, 0, 3.6, s * 4.2, 0x5f9a4c, {}, 7);
    for (let i = 0; i < 5; i++)
      b.box(0.22, 0.22, 8.2, -Math.sin((i / 4) * PI) * 0.8, -2.6 + i * 1.4, 0, 0x7ab05a, {
        glow: 0.2,
      });
    for (let i = 0; i < 5; i++)
      b.box(0.22, 6, 0.22, -0.5, -2.8, -3 + i * 1.5, 0x9ad06a, { glow: 0.2 });
    return b;
  },
  cog: () => gear(B(), 2.9, 0, 0, 0, 0xe0a640, 2).box(6, 0.5, 4, 0, -3, 0, 0x6a4a2c),
  piston: () =>
    B()
      .cyl(2.7, 2.9, 1.2, 0, -1.8, 0, 0x6a4a2c, 14)
      .cyl(1.1, 1.1, 2, 0, -0.8, 0, 0xe4ecf4, 10)
      .cyl(2.6, 2.6, 0.7, 0, 1, 0, 0xe8452c, 14)
      .cyl(1.6, 1.6, 0.2, 0, 1.65, 0, 0xffe39a, 12, { glow: 0.8 }),
  flipPad: () => {
    const b = B()
      .box(7.2, 0.5, 8.4, 0, -0.6, 0, 0x3a2f7a)
      .box(6.6, 0.3, 7.8, 0, -0.2, 0, 0xa27dff, { glow: 0.6 });
    for (const s of [-1, 1])
      b.cone(1.5, 2.4, 0, s > 0 ? 0.8 : 1.6, s * 2, 0xffffff, 4, { rx: s > 0 ? 0 : PI, glow: 0.9 });
    return b;
  },
  prism: () =>
    B()
      .add(new THREE.CylinderGeometry(1.9, 1.9, 5.4, 3), 0, 0, 0, 0xd8f4ff, {
        flat: true,
        glow: 0.5,
      })
      .box(4, 0.24, 0.4, 2.4, 0.9, 0, 0xff5a8a, { rz: 0.2, glow: 1 })
      .box(4, 0.24, 0.4, 2.4, 0.2, 0, GOLD, { glow: 1 })
      .box(4, 0.24, 0.4, 2.4, -0.6, 0, CYAN, { rz: -0.2, glow: 1 }),
  whale: () => {
    const b = B()
      .ball(4.4, 0, 0.4, 0, 0x4a7ac8, { s: [1.5, 0.62, 0.95] }, 14)
      .ball(4.2, -0.4, -0.5, 0, 0xe4f0fa, { s: [1.4, 0.5, 0.9] }, 12)
      .ball(0.4, -4.6, 0.8, -2.4, 0x1d2436, {}, 6)
      .ball(0.4, -4.6, 0.8, 2.4, 0x1d2436, {}, 6)
      .box(2.4, 0.5, 5.4, 7, 1.6, 0, 0x4a7ac8, { rz: 0.5 })
      .cyl(1, 0.4, 3, -1, 2.8, 0, 0x9fe4ff, 8, { glow: 0.4 });
    round(6, (c, s) => b.ball(0.55, -1 + c * 1.5, 5.8, s * 1.5, 0xffffff, { glow: 0.3 }, 6));
    return b;
  },
  lily: () =>
    B()
      .cyl(3.5, 3.4, 0.4, 0, -0.3, 0, 0x4fae5a, 16)
      .cyl(2.9, 2.9, 0.12, 0, 0.1, 0, 0x7fd06a, 16)
      .cone(0.9, 1.2, 1.6, 0.1, 1.4, 0xff9ac8, 6, { rx: PI })
      .ball(0.4, 1.6, 1.2, 1.4, GOLD, { glow: 0.5 }, 6),
  waterspout: () => {
    const b = B();
    for (let i = 0; i < 9; i++)
      b.torus(
        1.2 + i * 0.4,
        0.55,
        Math.sin(i) * 0.6,
        -8 + i * 2,
        Math.cos(i) * 0.5,
        i % 2 ? 0x8fdcf4 : 0xdff6ff,
        { rx: PI / 2, glow: 0.35 },
        12,
      );
    return b;
  },
  fan: () => {
    const b = B()
      .torus(3.6, 0.4, 0, -0.2, 0, 0x5b6474, { rx: PI / 2 }, 20)
      .cyl(0.6, 0.8, 1, 0, -0.9, 0, 0xe8452c, 8);
    round(5, (_, __, a) =>
      b.box(3, 0.16, 1.1, Math.cos(a) * 1.7, -0.2, Math.sin(a) * 1.7, 0xffffff, {
        ry: -a,
        rx: 0.4,
      }),
    );
    for (let i = 0; i < 3; i++)
      b.torus(1.2 + i * 0.8, 0.12, 0, 1.4 + i * 1.6, 0, 0xc4ecff, { rx: PI / 2, glow: 0.7 }, 14);
    return b;
  },
  bell: () =>
    B()
      .cyl(1, 2, 2.6, 0, -0.8, 0, GOLD, 14, { glow: 0.2 })
      .cyl(2, 2.7, 0.9, 0, -1.7, 0, GOLD, 14, { glow: 0.2 })
      .ball(1, 0, 1.8, 0, GOLD, { glow: 0.2 }, 10)
      .torus(0.6, 0.18, 0, 3, 0, 0xfff2c0, {}, 10)
      .ball(0.6, 0, -2, 0, 0xc98a1c, {}, 7)
      .torus(3.4, 0.14, 0, 0, 0, 0xfff6d0, { rx: PI / 2, glow: 0.9 }, 18),
  sail: () => {
    const b = B().cyl(0.25, 0.25, 9.4, 0, -4.7, 0, 0xc9d3de, 6);
    for (const s of [-1, 1])
      b.add(new THREE.CylinderGeometry(1, 1, 0.2, 3), 0.2, 0, s * 2.3, 0xffb83a, {
        s: [2.6, 1, 4.6],
        rz: PI / 2,
        rx: s * 0.3,
        flat: true,
        glow: 0.6,
      });
    return b.box(0.3, 0.3, 9.6, 0, -0.2, 0, 0xffffff, { glow: 0.4 });
  },
  lens: () =>
    B()
      .torus(5.2, 0.4, 0, 0, 0, 0xffa860, { ry: PI / 2, glow: 0.9 }, 26)
      .torus(4, 0.24, 0.6, 0, 0, 0xfff0d0, { ry: PI / 2, glow: 1 }, 26)
      .torus(5.8, 0.18, 0, 0, 0, 0xc48aff, { ry: PI / 2 - 0.5, glow: 0.8 }, 26)
      .torus(5.8, 0.18, 0, 0, 0, 0xc48aff, { ry: PI / 2 + 0.5, glow: 0.8 }, 26),
  starRay: () => {
    const b = B()
      .add(new THREE.OctahedronGeometry(1), 0, 0, 0, 0x5a4ad8, {
        s: [5, 0.8, 7],
        flat: true,
        glow: 0.3,
      })
      .add(new THREE.OctahedronGeometry(1), 0.6, 0.35, 0, 0xc48aff, {
        s: [3.2, 0.6, 4.6],
        flat: true,
        glow: 0.5,
      })
      .cyl(0.08, 0.3, 6, -6.6, -3, 0, 0x5a4ad8, 5, { rz: PI / 2, glow: 0.4 });
    for (const z of [-1, 1]) b.ball(0.35, 3.4, 0.7, z, 0xffffff, { glow: 1 }, 6);
    for (let i = 0; i < 5; i++) b.gem(0.3, -1 + (i % 2), 0.9, -3 + i * 1.5, 0xfff2b0, { glow: 1 });
    return b;
  },
  bubble: () =>
    B()
      .torus(3.6, 0.2, 0, 0, 0, 0xbff6ff, { glow: 0.8 }, 22)
      .torus(3.6, 0.2, 0, 0, 0, 0xffc4f0, { ry: PI / 2, glow: 0.8 }, 22)
      .torus(3.6, 0.14, 0, 0, 0, 0xd8fbff, { rx: PI / 2, glow: 0.8 }, 22)
      .ball(0.7, -1.4, 1.8, -1.4, 0xffffff, { glow: 1 }, 7),
  icicle: () => {
    const b = B();
    for (const [x, z, h] of [
      [0, 0, 5],
      [0.9, 0.8, 3.6],
      [-0.8, 0.7, 3],
      [0.2, -1, 4],
    ])
      b.cone(0.65, h, x, -2.6, z, 0xc4ecff, 5, { glow: 0.3 });
    return b;
  },
  wreck: () =>
    B()
      .box(4.8, 1.1, 2.4, 0, 0.2, 0, 0x9a6a3c, { rz: 0.08 })
      .box(2.4, 0.9, 2.1, -0.2, 1.2, 0, 0x7a5234)
      .box(1.6, 0.2, 2, 2, 1.7, 0, 0xa8784a, { rz: 0.7 })
      .cyl(0.5, 0.5, 2.6, -1.5, -0.8, 0, 0x2b2f3a, 8, { rx: PI / 2 })
      .ball(0.8, 0.6, 2, -0.4, 0x5f9a4c, {}, 6),
  scrapHeap: () =>
    B()
      .box(2.4, 1.4, 2.4, -0.6, -1.9, 0, 0x7a88a8, { ry: 0.4 })
      .box(1.6, 1.6, 1.6, 0.9, -1.4, 0.6, 0x9aa4b8, { rz: 0.5, ry: 0.8 })
      .cyl(0.7, 0.7, 2.6, 0, -0.6, -0.5, 0xd8dee8, 9, { rz: 1 })
      .box(2.6, 0.2, 1.4, -0.6, 0.6, 0.2, 0x3f8aff, { rz: -0.5, glow: 0.5 })
      .ball(0.35, 1.2, 1, 0, 0xff5a3a, { glow: 1 }, 6),
  iceBlock: () =>
    B()
      .box(3.4, 3.6, 3.8, 0, -1.8, 0, 0xa8dcf8, { glow: 0.15 })
      .box(3, 0.4, 3.4, 0, 1.7, 0, 0xffffff)
      .box(0.3, 2.2, 0.4, -1.75, -0.8, -0.7, 0xffffff, { rz: 0.3, glow: 0.4 }),
  lavaPool: () => flatPatch(0xff5a1f, 0xffb43a, 0.7),
};
