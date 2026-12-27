import * as THREE from "three";
import { Rng } from "../core/rng";
import { Builder } from "./builder";

const PX = 13.6;
const FX0 = -24;
const FX1 = 126;
const FZ = 75;
const PLATE = [-6, 6, 6] as const;
/** Fence radius from home plate. */
export const FENCE = 92;

/** Paints the field. With `close`, only the plate area at much higher resolution. */
function fieldTexture(max: number, close: boolean): THREE.CanvasTexture {
  const w = close ? 1024 : 2048;
  const [X0, X1, Z] = close ? PLATE : [FX0, FX1, FZ];
  const k = w / (Z * 2) / PX;
  const h = Math.round((X1 - X0) * PX * k);
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  const s = PX * k;
  // Canvas right is +z, canvas up is +x.
  g.setTransform(0, -s, s, 0, Z * s, h + X0 * s);
  g.clearRect(FX0, -FZ, FX1 - FX0, FZ * 2);
  const grassA = "#63b84a";
  const grassB = "#74c659";
  const dirt = "#cf9460";
  const pie = (r: number, a = Math.PI / 4) => {
    g.beginPath();
    g.moveTo(-3, 0);
    g.arc(0, 0, r, -a, a);
    g.closePath();
  };
  g.fillStyle = "#6bbf50";
  g.beginPath();
  g.arc(20, 0, 84, 0, Math.PI * 2);
  g.fill();
  pie(FENCE);
  g.fillStyle = dirt;
  g.fill();
  pie(FENCE - 5);
  g.save();
  g.clip();
  for (let i = 0; i < 17; i++) {
    g.fillStyle = i % 2 ? grassA : grassB;
    g.beginPath();
    g.arc(0, 0, FENCE - i * 5, -1, 1);
    g.lineTo(0, 0);
    g.fill();
  }
  g.fillStyle = dirt;
  g.beginPath();
  g.arc(18.4, 0, 29, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // Infield grass, checkered.
  g.save();
  g.translate(19.4, 0);
  g.rotate(Math.PI / 4);
  g.beginPath();
  g.roundRect(-11.6, -11.6, 23.2, 23.2, 1.5);
  g.clip();
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      g.fillStyle = (i + j) % 2 ? grassA : grassB;
      g.fillRect(-12 + i * 4, -12 + j * 4, 4.05, 4.05);
    }
  g.restore();
  g.fillStyle = dirt;
  for (const [x, z, r] of [
    [0, 0, 4.4],
    [18.4, 0, 2.9],
  ]) {
    g.beginPath();
    g.arc(x, z, r, 0, Math.PI * 2);
    g.fill();
  }
  // Footprints and scuffs in the dirt.
  const rng = new Rng(5);
  for (let i = 0; i < 260; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0, 4);
    g.fillStyle = rng.chance(0.5) ? "rgba(160,100,58,.28)" : "rgba(236,190,140,.3)";
    g.beginPath();
    g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 0.16, 0.07, a, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = g.fillStyle = "#fffdf4";
  g.lineWidth = 0.13;
  for (const sg of [-1, 1]) {
    g.beginPath();
    g.moveTo(0.9, sg * 0.9);
    g.lineTo(FENCE * 0.7071, sg * FENCE * 0.7071);
    g.stroke();
    g.strokeRect(-0.95, sg > 0 ? 0.55 : -1.85, 1.9, 1.3);
  }
  g.beginPath();
  g.moveTo(0.24, -0.24);
  g.lineTo(0.24, 0.24);
  g.lineTo(0, 0.24);
  g.lineTo(-0.22, 0);
  g.lineTo(0, -0.24);
  g.fill();
  g.fillRect(18.3, -0.35, 0.18, 0.7);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = max;
  return t;
}

/** The starting ballpark: painted field, stands, fence, scoreboard and fielders. */
export class Stadium {
  readonly group = new THREE.Group();
  private readonly crowd: THREE.Mesh[] = [];
  private readonly gate: THREE.Mesh;
  excitement = 0;

  constructor(material: THREE.Material, anisotropy: number) {
    const g = this.group;
    const lay = (close: boolean, y: number) => {
      const [x0, x1, z] = close ? PLATE : [FX0, FX1, FZ];
      const plane = new THREE.PlaneGeometry(z * 2, x1 - x0, 24, 24);
      plane.rotateX(-Math.PI / 2);
      plane.rotateY(-Math.PI / 2);
      plane.translate((x0 + x1) / 2, y, 0);
      const off = close ? -4 : -2;
      const field = new THREE.Mesh(
        plane,
        new THREE.MeshLambertMaterial({
          map: fieldTexture(anisotropy, close),
          transparent: true,
          alphaTest: 0.5,
          polygonOffset: true,
          polygonOffsetFactor: off,
          polygonOffsetUnits: off,
        }),
      );
      field.receiveShadow = true;
      field.renderOrder = close ? 2 : 1;
      g.add(field);
    };
    lay(false, 0.03);
    lay(true, 0.045);

    const add = (b: Builder) => {
      const m = new THREE.Mesh(b.build(), material);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };

    const s = new Builder();
    // Bases and mound.
    for (const [x, z] of [
      [19.4, 19.4],
      [38.8, 0],
      [19.4, -19.4],
    ])
      s.box(0.9, 0.16, 0.9, x, 0, z, 0xffffff, { ry: Math.PI / 4 });
    s.cyl(1.2, 2.8, 0.24, 18.4, 0, 0, 0xc88c58, 20).box(0.16, 0.06, 0.62, 18.4, 0.24, 0, 0xffffff);
    // Outfield fence. The middle section is separate, so it can be broken.
    const gate = new Builder();
    const panels = 32;
    const ads = [0x2b62c9, 0xe8452c, 0xf4b52f, 0x3a2f52, 0x1f7a6d];
    for (let i = 0; i < panels; i++) {
      const a = (-45 + ((i + 0.5) / panels) * 90) * (Math.PI / 180);
      const w = (FENCE * Math.PI) / 2 / panels + 0.1;
      const x = Math.cos(a) * FENCE;
      const z = Math.sin(a) * FENCE;
      const b = Math.abs(z) < 6 ? gate : s;
      b.box(0.5, 3.2, w, x, 0, z, 0x2f7a4d, { ry: -a }).box(0.7, 0.28, w, x, 3.2, z, 0xf7c331, {
        ry: -a,
      });
      if (i % 3 !== 1)
        b.box(
          0.56,
          1.9,
          w * 0.82,
          x - 0.06 * Math.cos(a),
          0.65,
          z - 0.06 * Math.sin(a),
          ads[i % 5],
          { ry: -a },
        ).box(0.6, 0.42, w * 0.5, x - 0.1 * Math.cos(a), 1.4, z - 0.1 * Math.sin(a), 0xfff7e6, {
          ry: -a,
        });
    }
    for (const sg of [-1, 1]) {
      s.cyl(0.18, 0.18, 15, FENCE * 0.7071, 0, sg * FENCE * 0.7071, 0xf7c331, 8);
      for (let i = 0; i < 9; i++)
        s.box(7.2, 1.2, 0.3, 60 - i * 7.2, 0, sg * (64 - i * 5.4), 0x2f7a4d, { ry: -sg * 0.64 });
    }
    // Scoreboard over left-centre, clear of the flight path.
    s.box(1.6, 9, 20, 99, 5, -27, 0x1f3d33, { ry: 0.26 })
      .box(1.7, 1, 20.8, 99, 14, -27, 0xf7c331, { ry: 0.26 })
      .cyl(0.5, 0.6, 6, 101, 0, -20, 0x5b6474, 8)
      .cyl(0.5, 0.6, 6, 98, 0, -34, 0x5b6474, 8);
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 9; c++)
        s.box(0.3, 1.7, 1.4, 98 - (c - 4) * 0.5, 7 + r * 2.8, -27 + (c - 4) * 1.95, 0x12241e, {
          ry: 0.26,
        }).box(0.34, 1, 0.5, 97.9 - (c - 4) * 0.5, 7.35 + r * 2.8, -27 + (c - 4) * 1.95, 0xffe9a0, {
          ry: 0.26,
          glow: 0.8,
        });
    s.box(0.4, 0.9, 11, 98.1, 12.5, -27, 0xfff7e6, { ry: 0.26, glow: 0.4 });
    // Light towers.
    for (const [x, z] of [
      [70, 74],
      [70, -74],
      [4, 44],
      [4, -44],
    ]) {
      s.cyl(0.4, 0.7, 26, x, 0, z, 0x7b8796, 8).box(1.2, 5, 8, x, 25, z, 0x5b6474, {
        ry: z > 0 ? 0.7 : -0.7,
      });
      for (let i = 0; i < 6; i++)
        s.box(1.5, 1.6, 1.8, x, 25.5 + (i % 2) * 2.2, z + ((i % 3) - 1) * 2.5, 0xfffbe0, {
          ry: z > 0 ? 0.7 : -0.7,
          glow: 0.9,
        });
    }
    // Dugouts, bleachers and the backstop.
    const crowds = [new Builder(), new Builder(), new Builder()];
    const rng = new Rng(11);
    const shirts = [0xe8452c, 0xf4b52f, 0x2f7fd6, 0xffffff, 0x3fae6a, 0xf078a8, 0x7a5cff];
    const skins = [0xf0b58a, 0xc98a5e, 0x8a5a3c, 0xf7cba6];
    const stand = (cx: number, cz: number, ry: number, width: number, rows: number) => {
      const c = Math.cos(ry);
      const n = Math.sin(ry);
      // Local u runs along the stand, v goes up and away from the field.
      const at = (u: number, v: number): [number, number] => [
        cx + u * c + v * n,
        cz - u * n + v * c,
      ];
      for (let r = 0; r < rows; r++) {
        const [x, z] = at(0, r * 1.3);
        s.box(width, 0.6 + r * 0.75, 1.3, x, 0, z, r % 2 ? 0x9fb0c4 : 0xb8c6d6, { ry });
        s.box(width, 0.14, 0.7, x, 0.6 + r * 0.75, z, 0x2b62c9, { ry });
        for (let u = -width / 2 + 0.7; u < width / 2 - 0.4; u += 1.05) {
          if (rng.chance(0.2)) continue;
          const [px, pz] = at(u + rng.range(-0.12, 0.12), r * 1.3);
          const y = 0.7 + r * 0.75;
          const b = rng.pick(crowds);
          b.cyl(0.24, 0.32, 0.75, px, y, pz, rng.pick(shirts), 7).ball(
            0.25,
            px,
            y + 0.98,
            pz,
            rng.pick(skins),
            {},
            8,
          );
          if (rng.chance(0.45)) b.cyl(0.26, 0.27, 0.16, px, y + 1.08, pz, rng.pick(shirts), 8);
        }
      }
      const [bx, bz] = at(0, rows * 1.3);
      s.box(width + 0.6, rows * 0.75 + 1.6, 0.3, bx, 0, bz, 0x2f7a4d, { ry });
    };
    stand(14, 30, 0, 26, 6);
    stand(14, -30, Math.PI, 26, 6);
    stand(-15, 0, -Math.PI / 2, 24, 7);
    stand(-9, 21, -Math.PI / 4, 16, 6);
    stand(-9, -21, (-Math.PI * 3) / 4, 16, 6);
    for (const sg of [-1, 1])
      s.box(13, 2.1, 2.4, 12, 0, sg * 26.4, 0x8a93a1)
        .box(13.8, 0.35, 3.4, 12, 2.1, sg * 26, sg > 0 ? 0xe8452c : 0x2b62c9)
        .box(12, 1.3, 0.3, 12, 0.5, sg * 25.1, 0x22303f);
    // Fielders.
    for (const [x, z, team] of [
      [22, 21, 0],
      [35, 9, 0],
      [34, -11, 0],
      [22, -21, 0],
      [68, 34, 0],
      [76, 9, 0],
      [68, -34, 0],
    ]) {
      const a = Math.atan2(-z, -x);
      const fx = Math.cos(a);
      const fz = Math.sin(a);
      s.cyl(0.13, 0.12, 0.8, x - fz * 0.2, 0, z + fx * 0.2, 0xe4e8ee, 8)
        .cyl(0.13, 0.12, 0.8, x + fz * 0.2, 0, z - fx * 0.2, 0xe4e8ee, 8)
        .cyl(0.3, 0.24, 0.62, x, 0.75, z, team ? 0xffffff : 0x3a6fc4, 12)
        .ball(0.27, x, 1.62, z, rng.pick(skins), {}, 12)
        .add(new THREE.SphereGeometry(0.29, 12, 7, 0, 7, 0, 1.6), x, 1.66, z, 0x22335c)
        .box(0.3, 0.05, 0.4, x + fx * 0.3, 1.68, z + fz * 0.3, 0x22335c, { ry: -a })
        .ball(0.2, x + fx * 0.42 - fz * 0.2, 1.05, z + fz * 0.42 + fx * 0.2, 0x9a5a30, {}, 9)
        .ball(0.1, x + fx * 0.42 + fz * 0.2, 1.05, z + fz * 0.42 - fx * 0.2, 0xf0b58a, {}, 8);
    }
    add(s);
    this.gate = add(gate);
    for (const b of crowds) this.crowd.push(add(b));
  }

  set gateOpen(v: boolean) {
    this.gate.visible = !v;
  }

  update(time: number, dt: number): void {
    this.excitement = Math.max(0, this.excitement - dt * 0.35);
    const e = 0.03 + this.excitement * 0.5;
    this.crowd.forEach(
      (c, i) => (c.position.y = Math.abs(Math.sin(time * (2 + this.excitement * 6) + i * 1.9)) * e),
    );
  }
}
