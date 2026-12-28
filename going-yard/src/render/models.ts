import * as THREE from "three";
import { Builder } from "./builder";
import { PLACE_DROP, PLACE_LANDMARKS, PLACE_OBJECTS, PLACE_PROPS } from "./placeModels";

/**
 * Every prop in the game, modelled in code. Conventions: the ball flies along +x, props stand on
 * y = 0, and the front of a building faces -z (the generator turns it toward the road).
 */
const B = () => new Builder();
type Make = () => Builder;
const PI = Math.PI;
const LIT = 0xffe39a;
const GLASS = 0x8fc7e8;

function house(wall: number, roof: number, door: number, wing: boolean): Builder {
  const b = B()
    .box(8, 4.4, 7, 0, 0, 0, wall)
    .roof(9.2, 3.2, 8, 0, 4.4, 0, roof)
    .box(8.3, 0.5, 7.3, 0, 0, 0, 0xb9b2a4)
    .box(1.5, 2.7, 0.2, 0.4, 0.3, -3.55, door)
    .box(2.4, 0.25, 1.4, 0.4, 0, -4.2, 0xd6cfc0)
    .box(1, 2, 1, 2.4, 6, 1, 0xa95b45);
  for (const x of [-2.4, 2.8])
    b.box(1.7, 1.6, 0.16, x, 1.5, -3.55, GLASS, { glow: 0.15 })
      .box(2.1, 0.18, 0.3, x, 1.3, -3.6, 0xffffff)
      .box(0.12, 1.6, 0.2, x, 1.5, -3.58, 0xffffff);
  if (wing)
    b.box(4.4, 3.2, 5.4, -5.6, 0, 0.4, wall)
      .roof(5.2, 2, 6.2, -5.6, 3.2, 0.4, roof)
      .box(3.2, 2.2, 0.2, -5.6, 0, -2.35, 0xf4efe2)
      .box(3.2, 0.1, 0.24, -5.6, 1, -2.36, 0xcfc7b4);
  return b;
}
function shop(wall: number, awning: number, sign: number, h: number): Builder {
  const b = B()
    .box(12, h, 9, 0, 0, 0, wall)
    .box(12.5, 0.7, 9.5, 0, h, 0, 0x5b5148)
    .box(10, 2.6, 0.2, 0, 0.5, -4.55, 0x9ad4ea, { glow: 0.3 })
    .box(1.6, 3, 0.3, 3.4, 0, -4.6, 0x4a3b33)
    .box(8, 1.5, 0.4, -0.5, h - 1.9, -4.7, sign, { glow: 0.35 })
    .box(6, 0.35, 0.5, -0.5, h - 1.3, -4.8, 0xffffff, { glow: 0.5 });
  for (let i = 0; i < 8; i++)
    b.box(1.4, 0.16, 2, -4.9 + i * 1.4, 3.3, -5.3, i % 2 ? 0xfff7e6 : awning, { rx: -0.35 });
  return b.box(2, 1.2, 2, 3, h + 0.7, 1.5, 0xb7b2a8).cyl(0.5, 0.5, 1.4, -3, h + 0.7, 2, 0xb7b2a8);
}
function tower(w: number, h: number, wall: number, trim: number, lit: number): Builder {
  return B()
    .box(w, h, w, 0, 0, 0, wall)
    .box(w + 0.8, 3.6, w + 0.8, 0, 0, 0, trim)
    .box(w + 0.6, 0.9, w + 0.6, 0, h, 0, trim)
    .box(w * 0.5, 2.6, w * 0.5, 0, h + 0.9, 0, trim)
    .windows(w * 0.92, w, 5, h - 1, 4, Math.round(h / 4.4), LIT, 0.5, lit)
    .box(w * 0.7, 2.2, 0.3, 0, 0.5, -w / 2 - 0.45, 0xbfe6f5, { glow: 0.35 });
}
function neon(w: number, h: number, a: number, c: number): Builder {
  const b = B()
    .cyl(w * 0.42, w * 0.6, h, 0, 0, 0, 0x2c2f63, 6, { flat: true })
    .cyl(w * 0.2, w * 0.42, h * 0.16, 0, h, 0, 0x3a3f7d, 6, { flat: true });
  for (let i = 1; i < 7; i++)
    b.cyl(
      w * (0.63 - i * 0.026),
      w * (0.63 - i * 0.026),
      0.7,
      0,
      (h * i) / 7,
      0,
      i % 2 ? a : c,
      6,
      { glow: 1 },
    );
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * PI * 2;
    b.box(0.3, h * 0.9, 0.3, Math.sin(t) * w * 0.55, 0, Math.cos(t) * w * 0.55, i % 2 ? a : c, {
      glow: 0.9,
      rx: 0,
    });
  }
  return b.cyl(0.1, 0.25, h * 0.3, 0, h * 1.16, 0, c, 5, { glow: 1 });
}
function treeRound(a: number, c: number): Builder {
  return B()
    .cyl(0.32, 0.5, 2.6, 0, 0, 0, 0x8a5a36, 6)
    .rock(2.1, 0, 4, 0, a, {}, 1)
    .rock(1.5, 1.3, 3.4, 0.5, c, {}, 1)
    .rock(1.4, -1.2, 3.5, -0.5, c, {}, 1)
    .rock(1.3, 0.1, 5.4, 0.2, a, {}, 1);
}
function pine(leaf: number, tip: number): Builder {
  return B()
    .cyl(0.3, 0.45, 1.8, 0, 0, 0, 0x74492d, 6)
    .cone(2.5, 3.2, 0, 1.3, 0, leaf)
    .cone(2, 2.9, 0, 3.2, 0, leaf, 7, { ry: 0.4 })
    .cone(1.4, 2.7, 0, 5, 0, tip, 7, { ry: 0.9 });
}
function cloud(tint: number): Builder {
  return B()
    .ball(3, 0, 1.4, 0, 0xffffff, { glow: 0.25 }, 10)
    .ball(2.2, 3, 0.8, 0.4, tint, { glow: 0.25 }, 9)
    .ball(2.3, -3, 0.9, -0.3, tint, { glow: 0.25 }, 9)
    .ball(1.7, 1.2, 2.6, 0.9, 0xffffff, { glow: 0.25 }, 8)
    .ball(1.5, -5, 0.3, 0.2, tint, { glow: 0.25 }, 8)
    .ball(1.5, 5, 0.2, 0, tint, { glow: 0.25 }, 8);
}
function carBody(b: Builder, paint: number): Builder {
  b.box(4.6, 0.9, 2.1, 0, 0.45, 0, paint)
    .box(2.6, 0.85, 1.85, -0.25, 1.3, 0, paint)
    .box(2.3, 0.6, 1.95, -0.25, 1.38, 0, 0x2b3a52)
    .box(2.75, 0.55, 1.6, -0.25, 1.38, 0, 0x7fb4d4);
  b.box(0.12, 0.3, 0.5, 2.3, 0.8, 0.6, 0xfff3c0, { glow: 0.8 })
    .box(0.12, 0.3, 0.5, 2.3, 0.8, -0.6, 0xfff3c0, { glow: 0.8 })
    .box(0.12, 0.28, 1.8, -2.3, 0.8, 0, 0xd8322f, { glow: 0.4 });
  for (const x of [-1.4, 1.4])
    for (const z of [-1, 1])
      b.cyl(0.48, 0.48, 0.35, x, 0.3, z, 0x22252e, 10, { rx: PI / 2 }).cyl(
        0.22,
        0.22,
        0.38,
        x,
        0.29,
        z,
        0xd5d9de,
        8,
        { rx: PI / 2 },
      );
  return b;
}

export const PROPS: Record<string, Make> = {
  ...PLACE_PROPS,
  // greenery
  treeRound: () => treeRound(0x5fb648, 0x4a9d3f),
  bush: () =>
    B()
      .rock(1, 0, 0.6, 0, 0x57aa45, {}, 1)
      .rock(0.8, 0.9, 0.45, 0.2, 0x6bbd50, {}, 1)
      .rock(0.7, -0.8, 0.4, -0.1, 0x4b9a3f, {}, 1),
  pine: () => pine(0x2f7d4a, 0x3f9657),
  pineSnow: () =>
    pine(0x3a7a6a, 0xf4fbff)
      .cone(2.1, 0.9, 0, 3.35, 0, 0xf4fbff)
      .cone(1.65, 0.8, 0, 5.1, 0, 0xf4fbff),
  palm: () => {
    const b = B();
    for (let i = 0; i < 6; i++)
      b.cyl(0.24, 0.32, 1.2, i * i * 0.05, i * 1.1, 0, i % 2 ? 0xa87a4a : 0xb98a56, 6, {
        rz: -0.05 * i,
      });
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * PI * 2;
      b.add(
        new THREE.ConeGeometry(0.6, 3.6, 4),
        1.4 + Math.cos(t) * 1.5,
        6.6,
        Math.sin(t) * 1.5,
        i % 2 ? 0x4aa84a : 0x5fbd4f,
        { ry: -t, rz: -PI / 2 - 0.35, flat: true, s: [0.3, 1, 1] },
      );
    }
    return b.ball(0.35, 1.3, 6.3, 0.3, 0x7a4a22).ball(0.35, 1.6, 6.2, -0.3, 0x7a4a22);
  },
  // streets
  houseA: () => house(0xfff0d2, 0xd5553f, 0x2f6fb0, true),
  houseB: () => house(0xbfe0ec, 0x4a5f86, 0xd9553f, false),
  houseC: () => house(0xf7c9b0, 0x5b8a57, 0xffffff, true),
  picket: () => {
    const b = B().box(9, 0.14, 0.1, 0, 0.4, 0, 0xffffff).box(9, 0.14, 0.1, 0, 0.85, 0, 0xffffff);
    for (let i = 0; i < 12; i++) b.box(0.4, 1.2, 0.12, -4.4 + i * 0.8, 0, 0, 0xffffff);
    return b;
  },
  lamp: () =>
    B()
      .cyl(0.09, 0.15, 5.6, 0, 0, 0, 0x3d4a5e, 6)
      .box(0.14, 0.14, 1.7, 0, 5.5, -0.8, 0x3d4a5e)
      .box(0.5, 0.22, 0.9, 0, 5.35, -1.6, LIT, { glow: 0.8 }),
  bench: () =>
    B()
      .box(2.6, 0.16, 0.8, 0, 0.6, 0, 0xc27b43)
      .box(2.6, 0.7, 0.14, 0, 0.8, 0.4, 0xc27b43)
      .box(0.16, 0.6, 0.7, -1, 0, 0, 0x3d4a5e)
      .box(0.16, 0.6, 0.7, 1, 0, 0, 0x3d4a5e),
  parked: () => carBody(B(), 0xffffff),
  billboard: () =>
    B()
      .cyl(0.3, 0.35, 6, -2.4, 0, 0, 0x5b6474, 6)
      .cyl(0.3, 0.35, 6, 2.4, 0, 0, 0x5b6474, 6)
      .box(9.4, 4.9, 0.4, 0, 5, 0, 0x39424f)
      .box(9, 4.5, 0.3, 0, 5.2, -0.15, 0xfff3d6, { glow: 0.2 })
      .ball(1.3, 2.4, 7.4, -0.35, 0xffffff, { s: [1, 1, 0.2] })
      .torus(1, 0.08, 2.4, 7.4, -0.6, 0xd8322f, {}, 12, 1.6)
      .box(3.8, 0.8, 0.2, -1.6, 7.6, -0.35, 0xd8322f)
      .box(3, 0.5, 0.2, -2, 6.6, -0.35, 0x2b62c9),
  // strip
  shopA: () => shop(0xf2a65a, 0xd8322f, 0x2f6fb0, 7),
  shopB: () => shop(0x7fc6c0, 0xf4b52f, 0xd8463c, 6.2),
  shopC: () => shop(0xf0e4cc, 0x3f9a63, 0x3a2f52, 8.4),
  block: () =>
    B()
      .box(13, 11, 11, 0, 0, 0, 0xe2b48c)
      .box(13.6, 0.8, 11.6, 0, 11, 0, 0x8a6a55)
      .windows(12, 11, 1.5, 10.5, 5, 3, LIT, 0.3, 0.4)
      .cyl(1.3, 1.3, 2.4, 3, 11.8, 2, 0x9c6b46, 8)
      .cone(1.6, 1, 3, 14.2, 2, 0x6b4630, 8),
  // downtown
  towerA: () => tower(12, 34, 0x7389b8, 0x4a5b86, 0.5),
  towerB: () => tower(14, 24, 0xd98f6a, 0x8a4f45, 0.4),
  towerC: () =>
    tower(11, 46, 0x5a6f9a, 0x364569, 0.65)
      .box(8, 9, 8, 0, 47, 0, 0x5a6f9a)
      .cyl(0.12, 0.3, 9, 0, 56, 0, 0xe8edf5, 5)
      .ball(0.4, 0, 65, 0, 0xff5a4a, { glow: 1 }),
  // country
  windTurbine: () => {
    const b = B().cyl(0.4, 0.9, 24, 0, 0, 0, 0xf6f8fa, 8).box(1.2, 1.2, 2.4, 0, 23.6, 0, 0xf6f8fa);
    for (let i = 0; i < 3; i++)
      b.add(new THREE.ConeGeometry(0.7, 11, 4).translate(0, 5.5, 0), 0, 24.2, -1.5, 0xffffff, {
        rz: (i / 3) * PI * 2 + 0.4,
        s: [1, 1, 0.25],
      });
    return b;
  },
  pylon: () => {
    const b = B();
    for (const s of [-1, 1]) b.box(0.3, 17, 0.3, 0, 0, s * 1.4, 0x8a93a1, { rx: -s * 0.07 });
    for (const y of [4, 8, 12]) b.box(0.22, 0.22, 3 - y * 0.15, 0, y, 0, 0x8a93a1);
    return b.box(0.3, 0.3, 9, 0, 14, 0, 0x8a93a1).box(0.3, 0.3, 7, 0, 16.4, 0, 0x8a93a1);
  },
  hayRoll: () =>
    B()
      .cyl(1.4, 1.4, 2.2, 0, 0.3, 0, 0xe7bd57, 12, { rx: PI / 2 })
      .cyl(0.9, 0.9, 2.26, 0, 0.27, 0, 0xcf9f3f, 12, { rx: PI / 2 }),
  barn: () =>
    B()
      .box(9, 6, 12, 0, 0, 0, 0xc94436)
      .roof(10.4, 4.4, 12.8, 0, 6, 0, 0x5d5560)
      .box(4, 4.4, 0.3, 0, 0, -6.05, 0xf7efe2)
      .box(3.4, 3.9, 0.34, 0, 0, -6.06, 0xa8332a)
      .box(0.35, 5, 0.36, 0, 0, -6.08, 0xf7efe2, { rz: 0.7 })
      .box(1.6, 1.6, 0.3, 0, 6.6, -6.05, 0xf7efe2),
  silo: () =>
    B()
      .cyl(2, 2, 12, 0, 0, 0, 0xd4dbe2, 12)
      .ball(2.05, 0, 12, 0, 0xb63d31, {}, 12)
      .cyl(2.06, 2.06, 0.4, 0, 4, 0, 0xaab4bf, 12)
      .cyl(2.06, 2.06, 0.4, 0, 8, 0, 0xaab4bf, 12),
  // peaks
  rock: () =>
    B()
      .rock(1.6, 0, 0.7, 0, 0x9fb0c2)
      .rock(1, 1.4, 0.4, 0.5, 0x8c9db1)
      .rock(1.2, 0.1, 1.5, 0, 0xf4fbff, { s: [1, 0.55, 1] }),
  chalet: () =>
    B()
      .box(8, 3, 7, 0, 0, 0, 0xb9ada0)
      .box(8.4, 3, 7.4, 0, 3, 0, 0x9a6238)
      .roof(12, 4, 9.6, 0, 6, 0, 0xf6fbff)
      .box(6, 1.6, 0.2, 0, 3.8, -3.75, LIT, { glow: 0.6 })
      .box(1.4, 2.4, 0.2, 0, 0, -3.55, 0x6d4024)
      .box(1.1, 4, 1.1, 2.6, 6.4, 1, 0x8d8078),
  cypress: () =>
    B()
      .cyl(0.3, 0.4, 1.4, 0, 0, 0, 0x74492d, 6)
      .ball(1.3, 0, 4.6, 0, 0x2f6b45, { s: [1, 2.9, 1], flat: true }, 9)
      .ball(1, 0.2, 5.8, 0, 0x3b7d50, { s: [1, 2.6, 1], flat: true }, 8),
  fountain: () =>
    B()
      .cyl(5, 5.4, 1.2, 0, 0, 0, 0xf3eee2, 18)
      .cyl(4.4, 4.4, 0.1, 0, 1.15, 0, 0x8fdcf0, 18, { glow: 0.3 })
      .cyl(0.6, 0.9, 3, 0, 1, 0, 0xf3eee2, 10)
      .cyl(2.2, 0.6, 0.7, 0, 4, 0, 0xf3eee2, 14)
      .cone(0.9, 3.6, 0, 4.6, 0, 0xd6f6ff, 8, { glow: 0.4 }),
  // desert
  cactusBig: () =>
    B()
      .cyl(0.6, 0.7, 5, 0, 0, 0, 0x4d9a55, 8)
      .ball(0.6, 0, 5, 0, 0x4d9a55, {}, 8)
      .cyl(0.36, 0.36, 1.4, 1, 2, 0, 0x4d9a55, 7, { rz: PI / 2 })
      .cyl(0.36, 0.36, 1.7, 1.6, 2.6, 0, 0x5cab62, 7)
      .ball(0.36, 1.6, 4.3, 0, 0xf078a8, {}, 7)
      .cyl(0.36, 0.36, 1.2, -0.9, 3, 0, 0x4d9a55, 7, { rz: PI / 2 })
      .cyl(0.34, 0.34, 1.2, -1.4, 3.6, 0, 0x5cab62, 7)
      .ball(0.34, -1.4, 4.8, 0, 0x5cab62, {}, 7),
  mesa: () =>
    B()
      .cyl(9, 12, 7, 0, 0, 0, 0xb4552f, 9, { flat: true })
      .cyl(8.6, 9.4, 4, 0, 7, 0, 0xd9743f, 9, { flat: true })
      .cyl(7.6, 8.4, 4, 0, 11, 0, 0xc25e34, 9, { flat: true })
      .cyl(7.4, 7.7, 1.4, 0, 15, 0, 0xf0a060, 9, { flat: true }),
  rockRed: () =>
    B()
      .rock(1.7, 0, 0.8, 0, 0xc9643a)
      .rock(1.1, 1.6, 0.5, 0.4, 0xb4552f)
      .rock(1, -0.4, 2, 0, 0xe08a52),
  bones: () => {
    const b = B().ball(0.9, 2.6, 0.7, 0, 0xf7f0de, { s: [1.3, 0.9, 1] }, 9);
    for (let i = 0; i < 4; i++)
      b.torus(1.2 - i * 0.14, 0.13, 0.8 - i, 0, 0, 0xf7f0de, { ry: PI / 2 }, 10, PI);
    return b.box(5, 0.24, 0.24, -0.5, 0, 0, 0xe8dfc8);
  },
  // ocean
  island: () =>
    PROPS.palm()
      .ball(6, 0.6, -2.9, 0, 0xf2d48a, { s: [1.5, 0.6, 1.2] }, 14)
      .rock(1.2, -4, 0.4, 1.4, 0x8d9288)
      .rock(2.1, 3.4, 0.4, 1, 0x5fae4a, { s: [1, 0.5, 1] }, 1),
  sailboat: () =>
    B()
      .add(new THREE.CylinderGeometry(1.5, 0.8, 6, 5), 0, 0.5, 0, 0xffffff, {
        rz: PI / 2,
        s: [0.7, 1, 1],
      })
      .box(5, 0.3, 1.8, 0, 1, 0, 0xc88a4e)
      .cyl(0.1, 0.12, 8, 0.4, 1, 0, 0x8a5a36, 5)
      .add(new THREE.ConeGeometry(2.4, 7, 3), -1, 5.2, 0, 0xff6a4a, { s: [1, 1, 0.06], flat: true })
      .add(new THREE.ConeGeometry(1.4, 5, 3), 1.7, 4.4, 0, 0xfff4e0, {
        s: [1, 1, 0.06],
        flat: true,
      }),
  reef: () =>
    B()
      .rock(1.7, 0, 0.1, 0, 0x7f8f92)
      .rock(1.2, 1.7, 0, 0.6, 0x94a5a5)
      .rock(1, -1.3, 0.1, -0.5, 0xf07f7a)
      .rock(0.7, 0.4, 1.3, 0.2, 0xffa07a),
  liner: () =>
    B()
      .box(42, 6, 9, 0, 0, 0, 0x22335c)
      .box(43, 1, 9.4, 0, 6, 0, 0xffffff)
      .box(30, 3, 8, -2, 7, 0, 0xffffff)
      .box(24, 3, 7, -3, 10, 0, 0xffffff)
      .windows(28, 8, 7.4, 13, 14, 2, 0x2b62c9, 0.2, 1)
      .cyl(1.4, 1.6, 5, -2, 13, 0, 0xe8452c, 10)
      .cyl(1.4, 1.6, 5, -8, 13, 0, 0xe8452c, 10),
  // future
  neonA: () => neon(13, 42, 0x35f0ff, 0xff4fd0),
  neonB: () => neon(15, 27, 0xffc23d, 0x7d6bff),
  dome: () =>
    B()
      .ball(8, 0, 0, 0, 0x4a62c9, { glow: 0.35 }, 16)
      .torus(8.1, 0.35, 0, 0.4, 0, 0x5af2ff, { rx: PI / 2, glow: 1 }, 24)
      .torus(8.1, 0.2, 0, 0, 0, 0xff4fd0, { glow: 1 }, 20, PI)
      .torus(8.1, 0.2, 0, 0, 0, 0xff4fd0, { glow: 1, ry: PI / 2 }, 20, PI),
  neonLamp: () =>
    B()
      .cyl(0.12, 0.2, 5, 0, 0, 0, 0x4a4f86, 6)
      .torus(0.8, 0.13, 0, 5.4, -0.4, 0x35f0ff, { rx: PI / 2, glow: 1 }, 14),
  hoverSign: () =>
    B()
      .box(7, 3.6, 0.3, 0, 6, 0, 0xff4fd0, { glow: 0.55 })
      .box(6.4, 3, 0.4, 0, 6.3, 0, 0x1a1b45)
      .box(4.6, 0.6, 0.5, -0.4, 8, 0, 0x5af2ff, { glow: 1 })
      .box(3, 0.5, 0.5, -1.2, 7, 0, 0xffe08a, { glow: 1 }),
  // sky
  cloudPuff: () => cloud(0xf2e6f4),
  cloudHill: () =>
    B()
      .ball(6, 0, 0, 0, 0xffffff, { glow: 0.12, s: [1.2, 0.8, 1] }, 12)
      .ball(4.4, 5.6, -0.4, 1, 0xf7e6f0, { glow: 0.12 }, 10)
      .ball(4.6, -5.4, -0.6, -1, 0xf7e6f0, { glow: 0.12 }, 10)
      .ball(3.4, 1.8, 3.6, 0.8, 0xffffff, { glow: 0.12 }, 10),
  skyIsle: () =>
    B()
      .cone(6, 9, 0, 0, 0, 0x9a7b62, 8, { rx: PI })
      .cyl(6.2, 6, 1.4, 0, 8.6, 0, 0x7cc95a, 9, { flat: true })
      .rock(1.8, -2, 12.4, 0, 0x5fb648, {}, 1)
      .cyl(0.3, 0.4, 2, -2, 9.8, 0, 0x8a5a36, 6)
      .box(3, 2.4, 2.6, 2.2, 10, 0, 0xfff0d2)
      .roof(3.6, 1.6, 3.2, 2.2, 12.4, 0, 0xd5553f),
  weatherBalloon: () =>
    B()
      .ball(3, 0, 14, 0, 0xffffff, { s: [1, 1.15, 1], glow: 0.2 }, 14)
      .cyl(0.05, 0.05, 6, 0, 5, 0, 0x5b6474, 4)
      .box(1.4, 1.2, 1.4, 0, 4, 0, 0xf08a3c),
  // space
  asteroidBig: () =>
    B()
      .rock(3, 0, 1, 0, 0x8a7f92, { s: [1.3, 1, 1] }, 1)
      .rock(1.2, 2, 2.6, 1, 0x72687c)
      .rock(1, -2.4, 0.4, -1.4, 0xa598ac),
  asteroidHigh: () =>
    B()
      .rock(2.6, 0, 26, 0, 0x7d7390, { s: [1.2, 1, 1] }, 1)
      .rock(1.3, 7, 34, 4, 0x958aa8, {}, 1)
      .rock(1, -6, 19, -3, 0x6a6080, {}, 1),
  iceShard: () =>
    B()
      .cone(1, 4.4, 0, 0, 0, 0xd4f2ff, 5, { glow: 0.3 })
      .cone(0.7, 3, 1.2, 0, 0.4, 0xa4d8ff, 5, { rz: -0.35, glow: 0.3 })
      .cone(0.6, 2.4, -1, 0, -0.3, 0xecfaff, 5, { rz: 0.4, glow: 0.3 }),
  satBig: () =>
    B()
      .cyl(1.3, 1.3, 4, 0, 11, 0, 0xe4e9f0, 10)
      .box(9, 0.15, 3, 7, 12.8, 0, 0x2b62c9, { glow: 0.2 })
      .box(9, 0.15, 3, -7, 12.8, 0, 0x2b62c9, { glow: 0.2 })
      .cone(1.8, 1.4, 0, 9.6, 0, 0xf2c14a, 12)
      .ball(0.35, 0, 15.4, 0, 0xff5a4a, { glow: 1 }),
  // moon
  crater: () => {
    const b = B().cyl(4.6, 4.6, 0.12, 0, 0, 0, 0x6f6f7a, 14);
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * PI * 2;
      b.rock(1.25, Math.cos(t) * 5, 0.1, Math.sin(t) * 5, i % 3 ? 0xb9b9c2 : 0xcfcfd6, {
        ry: t * 3,
        s: [1.2, 0.8, 1],
      });
    }
    return b;
  },
  moonRock: () => B().rock(1.4, 0, 0.6, 0, 0xb4b4bd).rock(0.8, 1.4, 0.3, 0.3, 0x9a9aa5),
  moonBase: () =>
    B()
      .ball(4.4, 0, 0, 0, 0xf4f6fb, {}, 14)
      .cyl(1.3, 1.3, 7, 5.4, -2.2, 0, 0xdfe4ec, 10, { rz: PI / 2 })
      .ball(3, 9.6, 0, 0, 0xf4f6fb, {}, 12)
      .box(2, 1, 0.4, 0, 1.6, -4.1, LIT, { glow: 0.9 })
      .box(1.4, 0.8, 0.4, 9.6, 1.2, -2.75, LIT, { glow: 0.9 })
      .cyl(0.1, 0.1, 5, -3, 2, 1, 0x8b95a5, 5)
      .box(5, 0.12, 2.4, -7, 2.4, 1, 0x2b4f9c, { rz: 0.4 }),
  flag: () =>
    B()
      .cyl(0.08, 0.08, 5, 0, 0, 0, 0xe8edf5, 5)
      .box(2.6, 1.6, 0.08, 1.35, 3.3, 0, 0xd8322f)
      .ball(0.5, 1.35, 4.1, 0, 0xffffff, { s: [1, 1, 0.2] })
      .box(0.7, 0.2, 0.7, 0, 0, 0, 0x8b95a5),
  // alien
  alienTree: () =>
    B()
      .cyl(0.4, 0.8, 5, 0, 0, 0, 0x7a3f9a, 7)
      .cyl(0.1, 3.2, 1.6, 0, 4.8, 0, 0xff6f9f, 11)
      .ball(3.2, 0, 4.9, 0, 0xffa0c0, { s: [1, 0.25, 1], glow: 0.35 }, 12)
      .ball(0.5, 1.6, 5.9, 0.6, 0xfff2a0, { glow: 0.9 }, 6)
      .ball(0.4, -1.3, 6, -0.7, 0xfff2a0, { glow: 0.9 }, 6),
  bulb: () =>
    B()
      .cyl(0.16, 0.26, 2.2, 0, 0, 0, 0x1f7f7a, 6)
      .ball(0.95, 0, 2.7, 0, 0x7dffc0, { glow: 0.8 }, 10)
      .cyl(0.12, 0.2, 1.4, 1, 0, 0.4, 0x1f7f7a, 6)
      .ball(0.6, 1, 1.8, 0.4, 0xffd86a, { glow: 0.8 }, 8),
  crystalBig: () =>
    B()
      .cone(1.2, 6, 0, 0, 0, 0xc77dff, 6, { glow: 0.4 })
      .cone(0.9, 4.4, 1.4, 0, 0.3, 0x8d6bff, 6, { rz: -0.35, glow: 0.4 })
      .cone(0.8, 3.6, -1.3, 0, -0.2, 0xff9df0, 6, { rz: 0.4, glow: 0.4 }),
  eyeStalk: () =>
    B()
      .cyl(0.25, 0.5, 4, 0, 0, 0, 0x57b85a, 7)
      .ball(1.1, 0, 4.6, 0, 0xffffff, {}, 12)
      .ball(0.6, 0, 4.7, -0.7, 0xf08a1c, {}, 10)
      .ball(0.32, 0, 4.72, -1.14, 0x1b1b2a, {}, 8),
  hive: () =>
    B()
      .ball(4, 0, 2.4, 0, 0xc2558a, { s: [1, 1.2, 1] }, 12)
      .ball(3, 0, 7.6, 0, 0xd96c9c, { s: [1, 1.1, 1] }, 12)
      .ball(2, 0, 11.4, 0, 0xf08fb4, {}, 10)
      .ball(0.9, 0, 3, -3.7, 0xfff2a0, { glow: 1 }, 8)
      .ball(0.7, 1.4, 7.8, -2.5, 0xfff2a0, { glow: 1 }, 8)
      .ball(0.6, -1.2, 6.6, -2.7, 0xfff2a0, { glow: 1 }, 8)
      .cone(0.6, 3, 0, 13, 0, 0x7dffc0, 6, { glow: 0.8 }),
  // interstellar
  starCrystal: () =>
    B()
      .gem(1.6, 0, 2.4, 0, 0x8de8ff, { s: [1, 2, 1], glow: 0.6 })
      .gem(0.9, 1.7, 1.4, 0.4, 0xffa6f2, { s: [1, 1.8, 1], glow: 0.6 })
      .gem(0.8, -1.5, 1.2, -0.3, 0xffe08a, { s: [1, 1.8, 1], glow: 0.6 }),
  shardRing: () => {
    const b = B();
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * PI * 2;
      b.gem(0.8, 0, 9 + Math.sin(t) * 7, Math.cos(t) * 7, i % 2 ? 0xffd36a : 0xc77dff, {
        rx: -t,
        s: [0.5, 1, 2],
        glow: 0.8,
      });
    }
    return b;
  },
  prism: () =>
    B()
      .cyl(0.2, 1.4, 7, 0, 0, 0, 0x6f4be0, 4, { flat: true, glow: 0.3 })
      .cyl(0.22, 1.42, 0.5, 0, 3, 0, 0x7df9ff, 4, { glow: 1, s: [0.62, 1, 0.62] })
      .gem(0.8, 0, 8.4, 0, 0x7df9ff, { glow: 1 }),
};

/** One-off sights, one per environment. Placed beside or over the flight path. */
export const LANDMARKS: Record<string, { make: Make; z: number; every: number }> = {
  ...PLACE_LANDMARKS,
  stadium: {
    z: 62,
    every: 0,
    make: () => {
      const b = B()
        .cyl(34, 30, 13, 0, 0, 0, 0xd86a4a, 24)
        .cyl(31, 34.4, 3, 0, 13, 0, 0xfff0d2, 24)
        .cyl(27, 27, 0.4, 0, 15.9, 0, 0x4c9a44, 24);
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * PI * 2;
        b.cyl(0.6, 0.8, 26, Math.cos(t) * 34, 0, Math.sin(t) * 34, 0x5b6474, 6).box(
          7,
          4,
          0.8,
          Math.cos(t) * 34,
          25,
          Math.sin(t) * 34,
          0xfff6d0,
          { ry: -t + PI / 2, glow: 0.8 },
        );
      }
      for (let i = 0; i < 20; i++)
        b.box(
          3,
          7,
          0.6,
          Math.cos((i / 20) * PI * 2) * 31.6,
          2,
          Math.sin((i / 20) * PI * 2) * 31.6,
          0x7a3428,
          { ry: (-i / 20) * PI * 2 + PI / 2 },
        );
      return b;
    },
  },
  waterTower: {
    z: 34,
    every: 0,
    make: () => {
      const b = B()
        .cyl(6, 6, 7, 0, 18, 0, 0x7fd0e8, 16)
        .cone(6.8, 4, 0, 25, 0, 0xd8463c, 16)
        .ball(6, 0, 18, 0, 0x6cbcd6, { s: [1, 0.4, 1] }, 14)
        .box(9, 2.4, 0.3, 0, 20, -5.95, 0xffffff);
      for (const [x, z] of [
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ])
        b.cyl(0.4, 0.5, 18, x, 0, z, 0x8a93a1, 6);
      return b;
    },
  },
  donut: {
    z: 30,
    every: 0,
    make: () =>
      B()
        .box(16, 7, 12, 0, 0, 0, 0xfff0e0)
        .box(16.6, 1, 12.6, 0, 7, 0, 0xf078a8)
        .box(12, 3.6, 0.3, 0, 0.8, -6.1, 0x9ad4ea, { glow: 0.4 })
        .cyl(0.8, 0.8, 5, 0, 8, 0, 0x5b6474)
        .torus(6.4, 3, 0, 21, 0, 0xd9a05b, {}, 26)
        .torus(6.4, 3, 0, 21, -0.7, 0xff7fb0, { s: [0.98, 0.98, 0.85] }, 26)
        .box(0.4, 1.4, 0.5, 5, 24, -3.4, 0xfff2a0, { rz: 0.7 })
        .box(0.4, 1.4, 0.5, -4, 26, -3.3, 0x7df0ff, { rz: -0.5 })
        .box(0.4, 1.4, 0.5, -6, 19, -3.4, 0xffffff, { rz: 0.3 })
        .box(0.4, 1.4, 0.5, 4.5, 16.5, -3.4, 0x7dffb0, { rz: 1.2 })
        .box(0.4, 1.4, 0.5, 0.4, 14.4, -3.4, 0xfff2a0, { rz: 1.8 }),
  },
  clockTower: {
    z: 34,
    every: 0,
    make: () =>
      B()
        .box(15, 58, 15, 0, 0, 0, 0xe2c49a)
        .box(17, 5, 17, 0, 0, 0, 0xa8845c)
        .box(17, 3, 17, 0, 58, 0, 0xa8845c)
        .windows(12, 15, 6, 42, 4, 8, LIT, 0.6, 0.7)
        .cyl(5.4, 5.4, 0.8, 0, 50, -7.6, 0xfffbe8, 20, { rx: PI / 2, glow: 0.8 })
        .box(0.6, 4, 0.4, 0, 50.4, -8.3, 0x22252e)
        .box(3, 0.6, 0.4, 1.3, 50.1, -8.3, 0x22252e)
        .cone(10.6, 18, 0, 61, 0, 0x3f8a7a, 4, { ry: PI / 4 })
        .ball(1, 0, 79.5, 0, 0xf7c331, { glow: 0.5 }),
  },
  overpass: {
    z: 0,
    every: 0,
    make: () => {
      const b = B()
        .box(11, 1.6, 90, 0, 40, 0, 0xc9c4b8)
        .box(0.5, 1.4, 90, -5.3, 41.6, 0, 0xe8452c)
        .box(0.5, 1.4, 90, 5.3, 41.6, 0, 0xe8452c);
      for (const z of [-34, -15, 15, 34]) b.cyl(1.6, 2, 40, 0, 0, z, 0xb0aa9d, 8);
      return b;
    },
  },
  windmill: {
    z: 30,
    every: 0,
    make: () => {
      const b = B()
        .cyl(4, 6, 16, 0, 0, 0, 0xfff3dc, 10, { flat: true })
        .cone(5, 5, 0, 16, 0, 0xb8452f, 10)
        .box(2, 3.6, 0.6, 0, 0, -5.7, 0x7a4a22);
      for (let i = 0; i < 4; i++)
        b.add(new THREE.BoxGeometry(2.4, 12, 0.3).translate(0, 7, 0), 0, 16, -5.6, 0xf7efe2, {
          rz: (i * PI) / 2 + 0.35,
        }).add(new THREE.BoxGeometry(0.5, 13, 0.5).translate(0, 6.5, 0), 0, 16, -5.6, 0x8a5a36, {
          rz: (i * PI) / 2 + 0.35,
        });
      return b;
    },
  },
  bridge: {
    z: 0,
    every: 0,
    make: () => {
      const b = B();
      for (const z of [-22, 22]) b.box(4, 74, 4, 0, -10, z, 0xe2563c);
      for (const y of [34, 58]) b.box(4.4, 3, 48, 0, y, 0, 0xe2563c);
      for (let i = -9; i <= 9; i++)
        b.box(0.3, 30 - i * i * 0.3, 0.3, 0, 34, i * 9.4 * 0.24 * 1, 0xf6d9d0);
      return b;
    },
  },
  pyramid: {
    z: 74,
    every: 0,
    make: () =>
      B()
        .cone(38, 36, 0, 0, 0, 0xe8b35e, 4, { ry: PI / 4 })
        .cone(9.7, 9.2, 0, 27.2, 0, 0xf7d98a, 4, { ry: PI / 4, glow: 0.25 })
        .cone(17, 16, -40, 0, 14, 0xd99f4e, 4, { ry: PI / 4 })
        .box(6, 7, 4, 0, 0, -26, 0xc98d40),
  },
  volcano: {
    z: 88,
    every: 0,
    make: () =>
      B()
        .cyl(9, 40, 36, 0, -2, 0, 0x5f5a52, 12, { flat: true })
        .cyl(8, 8.4, 1, 0, 33.6, 0, 0xff6a2b, 12, { glow: 1 })
        .cyl(37, 46, 5, 0, -3, 0, 0x57a84a, 12, { flat: true })
        .box(2, 22, 2, -13, 14, -13, 0xff7a2b, { glow: 0.9, rx: 0.55, rz: -0.5 })
        .ball(8, 0, 46, 0, 0x8d8590, {}, 10)
        .ball(10, 5, 57, 3, 0xa79fab, {}, 10),
  },
  elevator: {
    z: 46,
    every: 0,
    make: () => {
      const b = B()
        .cyl(2, 2.6, 260, 0, 0, 0, 0x4a4f96, 8)
        .cyl(14, 18, 10, 0, 0, 0, 0x343872, 10, { flat: true });
      for (let i = 1; i < 13; i++)
        b.torus(
          i % 3 ? 4 : 7,
          0.5,
          0,
          i * 20,
          0,
          i % 2 ? 0x35f0ff : 0xff4fd0,
          { rx: PI / 2, glow: 1 },
          18,
        );
      return b.cyl(4, 4, 7, 0, 64, 0, 0xffc23d, 10, { glow: 0.7 });
    },
  },
  skyArch: {
    z: 0,
    every: 0,
    make: () => {
      const b = B();
      const colors = [0xff6a5a, 0xffb04a, 0xffe66a, 0x7dde7a, 0x5ab8ff, 0xa27dff];
      colors.forEach((c, i) =>
        b.torus(64 - i * 2.6, 1.35, 0, -4, 0, c, { ry: PI / 2, glow: 0.45 }, 40, PI),
      );
      return b;
    },
  },
  station: {
    z: 58,
    every: 0,
    make: () => {
      const b = B()
        .torus(26, 3, 0, 40, 0, 0xe8edf5, { ry: 0.5, rx: 0.3 }, 36)
        .torus(26, 3.15, 0, 40, 0, 0x5ab8ff, { ry: 0.5, rx: 0.3, glow: 0.8, s: [1, 1, 0.2] }, 36)
        .cyl(4, 4, 18, 0, 31, 0, 0xcfd6e0, 12);
      for (let i = 0; i < 4; i++)
        b.add(
          new THREE.CylinderGeometry(0.9, 0.9, 25, 6).translate(0, 12.5, 0),
          0,
          40,
          0,
          0xaab4c4,
          { rz: (i * PI) / 2, ry: 0.5, rx: 0.3 },
        );
      return b;
    },
  },
  lander: {
    z: 24,
    every: 0,
    make: () => {
      const b = B()
        .cyl(3.4, 3.8, 3, 0, 3, 0, 0xf2c14a, 8, { flat: true })
        .cyl(2, 3, 3.4, 0, 6, 0, 0xdfe4ec, 8, { flat: true })
        .box(1.4, 1.2, 0.4, 0, 7, -2.5, 0x2b3a52)
        .cone(1.6, 2, 0, 1.4, 0, 0x5b6474, 10);
      for (let i = 0; i < 4; i++) {
        const t = (i * PI) / 2 + PI / 4;
        b.box(0.3, 5, 0.3, Math.cos(t) * 4.2, 0, Math.sin(t) * 4.2, 0x8b95a5, {
          rz: Math.cos(t) * 0.45,
          rx: -Math.sin(t) * 0.45,
        }).cyl(0.9, 0.9, 0.25, Math.cos(t) * 5.2, 0, Math.sin(t) * 5.2, 0xf2c14a, 8);
      }
      return b
        .cyl(0.05, 0.05, 3, 1, 9.4, 0, 0xffffff, 4)
        .ball(0.8, 1, 12.6, 0, 0xffffff, { s: [1, 0.4, 1] });
    },
  },
  monolith: {
    z: 0,
    every: 0,
    make: () => {
      const b = B();
      for (const z of [-20, 20])
        b.cyl(4, 6, 66, 0, -6, z, 0x54308a, 6, { flat: true })
          .cyl(5.2, 5.2, 1.2, 0, 14, z, 0x7dffc0, 6, { glow: 1 })
          .cyl(4.8, 4.8, 1.2, 0, 34, z, 0x7dffc0, 6, { glow: 1 });
      return b
        .torus(20, 3, 0, 60, 0, 0x6a3fa8, { ry: PI / 2 }, 20, PI)
        .torus(9, 1, 0, 66, 0, 0xffd86a, { ry: PI / 2, glow: 1 }, 24);
    },
  },
  gate: {
    z: 0,
    every: 700,
    make: () => {
      const b = B()
        .torus(48, 3, 0, 40, 0, 0x4a2aa8, { ry: PI / 2 }, 48)
        .torus(44, 0.9, 0, 40, 0, 0x7df9ff, { ry: PI / 2, glow: 1 }, 48)
        .torus(52, 0.9, 0, 40, 0, 0xff8df0, { ry: PI / 2, glow: 1 }, 48);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * PI * 2;
        b.gem(4, 0, 40 + Math.sin(t) * 48, Math.cos(t) * 48, 0xffd36a, { glow: 0.8 });
      }
      return b;
    },
  },
};

/** Interactive objects. Origin is the collider centre, forward is +x. */
export const OBJECT_MODELS: Record<string, Make> = {
  ...PLACE_OBJECTS,
  trampoline: () => {
    const b = B()
      .cyl(3.6, 3.6, 0.3, 0, 0.35, 0, 0x2b62c9, 18)
      .cyl(3, 3, 0.34, 0, 0.36, 0, 0x1d2436, 18)
      .cyl(1, 1, 0.36, 0, 0.37, 0, 0xffd24a, 14, { glow: 0.5 })
      .torus(3.5, 0.32, 0, 0.55, 0, 0xffd24a, { rx: PI / 2, glow: 0.25 }, 20);
    for (let i = 0; i < 6; i++)
      b.cyl(
        0.16,
        0.16,
        1.2,
        Math.cos((i / 6) * PI * 2) * 3.2,
        -0.7,
        Math.sin((i / 6) * PI * 2) * 3.2,
        0xc9d3de,
        5,
      );
    return b;
  },
  boostPad: () => {
    const b = B()
      .box(8, 0.4, 7.6, 0, -0.5, 0, 0x24304f)
      .box(7.6, 0.44, 7.2, 0, -0.48, 0, 0x37e0a0, { glow: 0.45 });
    for (let i = 0; i < 3; i++)
      for (const s of [-1, 1])
        b.box(2.6, 0.2, 0.9, -2.2 + i * 2.2, 0, s * 0.85, 0xffffff, { ry: s * 0.78, glow: 0.9 });
    return b;
  },
  barrel: () => {
    const b = B();
    for (const [x, y, z] of [
      [-0.8, -1.5, -0.9],
      [0.8, -1.5, 0.7],
      [-0.7, -1.5, 1.2],
      [0, 0.5, 0.2],
    ])
      b.cyl(0.85, 0.85, 2, x, y, z, 0xe8452c, 12)
        .cyl(0.9, 0.9, 0.25, x, y + 0.4, z, 0x7a1f14, 12)
        .cyl(0.9, 0.9, 0.25, x, y + 1.35, z, 0x7a1f14, 12)
        .box(0.5, 0.7, 0.3, x - 0.75, y + 0.7, z, 0xffd24a, { glow: 0.6 });
    return b;
  },
  ramp: () =>
    B()
      .add(
        new THREE.CylinderGeometry(0.5774, 0.5774, 1, 3).rotateX(-PI / 2),
        0,
        -0.3,
        0,
        0xf08a3c,
        { s: [8, 2, 7.6], flat: true },
      )
      .box(5, 0.25, 1.2, -1.9, 0, -2, 0xffffff, { rz: 0.42 })
      .box(5, 0.25, 1.2, -1.9, 0, 2, 0xffffff, { rz: 0.42 }),
  platform: () =>
    B()
      .cyl(4.4, 3.6, 0.9, 0, -0.5, 0, 0xffd24a, 18, { s: [1, 1, 1.1] })
      .cyl(3.8, 3.8, 0.3, 0, 0.35, 0, 0xff6a4a, 18, { s: [1, 1, 1.1] })
      .cyl(1.8, 1.8, 0.34, 0, 0.36, 0, 0xffffff, 16, { glow: 0.4 })
      .cyl(0.9, 0.5, 1, -1.6, -1.4, 0, 0x5b6474, 8)
      .cone(0.7, 1.6, -1.6, -3, 0, 0x5ad7ff, 8, { rx: PI, glow: 1 })
      .cyl(0.9, 0.5, 1, 1.6, -1.4, 0, 0x5b6474, 8)
      .cone(0.7, 1.6, 1.6, -3, 0, 0x5ad7ff, 8, { rx: PI, glow: 1 }),
  speedRing: () => {
    const b = B()
      .torus(4.8, 0.55, 0, 0, 0, 0xff5a36, { ry: PI / 2, glow: 0.5 }, 28)
      .torus(4.8, 0.28, 0.5, 0, 0, 0xffffff, { ry: PI / 2, glow: 0.9 }, 28);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * PI * 2;
      b.add(
        new THREE.ConeGeometry(0.5, 1.4, 4),
        0,
        Math.sin(t) * 3.7,
        Math.cos(t) * 3.7,
        0xffd24a,
        { rz: -PI / 2, glow: 0.8 },
      );
    }
    return b;
  },
  balloon: () => {
    const b = B();
    for (let i = 0; i < 10; i++)
      b.add(
        new THREE.SphereGeometry(4.6, 3, 10, (i / 10) * PI * 2, PI / 5),
        0,
        1.4,
        0,
        i % 2 ? 0xfff3d6 : 0xe8452c,
        { s: [1, 1.12, 1] },
      );
    b.cyl(1.4, 0.9, 1.4, 0, -4.5, 0, 0xf4b52f, 10).box(1.7, 1.3, 1.7, 0, -6.8, 0, 0xa8703e);
    for (const [x, z] of [
      [-0.7, -0.7],
      [0.7, -0.7],
      [-0.7, 0.7],
      [0.7, 0.7],
    ])
      b.cyl(0.05, 0.05, 1.6, x, -5.6, z, 0x5b4030, 4);
    return b;
  },
  blimp: () =>
    B()
      .ball(4.2, 0, 0, 0, 0xf4f0e6, { s: [2.4, 1, 1] }, 18)
      .ball(4.24, 0, 0, 0, 0x2b62c9, { s: [2.42, 0.32, 1.01] }, 18)
      .box(5, 1.4, 2, 0, -5.2, 0, 0x5b6474)
      .box(4, 0.7, 2.1, 0, -4.8, 0, LIT, { glow: 0.6 })
      .box(3.4, 3.4, 0.4, -9, 1.6, 0, 0xe8452c)
      .box(3.4, 0.4, 6, -9, 0, 0, 0xe8452c),
  plane: () => {
    const b = B()
      .cyl(1.7, 1.7, 13, 0, -6.5, 0, 0xffffff, 12, { rz: PI / 2 })
      .ball(1.7, 6.5, 0, 0, 0xffffff, {}, 12)
      .add(new THREE.ConeGeometry(1.7, 4, 12), -8.4, 0, 0, 0xffffff, { rz: PI / 2 })
      .box(3.6, 0.35, 19, -0.4, -0.6, 0, 0xc9d3de)
      .box(2.4, 3.6, 0.35, -8.4, 0.8, 0, 0xe8452c)
      .box(1.8, 0.3, 7, -8.6, 0.4, 0, 0xe8452c)
      .box(12, 0.4, 3.46, 0, -0.3, 0, 0x2b62c9);
    for (const z of [-4.5, 4.5]) b.cyl(0.8, 0.7, 2.6, 0.8, -2.8, z, 0x5b6474, 10, { rz: PI / 2 });
    return b.box(0.6, 0.7, 2.6, 6.6, 0.4, 0, 0x2b3a52);
  },
  cloudTramp: () => cloud(0xffd9ea).cyl(3.4, 3.4, 0.4, 0, 3.4, 0, 0x7fd4ff, 16, { glow: 0.5 }),
  satellite: () => PROPS.satBig(),
  ufo: () => {
    const b = B()
      .ball(5, 0, 0, 0, 0xb9c3d6, { s: [1, 0.28, 1] }, 20)
      .ball(2.2, 0, 1, 0, 0x8dffce, { glow: 0.5, s: [1, 0.85, 1] }, 14)
      .torus(4.9, 0.3, 0, 0, 0, 0x5b6474, { rx: PI / 2 }, 22);
    for (let i = 0; i < 8; i++)
      b.ball(
        0.45,
        Math.cos((i / 8) * PI * 2) * 4,
        -0.7,
        Math.sin((i / 8) * PI * 2) * 4,
        i % 2 ? 0xffd24a : 0xff4fd0,
        { glow: 1 },
        7,
      );
    return b.cyl(2, 3.4, 0.4, 0, -1.7, 0, 0x7dffc0, 14, { glow: 0.8 });
  },
  windTunnel: () => {
    const b = B();
    for (const x of [-6, 6]) b.torus(7, 0.5, x, 0, 0, 0xdff6ff, { ry: PI / 2, glow: 0.5 }, 26);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2;
      b.box(12, 0.3, 0.3, 0, Math.sin(t) * 7, Math.cos(t) * 7, 0x8fd8f4, { glow: 0.5 }).add(
        new THREE.ConeGeometry(0.55, 2.2, 5),
        (i % 3) * 3 - 3,
        Math.sin(t + 0.5) * 4,
        Math.cos(t + 0.5) * 4,
        0xffffff,
        { rz: -PI / 2, glow: 0.8 },
      );
    }
    return b;
  },
  portal: () => {
    const b = B()
      .torus(7.6, 0.8, 0, 0, 0, 0xc23fa8, { ry: PI / 2, glow: 0.7 }, 30)
      .torus(6.2, 0.4, 0.3, 0, 0, 0x7df9ff, { ry: PI / 2, glow: 1 }, 30)
      .torus(4.4, 0.3, 0.6, 0, 0, 0xff8df0, { ry: PI / 2, glow: 1 }, 26)
      .torus(2.4, 0.25, 0.9, 0, 0, 0xffffff, { ry: PI / 2, glow: 1 }, 20);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2;
      b.rock(0.8, 0, Math.sin(t) * 9.4, Math.cos(t) * 9.4, 0xffd24a, { glow: 0.7 });
    }
    return b;
  },
  lowGrav: () => {
    const b = B();
    for (let i = 0; i < 3; i++)
      b.torus(
        6.6,
        0.32,
        0,
        0,
        0,
        [0xa27dff, 0x7df9ff, 0xff8df0][i],
        { ry: (i * PI) / 3, rx: i * 0.5, glow: 0.8 },
        30,
      );
    for (let i = 0; i < 7; i++)
      b.ball(
        0.5,
        Math.cos(i * 2.1) * 3.6,
        Math.sin(i * 1.7) * 4,
        Math.sin(i * 2.7) * 3,
        0xe4d6ff,
        { glow: 0.9 },
        7,
      );
    return b;
  },
  coin: () =>
    B()
      .cyl(1.05, 1.05, 0.34, 0, -0.17, 0, 0xf7b52c, 18, { glow: 0.3, rz: 0 })
      .cyl(0.78, 0.78, 0.4, 0, -0.2, 0, 0xffe08a, 16, { glow: 0.45 })
      .box(0.28, 0.44, 0.9, 0, -0.22, 0, 0xf08a1c, { glow: 0.3 }),
  ...Object.fromEntries(
    (
      [
        ["rookie", 0xc9a06a, 0xe8edf4, 0xd8322f],
        ["minor", 0x1f9a4e, 0xb6ffca, 0xffffff],
        ["major", 0x1f58c8, 0xaed4ff, 0xffffff],
        ["allstar", 0x8038d0, 0xf0b8ff, 0xffd24a],
        ["hof", 0x16161c, 0xf2b52a, 0xf2b52a],
        ["cosmic", 0x20105a, 0x7df9ff, 0xff8af0],
      ] as const
    ).map(([id, wrap, trim, mark]) => [
      "pack-" + id,
      () => {
        const b = B()
          .box(2.7, 3.5, 0.5, 0, -1.75, 0, wrap, { glow: 0.25 })
          .box(2.74, 0.7, 0.54, 0, -0.2, 0, trim, { glow: 0.45 })
          .box(2.5, 0.34, 0.16, 0, 1.75, 0, trim, { glow: 0.45 })
          .box(2.5, 0.34, 0.16, 0, -2.09, 0, trim, { glow: 0.45 })
          .torus(2.5, 0.14, 0, 0, 0, trim, { glow: 0.9 }, 26);
        for (const s of [-1, 1])
          b.ball(0.78, 0, 0.15, s * 0.16, 0xfffaf0, { s: [1, 1, 0.4], glow: 0.3 }, 14).torus(
            0.5,
            0.05,
            0,
            0.15,
            s * 0.45,
            mark,
            { glow: 0.5 },
            14,
          );
        return b;
      },
    ]),
  ),
  gem: () =>
    B()
      .gem(1.7, 0, 0, 0, 0x37e0f0, { s: [1, 1.25, 1], glow: 0.5 })
      .gem(1.2, 0, 0, 0, 0xd4fbff, { s: [1, 1.8, 0.6], glow: 0.7 }),
  orb: () =>
    B()
      .ball(1.3, 0, 0, 0, 0xffffff, { glow: 0.9 }, 12)
      .torus(2, 0.22, 0, 0, 0, 0xff5a9a, { glow: 0.9 }, 22)
      .torus(2, 0.22, 0, 0, 0, 0x7a5cff, { ry: PI / 2, glow: 0.9 }, 22),
  crates: () => {
    const b = B();
    for (const [x, y, z] of [
      [-0.9, -1.6, -0.9],
      [0.8, -1.6, -0.8],
      [0, -1.6, 0.95],
      [0, 0, -0.1],
    ])
      b.box(1.6, 1.6, 1.6, x, y, z, 0xd39a58)
        .box(1.68, 0.22, 1.68, x, y + 0.1, z, 0x9a6a38)
        .box(1.68, 0.22, 1.68, x, y + 1.28, z, 0x9a6a38);
    return b;
  },
  car: () => carBody(B(), 0xffffff),
  hydrant: () =>
    B()
      .cyl(0.4, 0.46, 1.1, 0, -0.8, 0, 0xe8322f, 10)
      .ball(0.42, 0, 0.35, 0, 0xe8322f, {}, 10)
      .cyl(0.2, 0.2, 1.3, 0, -0.75, 0, 0xffd24a, 8, { rx: PI / 2 })
      .cyl(0.6, 0.6, 0.16, 0, -0.8, 0, 0xb3261f, 10),
  sign: () =>
    B()
      .cyl(0.22, 0.26, 4, 0, -3.6, -2.4, 0x5b6474, 6)
      .cyl(0.22, 0.26, 4, 0, -3.6, 2.4, 0x5b6474, 6)
      .box(0.5, 4, 8, 0, -0.3, 0, 0x2b62c9)
      .box(0.3, 3.5, 7.5, -0.2, -0.05, 0, 0xfff3d6, { glow: 0.2 })
      .cyl(1.3, 1.3, 0.1, -0.4, 1.6, 2, 0xffffff, 16, { rz: PI / 2 })
      .box(0.2, 0.7, 3.6, -0.4, 2, -1.4, 0xe8452c)
      .box(0.2, 0.5, 2.8, -0.4, 0.9, -1.6, 0x2b62c9),
  cart: () =>
    B()
      .box(3, 1.5, 1.8, 0, -1.2, 0, 0xe8452c)
      .box(3.1, 0.2, 1.9, 0, 0.3, 0, 0xfff3d6)
      .cyl(0.5, 0.5, 0.25, -0.9, -1.4, 1, 0x22252e, 10, { rx: PI / 2 })
      .cyl(0.5, 0.5, 0.25, 0.9, -1.4, 1, 0x22252e, 10, { rx: PI / 2 })
      .cyl(0.07, 0.07, 2.4, 0, 0.4, 0, 0xc9d3de, 5)
      .cone(2.2, 1, 0, 2.6, 0, 0xffd24a, 10)
      .cyl(0.26, 0.26, 1.7, 0.2, 0.2, 0, 0xb5532f, 8, { rz: PI / 2 }),
  hay: () => PROPS.hayRoll(),
  snowman: () =>
    B()
      .ball(1, 0, -0.8, 0, 0xffffff, {}, 12)
      .ball(0.72, 0, 0.5, 0, 0xffffff, {}, 12)
      .ball(0.5, 0, 1.45, 0, 0xffffff, {}, 10)
      .cone(0.12, 0.7, -0.5, 1.1, 0, 0xf08a1c, 6, { rz: PI / 2 })
      .cyl(0.75, 0.75, 0.1, 0, 1.8, 0, 0x22252e, 12)
      .cyl(0.45, 0.45, 0.7, 0, 1.85, 0, 0x22252e, 12)
      .torus(0.55, 0.14, 0, 1, 0, 0xe8322f, { rx: PI / 2 }, 14),
  cactus: () => PROPS.cactusBig(),
  buoy: () =>
    B()
      .cyl(1, 1.2, 1, 0, -1.4, 0, 0xe8322f, 12)
      .cyl(0.35, 0.9, 2, 0, -0.4, 0, 0xffffff, 8)
      .cyl(0.36, 0.6, 0.7, 0, 0.7, 0, 0xe8322f, 8)
      .ball(0.42, 0, 1.8, 0, 0xffe08a, { glow: 1 }, 8),
  drone: () => {
    const b = B()
      .ball(0.8, 0, 0, 0, 0x2c2f63, { s: [1.2, 0.6, 1] }, 10)
      .ball(0.36, -0.8, 0, 0, 0xff4f6a, { glow: 1 }, 8);
    for (const [x, z] of [
      [-1.4, -1.4],
      [1.4, -1.4],
      [-1.4, 1.4],
      [1.4, 1.4],
    ])
      b.torus(0.8, 0.13, x, 0.3, z, 0x5af2ff, { rx: PI / 2, glow: 0.9 }, 12).box(
        1.4,
        0.14,
        0.14,
        x / 2,
        0.1,
        z / 2,
        0x5b6474,
        { ry: -Math.atan2(z, x) },
      );
    return b;
  },
  canister: () =>
    B()
      .cyl(0.8, 0.8, 2, 0, -1.1, 0, 0x7dffce, 12, { glow: 0.7 })
      .cyl(1, 1, 0.5, 0, -1.4, 0, 0x5b6474, 12)
      .cyl(1, 1, 0.5, 0, 0.8, 0, 0x5b6474, 12)
      .torus(0.9, 0.12, 0, 0, 0, 0xffd24a, { rx: PI / 2 }, 14),
  asteroid: () =>
    B()
      .rock(2.6, 0, 0, 0, 0x9a8f9c, {}, 1)
      .rock(1.1, 1.6, 1.4, 0.4, 0x7f7488)
      .ball(0.6, -1.9, 0.9, -1, 0xffa04a, { glow: 0.7 }, 7)
      .ball(0.45, -1.4, -1.2, 1.4, 0xffa04a, { glow: 0.7 }, 7),
  crystal: () => PROPS.crystalBig(),
  tree: () => treeRound(0x5fb648, 0x4a9d3f),
  treeSnow: () => PROPS.pineSnow(),
  boulder: () =>
    B()
      .rock(2, 0, 0, 0, 0xffffff, { s: [1, 0.85, 1] }, 1)
      .rock(1.1, 1.3, -0.7, 1, 0xdedede),
  shed: () =>
    B()
      .box(5, 3.4, 5, 0, -2.4, 0, 0xd9694e)
      .roof(6, 1.9, 5.8, 0, 1, 0, 0x4a5568)
      .box(0.2, 2.4, 1.6, -2.5, -2.4, 0, 0xfff3d6)
      .box(0.2, 1, 1, -2.5, -1, 1.7, GLASS, { glow: 0.2 }),
  mud: () => patch(0x6b4a2e, 0x7d5836),
  sandTrap: () => patch(0xf3dba0, 0xe5c47e),
  puddle: () => patch(0x6cc4e8, 0x9adcf4),
  ice: () => patch(0xc4ecff, 0xeefaff),
};
function patch(a: number, c: number): Builder {
  const b = B().cyl(4.4, 4.7, 0.3, 0, -0.14, 0, a, 16);
  for (let i = 0; i < 7; i++)
    b.cyl(1.6, 1.8, 0.28, Math.cos(i * 0.9) * 3.7, -0.14, Math.sin(i * 0.9) * 3.7, a, 10);
  return b.cyl(1.7, 1.7, 0.1, -1, 0.1, 0.6, c, 12).cyl(0.9, 0.9, 0.1, 1.8, 0.1, -1.4, c, 10);
}
/** The collider centre is not always the model origin. */
export const MODEL_DROP: Record<string, number> = {
  ...PLACE_DROP,
  tree: -3.6,
  boulder: 0,
  car: -0.95,
  hay: -1.4,
  cactus: -2.1,
  crystal: -2.4,
  satellite: -13,
};
