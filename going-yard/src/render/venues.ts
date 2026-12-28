import type { StadiumDef, StadiumId } from "../config/stadiums";
import type { Builder } from "./builder";

/** What a venue may build with, beyond plain shapes. */
export interface Kit {
  s: Builder;
  d: StadiumDef;
  /**
   * A bank of seats with people. `ry` 0 faces -z. Local rows climb away from the field.
   * `lift` raises it as an upper deck, and `full` is how many seats are taken.
   */
  stand(
    x: number,
    z: number,
    ry: number,
    width: number,
    rows: number,
    lift?: number,
    full?: number,
  ): void;
}
const PI = Math.PI;
/** Turns something placed at angle `a` from straight ahead so its back faces away from the plate. */
const out = (a: number) => PI / 2 - a;
const on = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
const deg = (n: number) => (n * PI) / 180;

/** The usual seats: two sides, the backstop and its corners. */
function bowl(k: Kit, rows: number, back = rows): void {
  k.stand(14, 30, 0, 26, rows);
  k.stand(14, -30, PI, 26, rows);
  k.stand(-15, 0, -PI / 2, 24, back);
  k.stand(-9, 21, -PI / 4, 16, rows);
  k.stand(-9, -21, (-PI * 3) / 4, 16, rows);
}
function lights(k: Kit, at: [number, number][], h: number, arms = 6): void {
  const { s, d } = k;
  for (const [x, z] of at) {
    const ry = z > 0 ? 0.7 : -0.7;
    s.cyl(0.4, 0.7, h, x, 0, z, d.steel, 8).box(1.2, 5, 8, x, h - 1, z, 0x3a4152, { ry });
    for (let i = 0; i < arms; i++)
      s.box(1.5, 1.6, 1.8, x, h - 0.5 + (i % 2) * 2.2, z + ((i % 3) - 1) * 2.5, 0xfffbe0, {
        ry,
        glow: 0.9,
      });
  }
}
const CORNERS: [number, number][] = [
  [70, 74],
  [70, -74],
  [4, 46],
  [4, -46],
];
function statue(s: Builder, x: number, z: number, h: number, color: number, base: number): void {
  const f = z > 0 ? -1 : 1;
  s.box(4, 3, 4, x, 0, z, base)
    .box(4.6, 0.5, 4.6, x, 3, z, base)
    .cyl(0.42, 0.5, 2.4 * h, x - 0.6, 3.5, z, color, 8)
    .cyl(0.42, 0.5, 2.4 * h, x + 0.6, 3.5, z, color, 8)
    .cyl(1, 0.8, 2.6 * h, x, 3.5 + 2.2 * h, z, color, 10)
    .ball(0.85 * h, x, 4.4 + 5 * h, z, color, {}, 12)
    .box(1.1 * h, 0.16, 1.4 * h, x, 4.6 + 5 * h, z + f * 0.8, color)
    .cyl(0.24, 0.16, 5 * h, x + 0.9, 4.6 + 3.6 * h, z + f * 0.6, color, 7, { rz: -0.7 });
}
function pennants(k: Kit, x0: number, x1: number, y: number, z: number): void {
  for (let i = 0; i <= 14; i++) {
    const x = x0 + ((x1 - x0) * i) / 14;
    const sag = Math.sin((i / 14) * PI) * 2;
    k.s.cone(0.5, 1.2, x, y - sag - 1.2, z, i % 2 ? k.d.trim : k.d.seat, 3, { rx: PI });
  }
}

/** Each builds everything but the grass, fence, bases and fielders, which every venue shares. */
export const VENUES: Record<Exclude<StadiumId, "field">, (k: Kit) => void> = {
  highschool(k) {
    const { s, d } = k;
    k.stand(14, 30, 0, 24, 4);
    k.stand(14, -30, PI, 24, 4);
    k.stand(-15, 0, -PI / 2, 18, 4);
    // The school, along left field.
    const [x, z] = [110, -30];
    s.box(12, 11, 56, x, 0, z, 0xa8483a, { ry: 0.5 })
      .box(13, 1, 57, x, 11, z, 0xf1e6cf, { ry: 0.5 })
      .box(14, 17, 12, x, 0, z, 0xb8533f, { ry: 0.5 })
      .box(15, 1.2, 13, x, 17, z, 0xf1e6cf, { ry: 0.5 })
      .cyl(2, 2, 0.6, x - 6.6, 12.5, z + 3.7, 0xfffbe8, 16, { rz: PI / 2, ry: 0.5, glow: 0.4 });
    for (let i = -4; i <= 4; i++) {
      if (Math.abs(i) < 1) continue;
      for (const y of [2, 6.6])
        s.box(0.5, 2.8, 3.4, x - 5.6 + i * 5.7 * 0.48, y, z + 3 + i * 5.7 * 0.88, 0xa9d8ee, {
          ry: 0.5,
          glow: 0.2,
        });
    }
    s.box(0.5, 4, 5, x - 6.6, 0, z + 3.7, 0x5c1822, { ry: 0.5 });
    // The bus that brought the other team.
    s.box(11, 3.4, 3.2, 96, 0.9, 44, 0xffc21a, { ry: -0.6 })
      .box(10, 1.2, 3.3, 96, 2.5, 44, 0x2b3a52, { ry: -0.6 })
      .box(11.1, 0.3, 3.3, 96, 1.7, 44, 0x22252e, { ry: -0.6 });
    for (const u of [-3.4, 3.4])
      s.cyl(0.8, 0.8, 3.5, 96 + u * 0.82, -0.9, 44 + u * 0.56, 0x22252e, 10, {
        rx: PI / 2,
        ry: -0.6,
      });
    // Flagpole and a hand-painted board.
    s.cyl(0.14, 0.2, 18, 97, 0, -14, 0xe8edf5, 6)
      .box(0.1, 2.6, 4.2, 97, 14.6, -11.8, d.wall)
      .box(0.14, 0.7, 4.2, 97, 15.5, -11.8, d.trim)
      .box(1, 6, 13, 97, 3, 19, 0x1f3d33, { ry: -0.2 })
      .box(1.2, 0.8, 13.6, 97, 9, 19, d.trim, { ry: -0.2 })
      .box(0.4, 1.3, 9, 96.3, 6.6, 19, 0xfff7e6, { ry: -0.2, glow: 0.3 })
      .box(0.4, 1.1, 4, 96.4, 4.3, 16.5, 0xffe9a0, { ry: -0.2, glow: 0.5 })
      .box(0.4, 1.1, 4, 96.4, 4.3, 21.5, 0xffe9a0, { ry: -0.2, glow: 0.5 });
    for (const zz of [15, 23]) s.cyl(0.3, 0.3, 3, 97, 0, zz, d.steel, 6);
    lights(k, CORNERS.slice(0, 2), 20, 4);
  },

  college(k) {
    const { s, d } = k;
    bowl(k, 8, 9);
    // Ivy up the brick wall.
    for (let i = 0; i < 46; i++) {
      const a = deg(-43 + (i / 45) * 86);
      const [x, z] = on(a, 91.5);
      if (Math.abs(z) < 7) continue;
      s.rock(
        1.1 + ((i * 7) % 5) * 0.22,
        x,
        0.8 + ((i * 3) % 4) * 0.55,
        z,
        i % 3 ? 0x3d8a3f : 0x57a84a,
        {
          s: [0.4, 1, 1.3],
          ry: -a,
        },
      );
    }
    // The bell tower and two halls behind it.
    const stone = 0xd9cdb4;
    s.box(9, 40, 9, 112, 0, -34, stone)
      .box(10.4, 1.4, 10.4, 112, 26, -34, 0xb9a985)
      .box(10.4, 1.4, 10.4, 112, 40, -34, 0xb9a985)
      .box(9.6, 7, 3, 112, 29, -34, 0x3a3240)
      .box(3, 7, 9.6, 112, 29, -34, 0x3a3240)
      .cone(1.7, 2.6, 112, 30.5, -34, 0xd9a520, 12)
      .cyl(3, 3, 0.7, 107.2, 18, -34, 0xfffbe8, 18, { rz: PI / 2, glow: 0.5 })
      .cone(7.4, 13, 112, 41.4, -34, 0x4a7f78, 4, { ry: PI / 4 });
    for (const [x, z, w] of [
      [112, -60, 34],
      [112, 44, 40],
    ]) {
      s.box(12, 13, w, x, 0, z, 0x9a4a36).roof(14, 7, w + 2, x, 13, z, 0x4a5262);
      for (let i = 0; i < 6; i++)
        s.box(0.6, 7, 2.4, x - 6, 3, z + (i - 2.5) * (w / 6.4), 0xffe39a, { glow: 0.35 })
          .cone(1.2, 1.6, x - 6, 10, z + (i - 2.5) * (w / 6.4), 0xffe39a, 4, { glow: 0.35 })
          .box(1.4, 12, 1, x - 6.6, 0, z + (i - 3) * (w / 6.4), stone);
    }
    s.box(1.4, 8, 18, 99, 5, 20, 0x22406e, { ry: -0.2 })
      .box(1.6, 1, 19, 99, 13, 20, 0xf4b52f, { ry: -0.2 })
      .box(0.4, 1.8, 12, 98.1, 10, 20, 0xfff7e6, { ry: -0.2, glow: 0.4 })
      .box(0.4, 1.6, 5, 98.1, 6.6, 16.5, 0xffe9a0, { ry: -0.2, glow: 0.7 })
      .box(0.4, 1.6, 5, 98.1, 6.6, 23.5, 0xffe9a0, { ry: -0.2, glow: 0.7 });
    for (const z of [13, 27]) s.cyl(0.5, 0.6, 6, 99, 0, z, d.steel, 8);
    pennants(k, 2, 27, 13, 32);
    pennants(k, 2, 27, 13, -32);
    lights(k, CORNERS, 28);
  },

  minor(k) {
    const { s, d } = k;
    bowl(k, 6);
    // Signs on signs along the outfield.
    const ads = [0xe8452c, 0xffd24a, 0x35a7c4, 0xf078a8, 0x3fae6a, 0x7a5cff, 0xfff1d0];
    for (let i = 0; i < 12; i++) {
      const a = deg((i < 6 ? -41 : 13) + (i % 6) * 5.6);
      const [x, z] = on(a, 95.5 + (i % 3) * 1.4);
      const h = 4.6 + ((i * 5) % 4) * 1.2;
      const y = 3.4 + ((i * 3) % 3) * 1.5;
      const c = ads[i % 7];
      s.box(0.5, h, 8.4, x, y, z, c, { ry: -a })
        .box(0.6, h * 0.34, 5.6, x - 0.1, y + h * 0.42, z, i % 7 === 6 ? 0xe8452c : 0xffffff, {
          ry: -a,
          glow: 0.3,
        })
        .box(0.3, y + 1, 0.4, x + 0.4, 0, z + 2.4, d.steel)
        .box(0.3, y + 1, 0.4, x + 0.4, 0, z - 2.4, d.steel);
    }
    // Ferris wheel beyond right field.
    const [wx, wz, wy] = [110, 44, 21];
    s.torus(17, 0.5, wx, wy, wz, 0xffffff, { ry: PI / 2, glow: 0.3 }, 32)
      .torus(14, 0.3, wx, wy, wz, d.trim, { ry: PI / 2, glow: 0.6 }, 28)
      .cyl(1.4, 1.4, 4, wx, wy - 2, wz, d.trim, 12, { rz: PI / 2 })
      .box(1, 25, 1, wx + 1.6, -2, wz - 5.6, d.steel, { rx: 0.25 })
      .box(1, 25, 1, wx + 1.6, -2, wz + 5.6, d.steel, { rx: -0.25 });
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * PI * 2;
      s.box(0.3, 34, 0.3, wx, wy - 17, wz, 0xffffff, { rx: t / 2 }).cyl(
        1.5,
        1.2,
        2.2,
        wx - 0.6,
        wy + Math.cos(t) * 17 - 2.6,
        wz + Math.sin(t) * 17,
        ads[i % 6],
        8,
        { glow: 0.2 },
      );
    }
    // The bottle the park is named for.
    s.cyl(4, 4.2, 15, 108, 0, -38, 0x2f9a5a, 14, { glow: 0.12 })
      .cyl(1.5, 4, 6, 108, 15, -38, 0x2f9a5a, 14, { glow: 0.12 })
      .cyl(1.5, 1.5, 4, 108, 21, -38, 0x2f9a5a, 14, { glow: 0.12 })
      .cyl(2.1, 1.9, 1.2, 108, 25, -38, 0xe8452c, 14)
      .cyl(4.3, 4.3, 6, 108, 5, -38, 0xfff1d0, 14)
      .ball(1.6, 104.4, 8, -38, 0xe8452c, { s: [0.4, 1, 1] }, 12);
    s.box(1.4, 8, 16, 98, 5, -19, 0x14525f, { ry: 0.2 }).box(1.6, 1, 17, 98, 13, -19, d.trim, {
      ry: 0.2,
      glow: 0.3,
    });
    for (let i = 0; i < 6; i++)
      s.box(0.4, 1.6, 1.4, 97.1, 8.6, -24 + i * 2, 0xffe9a0, { ry: 0.2, glow: 0.8 });
    pennants(k, 2, 27, 10, 30);
    pennants(k, 2, 27, 10, -30);
    lights(k, CORNERS, 24);
  },

  major(k) {
    const { s, d } = k;
    bowl(k, 8, 8);
    // Upper decks, held up behind the lower ones.
    k.stand(14, 41, 0, 34, 7, 11);
    k.stand(14, -41, PI, 34, 7, 11);
    k.stand(-26, 0, -PI / 2, 34, 7, 11);
    k.stand(-16, 31, -PI / 4, 20, 7, 11);
    k.stand(-16, -31, (-PI * 3) / 4, 20, 7, 11);
    for (const sg of [-1, 1]) {
      for (let i = 0; i < 5; i++) s.cyl(0.6, 0.8, 11, 0 + i * 7, 0, sg * 42, d.steel, 8);
      s.box(34, 1.4, 0.5, 14, 9.7, sg * 40.2, 0xffe9a0, { glow: 0.7 });
      // Seats beyond the fence, either side of the ball's way out.
      for (const a of [18, 27, 36]) {
        const [x, z] = on(deg(a) * sg, 97);
        k.stand(x, z, out(deg(a) * sg), 14.5, 7, 1.5);
      }
      const [cx, cz] = on(deg(43) * sg, 104);
      s.cyl(3, 3.4, 30, cx, 0, cz, d.steel, 12).cone(4, 5, cx, 30, cz, d.wall, 12);
    }
    // The big screen, over the middle and above anything but a moonshot.
    s.box(3, 17, 44, 124, 27, -30, 0x1a2233, { ry: 0.25 })
      .box(0.6, 13.5, 40, 122.1, 29, -29.6, 0x2f7fd6, { ry: 0.25, glow: 0.55 })
      .ball(4.4, 121.6, 36, -20, 0xffffff, { s: [0.2, 1, 1], glow: 0.6 }, 16)
      .box(0.7, 2.6, 18, 121.2, 38, -34, 0xffffff, { ry: 0.25, glow: 0.8 })
      .box(0.7, 1.6, 14, 121, 34.5, -35, 0xffd24a, { ry: 0.25, glow: 0.8 })
      .box(0.7, 1.6, 10, 120.6, 31.4, -36.6, 0x7df0ff, { ry: 0.25, glow: 0.8 });
    for (const z of [-46, -14]) s.cyl(1, 1.2, 28, 124, 0, z, d.steel, 8);
    lights(k, [...CORNERS, [-24, 44], [-24, -44]], 38);
  },

  championship(k) {
    const { s, d } = k;
    bowl(k, 9, 9);
    k.stand(14, 43, 0, 36, 8, 12);
    k.stand(14, -43, PI, 36, 8, 12);
    k.stand(-28, 0, -PI / 2, 36, 8, 12);
    k.stand(-18, 32, -PI / 4, 22, 8, 12);
    k.stand(-18, -32, (-PI * 3) / 4, 22, 8, 12);
    for (const sg of [-1, 1]) {
      for (const a of [17, 26, 35, 43]) {
        const [x, z] = on(deg(a) * sg, 98);
        k.stand(x, z, out(deg(a) * sg), 15, 8, 2);
        s.box(0.5, 1.2, 14, x - 1, 3.3, z, d.trim, { ry: -deg(a) * sg, glow: 1 });
      }
      // Ribbon boards along both decks.
      s.box(36, 1.6, 0.5, 14, 10.6, sg * 42.2, d.trim, { glow: 0.9 });
      for (let i = 0; i < 9; i++)
        s.box(2.4, 0.9, 0.7, -2 + i * 4, 10.95, sg * 42, i % 2 ? d.seat : 0xffffff, { glow: 0.8 });
      // Trophies at the gate.
      const [tx, tz] = [104, sg * 19];
      s.box(4, 5, 4, tx, 0, tz, 0x1b1636)
        .cyl(1, 1.6, 2, tx, 5, tz, d.trim, 12, { glow: 0.3 })
        .cyl(3, 1.2, 5, tx, 7, tz, d.trim, 14, { glow: 0.3 })
        .torus(1.8, 0.35, tx, 9.6, tz + 3, d.trim, { ry: PI / 2, glow: 0.3 }, 14)
        .torus(1.8, 0.35, tx, 9.6, tz - 3, d.trim, { ry: PI / 2, glow: 0.3 }, 14)
        .ball(1.7, tx, 13.4, tz, 0xffffff, { glow: 0.3 }, 12);
      // Searchlights.
      for (const [x, lean] of [
        [90, 0.35],
        [60, -0.25],
      ])
        s.cyl(5, 0.5, 90, x, 0, sg * 88, 0x8f88d8, 10, { rx: sg * lean, glow: 0.25 });
    }
    // Ribs of an open roof.
    for (const x of [-24, 2, 28])
      s.torus(58, 1.1, x, 0, 0, d.steel, { ry: PI / 2 }, 30, PI).torus(
        57,
        0.35,
        x,
        0,
        0,
        d.trim,
        { ry: PI / 2, glow: 1 },
        30,
        PI,
      );
    lights(k, [...CORNERS, [-24, 48], [-24, -48]], 36);
  },

  hall(k) {
    const { s, d } = k;
    bowl(k, 6);
    const marble = d.steel;
    // A colonnade around the outfield, open in the middle.
    for (const sg of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const a = deg(11 + i * 4.6) * sg;
        const [x, z] = on(a, 101);
        s.cyl(1.1, 1.3, 14, x, 1.2, z, marble, 12)
          .box(3.4, 1.2, 3.4, x, 0, z, marble, { ry: -a })
          .box(3.2, 1, 3.2, x, 15.2, z, marble, { ry: -a })
          .box(4, 2.2, 8.4, x, 16.2, z, marble, { ry: -a })
          .box(4.6, 0.5, 8.4, x, 18.4, z, d.trim, { ry: -a });
      }
      // Bronze greats on their plinths.
      for (const [x, z] of [
        [98, 13.5],
        [30, 27],
        [46, 45],
      ])
        statue(s, x, sg * z + (x < 60 ? sg * 6 : 0), 1, 0xb07a34, marble);
    }
    // The rotunda.
    s.cyl(15, 15, 13, 122, 0, -40, marble, 24)
      .cyl(16, 16, 1.4, 122, 13, -40, d.trim, 24)
      .ball(14.4, 122, 14, -40, d.trim, { s: [1, 0.9, 1], glow: 0.12 }, 24)
      .cyl(1.6, 1.6, 4, 122, 26, -40, marble, 10)
      .cone(2, 4, 122, 30, -40, d.trim, 10);
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * PI * 2;
      s.cyl(0.8, 0.9, 13, 122 + Math.cos(t) * 16.4, 0, -40 + Math.sin(t) * 16.4, 0xffffff, 8);
    }
    s.box(1.4, 7, 18, 99, 21, -40, 0x7a2f3a, { ry: 0.4 }).box(0.4, 2, 12, 98, 24, -39.6, d.trim, {
      ry: 0.4,
      glow: 0.5,
    });
    lights(k, CORNERS, 24, 4);
  },

  lunar(k) {
    const { s, d } = k;
    bowl(k, 5);
    // Glass over the seats, so people can take their helmets off.
    for (const sg of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        s.torus(9, 0.3, 2 + i * 6, 0, sg * 33, d.steel, { ry: PI / 2 }, 18, PI);
      s.box(24.6, 0.4, 0.4, 14, 9, sg * 33, d.trim, { glow: 0.9 });
      // Rockets, parked.
      const [x, z] = [108, sg * 34];
      s.cyl(3, 3.4, 20, x, 4, z, 0xffffff, 14)
        .cyl(3.05, 3.05, 3, x, 15, z, sg > 0 ? 0xff8a3c : d.trim, 14)
        .cone(3, 8, x, 24, z, sg > 0 ? 0xff8a3c : d.trim, 14)
        .ball(1.2, x - 2.8, 20, z, 0x2b3a52, { s: [0.4, 1, 1] }, 12)
        .cone(2.4, 4, x, 0.4, z, 0x5b6474, 12);
      for (let i = 0; i < 4; i++)
        s.box(
          4,
          6,
          0.5,
          x + Math.cos((i * PI) / 2) * 3.6,
          1.5,
          z + Math.sin((i * PI) / 2) * 3.6,
          0xff8a3c,
          {
            ry: (-i * PI) / 2,
          },
        );
    }
    // A dish for a scoreboard's neighbour, and the board.
    s.cyl(0.8, 1.2, 12, 104, 0, -20, d.steel, 8)
      .ball(7, 102, 15, -20, 0xffffff, { s: [0.35, 1, 1] }, 18)
      .cyl(0.2, 0.2, 6, 98, 12.2, -20, d.steel, 6, { rz: PI / 2 })
      .ball(0.6, 95, 15.2, -20, 0xff5a4a, { glow: 1 }, 8)
      .box(1.2, 7, 17, 100, 6, 20, 0x22283a, { ry: -0.2 })
      .box(0.4, 1.6, 12, 99.2, 10, 20, 0x7df0ff, { ry: -0.2, glow: 1 })
      .box(0.4, 1.4, 5, 99.2, 7.4, 16.4, 0xffd24a, { ry: -0.2, glow: 1 })
      .box(0.4, 1.4, 5, 99.2, 7.4, 23.6, 0xffd24a, { ry: -0.2, glow: 1 });
    for (const z of [14, 26]) s.cyl(0.4, 0.5, 7, 100, 0, z, d.steel, 8);
    s.box(2.6, 1.8, 0.1, 96.4, 8, -9, 0xd8322f, { ry: PI / 2 }).cyl(
      0.1,
      0.1,
      10,
      96.4,
      0,
      -10.3,
      0xe8edf5,
      5,
    );
    lights(k, CORNERS, 22);
  },

  cosmic(k) {
    const { s, d } = k;
    bowl(k, 7, 8);
    // Decks that hang in the air on nothing at all.
    for (const sg of [-1, 1]) {
      k.stand(14, sg * 46, sg > 0 ? 0 : PI, 30, 6, 15);
      s.cone(9, 9, 8, 6, sg * 50, d.steel, 6, { rx: PI }).cone(9, 9, 20, 6, sg * 50, d.steel, 6, {
        rx: PI,
      });
      for (const a of [18, 28, 38]) {
        const [x, z] = on(deg(a) * sg, 99);
        const lift = 4 + (a % 9);
        k.stand(x, z, out(deg(a) * sg), 13, 5, lift);
        s.gem(3.6, x + 2, lift - 2, z, a % 4 ? d.trim : d.seat, { s: [1, 1.5, 1], glow: 0.6 });
      }
      for (let i = 0; i < 3; i++)
        s.gem(3, 84 + i * 14, 34 + i * 6, sg * (50 - i * 8), [0x7dffb0, 0xffe08a, 0xb48bff][i], {
          s: [1, 2.2, 1],
          glow: 0.7,
        });
    }
    // Rings the ball goes out through.
    for (const [x, r, c] of [
      [104, 30, d.trim],
      [116, 38, d.seat],
      [128, 46, 0xffe08a],
    ])
      s.torus(r, 0.8, x, 12, 0, c, { ry: PI / 2, glow: 1 }, 40);
    // A small star, kept on a leash.
    s.ball(5, 118, 40, -50, 0xffe9a0, { glow: 1 }, 18)
      .torus(9, 0.4, 118, 40, -50, 0xff9d4a, { rx: 1.2, glow: 1 }, 28)
      .torus(11, 0.3, 118, 40, -50, 0xff6fd8, { rx: 1.9, ry: 0.5, glow: 1 }, 28);
    for (const [x, z] of CORNERS)
      s.cyl(0.2, 1.6, 24, x, 0, z, d.steel, 5, { flat: true }).gem(3, x, 28, z, 0xfffbe0, {
        s: [1, 1.5, 1],
        glow: 1,
      });
  },
};
