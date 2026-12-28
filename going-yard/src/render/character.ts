import * as THREE from "three";
import { GEAR } from "../config/cards";
import type { Look, Slot } from "../config/equipment";
import { clamp, lerp } from "../core/math";
import { makeInk, toon } from "./materials";

type V3 = [number, number, number];
/** Yaw 0 faces +x (the pitcher), 90 faces +z (home plate). Degrees, for readability. */
export interface Pose {
  hip: V3;
  hipYaw: number;
  chestYaw: number;
  lean: number;
  headYaw: number;
  headPitch: number;
  /** Hands, measured from the chest as [right, up, forward], so they turn with the body. */
  rh: V3;
  lh: V3;
  /** Feet, in world space. */
  rf: V3;
  lf: V3;
  /** Bat direction: heading and elevation. */
  bat: [number, number];
}
const mixV = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: mixV(a.hip, b.hip, t),
    hipYaw: lerp(a.hipYaw, b.hipYaw, t),
    chestYaw: lerp(a.chestYaw, b.chestYaw, t),
    lean: lerp(a.lean, b.lean, t),
    headYaw: lerp(a.headYaw, b.headYaw, t),
    headPitch: lerp(a.headPitch, b.headPitch, t),
    rh: mixV(a.rh, b.rh, t),
    lh: mixV(a.lh, b.lh, t),
    rf: mixV(a.rf, b.rf, t),
    lf: mixV(a.lf, b.lf, t),
    bat: [lerp(a.bat[0], b.bat[0], t), lerp(a.bat[1], b.bat[1], t)],
  };
}

const rad = Math.PI / 180;
export const INK = makeInk(0.018);
const UP = new THREE.Vector3(0, 1, 0);

/** Body proportions shared by the model, the arm solver and the clearance test. */
export const BODY = {
  chest: 0.235,
  waist: 0.2,
  depth: 0.8,
  shoulder: 0.262,
  shoulderUp: 0.185,
  upperArm: 0.32,
  foreArm: 0.31,
  sleeve: 0.078,
} as const;

const facing = (yaw: number, out = new THREE.Vector3()) =>
  out.set(Math.cos(yaw * rad), 0, Math.sin(yaw * rad));

function inked(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  parent: THREE.Object3D,
  ink = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (ink) m.add(new THREE.Mesh(geo, INK));
  parent.add(m);
  return m;
}

/** A bone drawn as a tapered tube with round ends. */
class Limb {
  readonly mesh: THREE.Mesh;
  private readonly joint: THREE.Mesh;
  constructor(parent: THREE.Object3D, r0: number, r1: number, mat: THREE.Material) {
    this.mesh = inked(new THREE.CylinderGeometry(r1, r0, 1, 18), mat, parent);
    this.joint = inked(new THREE.SphereGeometry(r1, 18, 12), mat, parent);
  }
  set(a: THREE.Vector3, b: THREE.Vector3): void {
    const d = tmp.copy(b).sub(a);
    const len = Math.max(1e-4, d.length());
    this.mesh.position.copy(a).addScaledVector(d, 0.5);
    this.mesh.scale.set(1, len, 1);
    this.mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
    this.joint.position.copy(b);
  }
  set material(m: THREE.Material) {
    this.mesh.material = this.joint.material = m;
  }
}
const tmp = new THREE.Vector3();

/** Two-bone IK: where the elbow or knee goes. Clamps the target when it is out of reach. */
function joint(
  root: THREE.Vector3,
  target: THREE.Vector3,
  l1: number,
  l2: number,
  hint: THREE.Vector3,
): THREE.Vector3 {
  const d = target.clone().sub(root);
  let len = d.length();
  if (len > (l1 + l2) * 0.999) {
    len = (l1 + l2) * 0.999;
    target.copy(root).addScaledVector(d.normalize(), len);
  } else d.normalize();
  const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = hint.clone().addScaledVector(d, -hint.dot(d)).normalize();
  return root.clone().addScaledVector(d, along).addScaledVector(side, out);
}

function jerseyTexture(look: Look, name: string, number: string): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  const css = (n: number) => "#" + n.toString(16).padStart(6, "0");
  g.fillStyle = css(look.main);
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = css(look.accent);
  if (look.kind === "stripes") for (let x = 6; x < 512; x += 24) g.fillRect(x, 0, 4, 256);
  if (look.kind === "sash") {
    g.save();
    g.transform(1, 0.5, 0, 1, 0, 0);
    g.fillRect(0, 20, 256, 34);
    g.restore();
    g.fillRect(0, 214, 512, 14);
  }
  if (look.kind === "chevrons") {
    g.lineWidth = 16;
    g.strokeStyle = css(look.accent);
    for (const y of [112, 146])
      for (const x of [0, 128, 256, 384]) {
        g.beginPath();
        g.moveTo(x, y - 34);
        g.lineTo(x + 64, y);
        g.lineTo(x + 128, y - 34);
        g.stroke();
      }
  }
  if (look.kind === "stars")
    for (let i = 0; i < 70; i++) {
      const r = i % 6 ? 1.6 : 4;
      g.fillStyle = i % 4 ? "#ffffff" : css(look.accent);
      g.beginPath();
      g.arc((i * 197) % 512, (i * 83) % 256, r, 0, 7);
      g.fill();
      g.fillStyle = css(look.accent);
    }
  g.fillRect(0, 0, 512, 12);
  // Buttons and piping down the front seam (u = 0 and u = 1).
  g.fillRect(0, 0, 5, 256);
  g.fillRect(507, 0, 5, 256);
  g.textAlign = "center";
  g.lineJoin = "round";
  const word = (t: string, x: number, y: number, size: number) => {
    g.font = `${size}px "Lilita One", Impact, sans-serif`;
    g.lineWidth = size * 0.2;
    g.strokeStyle = css(look.main);
    g.strokeText(t, x, y);
    g.fillText(t, x, y);
  };
  word(name, 256, 62, 34);
  word(number, 256, 178, 118);
  word("GO", 474, 112, 38);
  word("YD", 40, 112, 38);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Bat model, built along +y from the knob. Also used for the shop thumbnails. */
export function makeBat(look: Look): THREE.Group {
  const g = new THREE.Group();
  const metal = look.kind !== "wood";
  const rough = look.kind === "meteor" || look.kind === "galaxy";
  const body =
    metal && !rough
      ? new THREE.MeshPhongMaterial({
          color: look.main,
          specular: 0xffffff,
          shininess: 70,
          emissive: look.glow ?? 0,
          emissiveIntensity: look.glow ? 0.25 : 0,
        })
      : toon(look.main, look.glow ?? 0);
  const accent = toon(look.accent, look.glow ? look.accent : 0);
  const prof = [
    [0, 0],
    [0.034, 0.002],
    [0.036, 0.02],
    [0.02, 0.036],
    [0.018, 0.3],
    [0.024, 0.42],
    [0.043, 0.6],
    [0.05, 0.74],
    [0.05, 0.9],
    [0.04, 0.945],
    [0, 0.955],
  ];
  inked(
    new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      16,
    ),
    body,
    g,
  );
  const band = (y: number, h: number, r: number, m = accent) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), m);
    b.position.y = y;
    g.add(b);
  };
  band(0.17, 0.24, 0.0215);
  if (look.kind === "wood") band(0.62, 0.012, 0.047);
  else {
    band(0.66, 0.03, 0.0485);
    band(0.72, 0.012, 0.051);
  }
  const stud = (geo: THREE.BufferGeometry, y: number, turn: number, r = 0.052, mat = accent) => {
    const s = new THREE.Mesh(geo, mat);
    s.position.set(Math.cos(turn) * r, y, Math.sin(turn) * r);
    s.rotation.y = -turn;
    g.add(s);
    return s;
  };
  if (look.kind === "bolt")
    // A zigzag of lightning down each side of the barrel.
    for (const side of [0, 1.57, 3.14, 4.71])
      for (let i = 0; i < 5; i++) {
        const b = stud(
          new THREE.BoxGeometry(0.014, 0.085, 0.022),
          0.58 + i * 0.066,
          side + (i % 2 ? 0.2 : -0.2),
          0.05,
        );
        b.rotation.set(i % 2 ? 0.75 : -0.75, -side, 0, "YXZ");
      }
  if (look.kind === "gold") {
    for (let i = 0; i < 3; i++) band(0.56 + i * 0.03, 0.012, 0.047);
    for (let i = 0; i < 6; i++)
      stud(
        new THREE.OctahedronGeometry(0.019),
        0.8,
        (i / 6) * Math.PI * 2,
        0.05,
        toon(0xffffff, 0x554400),
      );
    band(0.93, 0.016, 0.047);
  }
  if (look.kind === "meteor") {
    const rock = toon(0x4a2a22);
    for (let i = 0; i < 16; i++) {
      const hot = i % 3 === 0;
      const s = stud(
        new THREE.IcosahedronGeometry(hot ? 0.02 : 0.03),
        0.6 + i * 0.021,
        i * 2.4,
        0.045,
        hot ? accent : rock,
      );
      s.rotation.set(i, i * 2, 0);
    }
  }
  if (look.kind === "galaxy") {
    for (let i = 0; i < 26; i++)
      stud(
        new THREE.OctahedronGeometry(i % 5 ? 0.0085 : 0.016),
        0.45 + ((i * 0.137) % 0.47),
        i * 2.4,
        0.05,
        i % 2 ? accent : toon(0xffffff, 0xffffff),
      );
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 6, 26), accent);
    r.position.y = 0.74;
    r.rotation.set(Math.PI / 2 + 0.5, 0.2, 0);
    g.add(r);
  }
  // Evolved bats carry their own small orbit.
  for (let i = 0; i < (look.tier ?? 0); i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.1 + i * 0.03, 0.009, 6, 26), accent);
    r.position.y = 0.86 - i * 0.24;
    r.rotation.set(Math.PI / 2 + (i ? -0.4 : 0.4), 0.2, 0);
    g.add(r);
    for (let k = 0; k < 3 + i; k++)
      stud(
        new THREE.OctahedronGeometry(0.02),
        r.position.y + Math.sin((k / (3 + i)) * Math.PI * 2) * 0.05,
        (k / (3 + i)) * Math.PI * 2,
        0.1 + i * 0.03,
        k % 2 ? accent : toon(0xffffff, look.accent),
      );
  }
  if (look.kind === "plasma") for (let i = 0; i < 4; i++) band(0.58 + i * 0.09, 0.022, 0.054);
  if (look.kind === "rings")
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 6, 22), accent);
      r.position.y = 0.6 + i * 0.13;
      r.rotation.set(Math.PI / 2 + 0.3, 0.2 * i, 0);
      g.add(r);
    }
  return g;
}

/** What marks worn gear as evolved: a ring of light, with stones on it in the last form. */
function gemRing(l: Look, r: number, y: number): THREE.Group {
  const g = new THREE.Group();
  const light = toon(l.accent, l.accent);
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 6, 28), light);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  if (l.tier === 2)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.17), light);
      gem.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      g.add(gem);
    }
  g.position.y = y;
  g.rotation.x = 0.12;
  return g;
}

/** A wide grin wrapped onto the front of the head, built from strips that follow its curve. */
function bareTeeth(to: THREE.Group): void {
  const w = 0.168;
  const top = (t: number) => -0.058 - 0.13 * t * (1 - t);
  const bot = (t: number) => -0.066 - 0.56 * t * (1 - t);
  const strip = (
    name: string,
    mat: THREE.Material,
    r: number,
    point: (u: number, v: number) => [number, number],
    nx: number,
    ny: number,
  ) => {
    const g = new THREE.PlaneGeometry(1, 1, nx, ny);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = point(p.getX(i) + 0.5, p.getY(i) + 0.5);
      p.setXYZ(i, x, y, Math.sqrt(Math.max(0, r * r - x * x - y * y)));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    to.add(m);
  };
  const enamel = toon(0xffffff);
  const gap = toon(0x14121c);
  const at = (t: number, v: number): [number, number] => [
    (t - 0.5) * 2 * w,
    bot(t) + (top(t) - bot(t)) * v,
  ];
  strip(
    "gum",
    gap,
    0.27,
    (u, v) => {
      const [x, y] = at(u, v);
      return [x * 1.07, y + (v - 0.5) * 0.026];
    },
    24,
    4,
  );
  strip("tooth", enamel, 0.2735, at, 24, 4);
  for (let i = 1; i < 8; i++)
    strip(
      "gum",
      gap,
      0.277,
      (u, v) => {
        const [x, y] = at(i / 8, v);
        return [x + (u - 0.5) * 0.007, y];
      },
      1,
      4,
    );
  strip(
    "gum",
    gap,
    0.277,
    (u, v) => {
      const [x, y] = at(u, 0.5);
      return [x, y + (v - 0.5) * 0.007];
    },
    24,
    1,
  );
}

export type Outfit = Record<Slot, string>;

/**
 * Cartoon ballplayer. Animation only decides where the hips, hands and feet are.
 * Knees, elbows, shoulders and the bat follow from that.
 */
export class Character {
  readonly group = new THREE.Group();
  private readonly skin: THREE.Material;
  readonly torso: THREE.Mesh;
  private readonly pelvis: THREE.Mesh;
  readonly head = new THREE.Group();
  /** Bared teeth, shown only in the critical-hit shots. */
  private readonly teeth = new THREE.Group();
  private readonly calmFace: THREE.Object3D[] = [];
  private readonly brows: THREE.Mesh[] = [];
  private readonly eyes: THREE.Mesh[] = [];
  private readonly helmet: THREE.MeshToonMaterial;
  private readonly extra = new THREE.Group();
  private readonly lid = new THREE.Group();
  private readonly back = new THREE.Group();
  private readonly arms: Record<
    "r" | "l",
    { cap: THREE.Mesh; up: Limb; cuff: THREE.Mesh; fore: Limb; hand: THREE.Mesh }
  >;
  /** Solved arm joints of the latest pose, for the clearance test. */
  readonly solved = {
    r: { shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), hand: new THREE.Vector3() },
    l: { shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), hand: new THREE.Vector3() },
  };
  private readonly legs: Record<"r" | "l", { up: Limb; shin: Limb; shoe: THREE.Group }>;
  private readonly batPivot = new THREE.Group();
  private cape: THREE.Mesh | null = null;
  private outfit = "";

  constructor(
    private readonly name: string,
    private readonly number: string,
    skin = 0xf0b58a,
    hair = 0x4a2d1c,
    private readonly withBat = true,
  ) {
    const g = this.group;
    this.skin = toon(skin);
    const white = toon(0xffffff);
    this.torso = inked(new THREE.CylinderGeometry(BODY.chest, BODY.waist, 0.56, 28, 1), white, g);
    this.torso.scale.z = BODY.depth;
    const shoulders = inked(new THREE.SphereGeometry(BODY.chest, 28, 14), white, this.torso);
    shoulders.position.y = 0.27;
    shoulders.scale.y = 0.42;
    this.pelvis = inked(new THREE.SphereGeometry(0.212, 24, 16), white, g);
    this.pelvis.scale.set(1, 0.72, 0.84);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.07, 28), toon(0x22252e));
    belt.position.y = -0.27;
    this.torso.add(belt);

    this.helmet = toon(0xd8322f);
    const h = this.head;
    g.add(h);
    inked(new THREE.SphereGeometry(0.265, 36, 26), this.skin, h);
    const shell = inked(
      new THREE.SphereGeometry(0.295, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
      this.helmet,
      h,
    );
    shell.position.y = 0.035;
    shell.rotation.x = -0.1;
    const brim = inked(
      new THREE.CylinderGeometry(0.2, 0.2, 0.028, 20, 1, false, -Math.PI / 2, Math.PI),
      this.helmet,
      h,
    );
    brim.position.set(0, 0.075, 0.235);
    brim.scale.z = 0.95;
    brim.rotation.x = 0.14;
    if (withBat) {
      const flap = inked(new THREE.SphereGeometry(0.12, 14, 10), this.helmet, h);
      flap.position.set(0.235, -0.04, 0);
      flap.scale.set(0.45, 1, 0.9);
    }
    const hairM = toon(hair);
    // A cap of hair round the back of the head, just proud of the skin and inside the helmet.
    const nape = new THREE.Mesh(
      new THREE.SphereGeometry(0.277, 28, 12, Math.PI * 1.02, Math.PI * 0.96, 1.2, 1.15),
      hairM,
    );
    h.add(nape);
    const eyeM = toon(0x1b2036);
    for (const s of [-1, 1]) {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), toon(0xffffff));
      sclera.position.set(s * 0.09, 0.012, 0.222);
      sclera.scale.set(0.85, 1.1, 0.5);
      sclera.name = "eye";
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeM);
      pupil.position.set(s * 0.084, 0.012, 0.25);
      pupil.scale.set(0.9, 1.25, 0.5);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), hairM);
      brow.position.set(s * 0.092, 0.088, 0.243);
      brow.rotation.z = -s * 0.16;
      this.brows.push(brow);
      this.eyes.push(sclera);
      this.calmFace.push(pupil);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.skin);
      ear.position.set(s * 0.26, -0.02, 0);
      h.add(sclera, pupil, brow, ear);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), this.skin);
    nose.position.set(0, -0.045, 0.268);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 12, Math.PI), eyeM);
    mouth.position.set(0.012, -0.095, 0.238);
    mouth.rotation.z = Math.PI + 0.12;
    this.calmFace.push(mouth);
    this.teeth.visible = false;
    bareTeeth(this.teeth);
    h.add(nose, mouth, this.teeth, this.extra, this.lid);
    this.torso.add(this.back);

    const arm = () => ({
      cap: inked(new THREE.SphereGeometry(0.1, 20, 14), white, g),
      up: new Limb(g, 0.092, BODY.sleeve, white),
      cuff: new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.088, 0.034, 20), white),
      fore: new Limb(g, 0.064, 0.056, this.skin),
      hand: inked(new THREE.SphereGeometry(0.088, 14, 10), white, g),
    });
    this.arms = { r: arm(), l: arm() };
    g.add(this.arms.r.cuff, this.arms.l.cuff);
    const leg = () => {
      const shoe = new THREE.Group();
      g.add(shoe);
      const upper = inked(new THREE.SphereGeometry(0.1, 14, 10), white, shoe);
      upper.scale.set(1, 0.8, 1.75);
      upper.position.set(0, 0.075, 0.055);
      const sole = inked(new THREE.BoxGeometry(0.19, 0.045, 0.36), white, shoe);
      sole.position.set(0, 0.0225, 0.055);
      return { up: new Limb(g, 0.128, 0.112, white), shin: new Limb(g, 0.082, 0.064, white), shoe };
    };
    this.legs = { r: leg(), l: leg() };
    g.add(this.batPivot);
  }

  /** Swaps the friendly face for a snarl: teeth out, brows down, eyes narrowed. */
  setFury(on: boolean): void {
    this.teeth.visible = on;
    for (const o of this.calmFace) o.visible = !on;
    this.brows.forEach((b, i) => {
      const s = i ? 1 : -1;
      b.rotation.z = s * (on ? 0.5 : -0.16);
      b.position.y = on ? 0.066 : 0.088;
      b.scale.set(on ? 1.5 : 1, on ? 1.7 : 1, 1);
    });
    this.eyes.forEach((e, i) => {
      e.scale.set(on ? 0.95 : 0.85, on ? 0.3 : 1.1, 0.5);
      e.rotation.z = on ? (i ? 0.42 : -0.42) : 0;
    });
  }

  dress(o: Outfit): void {
    const key = Object.values(o).join();
    if (key === this.outfit) return;
    this.outfit = key;
    const look = (s: Slot) => GEAR[o[s]].look;
    const uni = look("uniform");
    const tex = jerseyTexture(uni, this.name, this.number);
    const shirt = toon(0xffffff, uni.glow ?? 0);
    shirt.map = tex;
    this.torso.material = shirt;
    const plain = toon(uni.main, uni.glow ?? 0);
    (this.torso.children[1] as THREE.Mesh).material = plain;
    this.pelvis.material = plain;
    const helm = look("helmet");
    this.helmet.color.set(helm.kind === "team" ? uni.accent : helm.main);
    this.helmet.emissive.set(helm.glow ?? 0);
    const sock = toon(uni.accent);
    const glove = toon(look("gloves").main, look("gloves").glow ?? 0);
    const shoe = toon(look("cleats").main, look("cleats").glow ?? 0);
    const sole = toon(look("cleats").accent);
    for (const s of ["r", "l"] as const) {
      this.arms[s].cap.material = plain;
      this.arms[s].up.material = plain;
      this.arms[s].cuff.material = sock;
      this.arms[s].hand.material = glove;
      this.legs[s].up.material = plain;
      this.legs[s].shin.material = sock;
      (this.legs[s].shoe.children[0] as THREE.Mesh).material = shoe;
      (this.legs[s].shoe.children[1] as THREE.Mesh).material = sole;
    }
    this.batPivot.clear();
    if (this.withBat) {
      const bat = makeBat(look("bat"));
      bat.scale.setScalar(1.18);
      bat.position.y = -0.1;
      this.batPivot.add(bat);
    }
    for (const part of this.gems) part.removeFromParent();
    this.gems.length = 0;
    this.gemsOn(this.arms.r.hand, look("gloves"), 0.105);
    this.gemsOn(this.arms.l.hand, look("gloves"), 0.105);
    this.gemsOn(this.legs.r.shoe, look("cleats"), 0.135, 0.09);
    this.gemsOn(this.legs.l.shoe, look("cleats"), 0.135, 0.09);
    this.gemsOn(this.torso, uni, 0.3, 0.16);
    this.extra.clear();
    if (this.cape) this.group.remove(this.cape);
    this.cape = null;
    this.lid.clear();
    this.back.clear();
    if (this.withBat) {
      this.accessorize(look("accessory"));
      this.headgear(helm);
      if (helm.tier) this.lid.add(gemRing(helm, 0.2, 0.44));
      this.flair(look("flair"));
    }
  }

  private readonly gems: THREE.Object3D[] = [];
  private gemsOn(part: THREE.Object3D, l: Look, r: number, y = 0): void {
    if (!l.tier) return;
    const ring = gemRing(l, r, y);
    part.add(ring);
    this.gems.push(ring);
  }

  /** What sets each helmet apart, built on the shared shell. */
  private headgear(l: Look): void {
    const a = toon(l.accent, l.glow ? l.accent : 0);
    const m = toon(l.main, l.glow ?? 0);
    const glass = (color: number, opacity: number) =>
      new THREE.MeshPhongMaterial({
        color,
        transparent: true,
        opacity,
        shininess: 120,
        depthWrite: false,
      });
    const crest = (from: number, to: number, r: number, mat: THREE.Material) => {
      for (let i = 0; i < 5; i++) {
        const t = lerp(from, to, i / 4);
        const p = inked(new THREE.SphereGeometry(r, 10, 8), mat, this.lid, false);
        p.position.set(0, 0.035 + Math.cos(t) * 0.3, Math.sin(t) * 0.3);
        p.scale.set(0.8, 0.6, 1.6);
        p.rotation.x = t;
      }
    };
    switch (l.kind) {
      case "ridge":
        crest(-1, 0.75, 0.052, a);
        break;
      case "goggles":
        for (const s of [-1, 1]) {
          const rim = inked(new THREE.TorusGeometry(0.07, 0.02, 8, 18), a, this.lid);
          rim.position.set(s * 0.085, 0.2, 0.235);
          rim.rotation.x = -0.6;
          const lens = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), toon(0x9fe6ff));
          lens.position.copy(rim.position);
          lens.rotation.x = -0.6;
          this.lid.add(lens);
        }
        break;
      case "dome": {
        const g = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20), glass(0xbfeaff, 0.28));
        g.position.y = 0.01;
        const collar = inked(new THREE.TorusGeometry(0.27, 0.035, 8, 26), a, this.lid);
        collar.position.y = -0.28;
        collar.rotation.x = Math.PI / 2;
        this.lid.add(g);
        break;
      }
      case "horns":
        for (const s of [-1, 1]) {
          const base = inked(new THREE.CylinderGeometry(0.04, 0.058, 0.13, 10), a, this.lid);
          base.position.set(s * 0.31, 0.14, 0.02);
          base.rotation.z = -s * 1.15;
          const tip = inked(new THREE.ConeGeometry(0.042, 0.19, 10), a, this.lid);
          tip.position.set(s * 0.385, 0.25, 0.03);
          tip.rotation.z = -s * 0.12;
        }
        break;
      case "visor": {
        const v = inked(
          new THREE.CylinderGeometry(0.285, 0.275, 0.1, 26, 1, true, -1.15, 2.3),
          toon(l.accent, 0x5a2400, THREE.DoubleSide),
          this.lid,
          false,
        );
        v.position.y = 0.02;
        crest(-0.9, 0.5, 0.03, a);
        break;
      }
      case "fin": {
        const tail = inked(new THREE.ConeGeometry(0.2, 0.42, 18), m, this.lid);
        tail.position.set(0, 0.15, -0.28);
        tail.rotation.x = -Math.PI / 2 - 0.32;
        crest(-0.9, 0.7, 0.034, a);
        break;
      }
      case "ring": {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 4, 40), a);
        r.scale.z = 0.5;
        r.position.y = 0.17;
        r.rotation.set(Math.PI / 2 - 0.22, 0.2, 0);
        this.lid.add(r);
      }
    }
  }

  private flair(l: Look): void {
    const m = toon(l.main, l.glow ?? 0);
    const on = (geo: THREE.BufferGeometry, x: number, y: number, z: number, ink = true) => {
      const p = inked(geo, m, this.lid, ink);
      p.position.set(x, y, z);
      return p;
    };
    switch (l.kind) {
      case "eyeblack":
        for (const s of [-1, 1]) {
          const p = on(new THREE.BoxGeometry(0.085, 0.026, 0.02), s * 0.1, -0.062, 0.236, false);
          p.rotation.set(0.25, s * 0.42, 0);
        }
        break;
      case "stache":
        for (const s of [-1, 1]) {
          const p = on(new THREE.SphereGeometry(0.045, 12, 8), s * 0.048, -0.088, 0.256);
          p.scale.set(1.5, 0.6, 0.6);
          p.rotation.z = -s * 0.32;
        }
        break;
      case "gum": {
        const p = on(new THREE.SphereGeometry(0.105, 18, 14), 0.01, -0.105, 0.34);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), toon(0xffffff));
        shine.position.set(-0.04, 0.045, 0.08);
        p.add(shine);
        break;
      }
      case "beard":
        for (let i = 0; i < 9; i++) {
          const t = -1.25 + (i / 8) * 2.5;
          const drop = 0.05 + Math.cos(t) * 0.05;
          const p = on(
            new THREE.SphereGeometry(0.075, 10, 8),
            Math.sin(t) * 0.225,
            -0.13 - drop,
            Math.cos(t) * 0.2,
          );
          p.scale.y = 1.35;
        }
        break;
      case "wings":
        for (const s of [-1, 1])
          for (let i = 0; i < 4; i++) {
            const p = inked(
              new THREE.SphereGeometry(0.1, 12, 8),
              i ? m : toon(l.accent),
              this.back,
            );
            const len = 2.3 + i * 0.75;
            p.scale.set(0.42, len, 0.22);
            const t = 0.5 + i * 0.3;
            p.position.set(
              s * (0.1 + Math.sin(t) * len * 0.09),
              0.12 + Math.cos(t) * len * 0.07,
              -0.29,
            );
            p.rotation.z = -s * t;
          }
    }
  }

  private accessorize(l: Look): void {
    const m = toon(l.main, l.glow ?? 0);
    const a = toon(l.accent, l.glow ?? 0);
    switch (l.kind) {
      case "shades":
        for (const s of [-1, 1]) {
          const lens = inked(new THREE.SphereGeometry(0.075, 12, 8), m, this.extra);
          lens.position.set(s * 0.09, 0.015, 0.238);
          lens.scale.set(1, 0.72, 0.4);
        }
        inked(new THREE.BoxGeometry(0.5, 0.022, 0.03), a, this.extra, false).position.set(
          0,
          0.045,
          0.2,
        );
        break;
      case "chain": {
        const c = inked(new THREE.TorusGeometry(0.17, 0.024, 8, 22), m, this.extra);
        c.position.set(0, -0.27, 0.03);
        c.rotation.x = Math.PI / 2 - 0.45;
        break;
      }
      case "cape": {
        const geo = new THREE.PlaneGeometry(0.62, 0.95, 6, 8);
        geo.translate(0, -0.475, 0);
        this.cape = new THREE.Mesh(geo, toon(l.main, 0, THREE.DoubleSide));
        this.cape.castShadow = true;
        this.group.add(this.cape);
        break;
      }
      case "halo": {
        const h = new THREE.Mesh(
          new THREE.TorusGeometry(0.21, 0.026, 8, 26),
          new THREE.MeshBasicMaterial({ color: 0xffe59a }),
        );
        h.position.y = 0.46;
        h.rotation.x = Math.PI / 2 - 0.2;
        this.extra.add(h);
        break;
      }
      case "crown": {
        const band = inked(new THREE.CylinderGeometry(0.2, 0.185, 0.11, 18), m, this.extra);
        band.position.y = 0.36;
        for (let i = 0; i < 6; i++) {
          const t = (i / 6) * Math.PI * 2;
          const p = inked(new THREE.ConeGeometry(0.055, 0.14, 6), m, this.extra);
          p.position.set(Math.sin(t) * 0.17, 0.47, Math.cos(t) * 0.17);
          const j = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), a);
          j.position.set(Math.sin(t) * 0.17, 0.555, Math.cos(t) * 0.17);
          this.extra.add(j);
        }
      }
    }
  }

  pose(p: Pose, time: number): void {
    const hip = new THREE.Vector3(...p.hip);
    const f = facing(p.chestYaw);
    const chest = hip
      .clone()
      .add(
        new THREE.Vector3(
          f.x * Math.sin(p.lean * rad),
          Math.cos(p.lean * rad),
          f.z * Math.sin(p.lean * rad),
        ).multiplyScalar(0.36),
      );
    this.torso.position.copy(chest);
    this.torso.rotation.set(p.lean * rad, Math.atan2(f.x, f.z), 0, "YXZ");
    this.pelvis.position.copy(hip);
    const hf = facing(p.hipYaw);
    this.pelvis.rotation.y = Math.atan2(hf.x, hf.z);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.torso.quaternion);
    this.head.position.copy(chest).addScaledVector(up, 0.57);
    const look = facing(p.headYaw);
    this.head.rotation.set(p.headPitch * rad, Math.atan2(look.x, look.z), 0, "YXZ");

    for (const s of ["r", "l"] as const) {
      const sign = s === "r" ? 1 : -1;
      const at = s === "r" ? p.rh : p.lh;
      const arm = this.arms[s];
      const { shoulder, elbow, hand } = this.solved[s];
      // The torso's own axes are [left, up, forward].
      const local = (x: number, y: number, z: number, out: THREE.Vector3) =>
        out.set(-x, y, z).applyQuaternion(this.torso.quaternion);
      // 0 when the hand is on its own side, 1 when the arm reaches across the chest.
      const across = clamp((0.25 - at[0] * sign) / 0.45, 0, 1);
      // A reaching shoulder rolls forward, and its elbow lifts away from the ribs.
      local(sign * (BODY.shoulder - 0.012 * across), BODY.shoulderUp, 0.055 * across, shoulder);
      shoulder.add(chest);
      local(at[0], at[1], at[2], hand).add(chest);
      const hint = local(sign * lerp(0.75, 0.3, across), -1, 0.95 * across, new THREE.Vector3());
      elbow.copy(joint(shoulder, hand, BODY.upperArm, BODY.foreArm, hint));
      arm.cap.position.copy(shoulder);
      arm.up.set(shoulder, elbow);
      arm.cuff.position.copy(elbow).lerp(shoulder, 0.1);
      arm.cuff.quaternion.copy(arm.up.mesh.quaternion);
      arm.fore.set(elbow, hand);
      arm.hand.position.copy(hand);

      const hr = new THREE.Vector3(-hf.z, 0, hf.x);
      const root = hip
        .clone()
        .addScaledVector(hr, sign * 0.115)
        .add(new THREE.Vector3(0, -0.05, 0));
      const foot = new THREE.Vector3(...(s === "r" ? p.rf : p.lf));
      const ankle = foot.clone().add(new THREE.Vector3(0, 0.12, 0));
      const knee = joint(root, ankle, 0.35, 0.36, hf.clone().addScaledVector(hr, sign * 0.35));
      this.legs[s].up.set(root, knee);
      this.legs[s].shin.set(knee, ankle);
      this.legs[s].shoe.position.set(ankle.x, ankle.y - 0.12, ankle.z);
      this.legs[s].shoe.rotation.y = Math.atan2(hf.x, hf.z);
    }

    const th = p.bat[0] * rad;
    const el = p.bat[1] * rad;
    this.batPivot.position.copy(this.solved.r.hand).lerp(this.solved.l.hand, 0.5);
    this.batPivot.quaternion.setFromUnitVectors(
      UP,
      new THREE.Vector3(Math.cos(th) * Math.cos(el), Math.sin(el), Math.sin(th) * Math.cos(el)),
    );

    if (this.cape) {
      const pos = this.cape.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = -pos.getY(i);
        pos.setZ(i, -0.05 - y * 0.24 - Math.sin(time * 3.2 + y * 5 + pos.getX(i) * 2) * 0.06 * y);
      }
      pos.needsUpdate = true;
      this.cape.geometry.computeVertexNormals();
      this.cape.position.copy(chest).addScaledVector(up, 0.28).addScaledVector(f, -0.2);
      this.cape.rotation.copy(this.torso.rotation);
    }
  }
}

// ------------------------------------------------------------------- batting

const STANCE: Pose = {
  hip: [-0.06, 0.72, 0],
  hipYaw: 78,
  chestYaw: 98,
  lean: 14,
  headYaw: 14,
  headPitch: 4,
  rh: [0.24, 0.2, 0.36],
  lh: [0.2, 0.11, 0.36],
  rf: [-0.36, 0, -0.02],
  lf: [0.32, 0, 0],
  bat: [205, 62],
};
const LOAD: Pose = {
  hip: [-0.14, 0.7, 0],
  hipYaw: 92,
  chestYaw: 118,
  lean: 16,
  headYaw: 10,
  headPitch: 5,
  rh: [0.29, 0.21, 0.34],
  lh: [0.25, 0.12, 0.35],
  rf: [-0.36, 0, -0.02],
  lf: [0.3, 0.1, 0.04],
  bat: [212, 50],
};
const CONTACT: Pose = {
  hip: [0.1, 0.68, 0.04],
  hipYaw: 18,
  chestYaw: 30,
  lean: 10,
  headYaw: 30,
  headPitch: 16,
  rh: [0.2, 0.007, 0.357],
  lh: [0.1, 0, 0.371],
  rf: [-0.34, 0.03, -0.06],
  lf: [0.5, 0, 0.04],
  bat: [84, 0],
};
const FOLLOW: Pose = {
  hip: [0.14, 0.72, 0],
  hipYaw: -8,
  chestYaw: -38,
  lean: 2,
  headYaw: 0,
  headPitch: -14,
  rh: [-0.2, 0.2, 0.36],
  lh: [-0.27, 0.15, 0.36],
  rf: [-0.28, 0.05, -0.04],
  lf: [0.5, 0, 0.04],
  bat: [-150, 28],
};

export class Batter extends Character {
  /** 0 stance, 1 loaded. */
  load = 0;
  /** Seconds since the swing began, or -1. */
  swing = -1;
  cheer = 0;

  update(time: number, dt: number, contactAt: number): void {
    const breathe = Math.sin(time * 2.1);
    let p = mixPose(STANCE, LOAD, this.load);
    p.hip = [p.hip[0] + Math.sin(time * 1.3) * 0.012, p.hip[1] + breathe * 0.008, p.hip[2]];
    p.bat = [
      p.bat[0] + Math.sin(time * 3.1) * 9 * (1 - this.load),
      p.bat[1] + Math.cos(time * 3.1) * 6 * (1 - this.load),
    ];
    p.rh = [p.rh[0], p.rh[1] + breathe * 0.012, p.rh[2]];
    p.lh = [p.lh[0], p.lh[1] + breathe * 0.012, p.lh[2]];
    if (this.swing >= 0) {
      this.swing += dt;
      if (this.swing < contactAt) p = mixPose(p, CONTACT, (this.swing / contactAt) ** 1.4);
      else {
        const t = clamp((this.swing - contactAt) / 0.3, 0, 1);
        p = mixPose(CONTACT, FOLLOW, 1 - (1 - t) ** 3);
      }
    }
    if (this.cheer > 0) {
      this.cheer -= dt;
      const j = Math.abs(Math.sin(this.cheer * 9)) * 0.16 * Math.min(1, this.cheer * 2);
      for (const v of [p.hip, p.rf, p.lf]) v[1] += j;
    }
    this.pose(p, time);
  }
}

// ------------------------------------------------------------------ pitching

// Authored facing +x, then the whole pitcher is turned around.
const SET: Pose = {
  hip: [0, 0.74, 0],
  hipYaw: 60,
  chestYaw: 60,
  lean: 6,
  headYaw: 5,
  headPitch: 6,
  rh: [0.04, 0.06, 0.37],
  lh: [-0.05, 0.06, 0.37],
  rf: [-0.12, 0, 0.12],
  lf: [0.12, 0, -0.04],
  bat: [0, 0],
};
const KICK: Pose = {
  hip: [-0.06, 0.76, 0],
  hipYaw: 95,
  chestYaw: 105,
  lean: 2,
  headYaw: 5,
  headPitch: 4,
  rh: [0.05, 0.15, 0.37],
  lh: [-0.05, 0.15, 0.37],
  rf: [-0.12, 0, 0.1],
  lf: [0.2, 0.52, 0.16],
  bat: [0, 0],
};
const COCK: Pose = {
  hip: [0.26, 0.64, 0],
  hipYaw: 50,
  chestYaw: 92,
  lean: 0,
  headYaw: 0,
  headPitch: 4,
  rh: [0.68, 0.5, 0.1],
  lh: [-0.72, 0.2, 0.2],
  rf: [-0.3, 0.02, 0.1],
  lf: [0.72, 0, -0.04],
  bat: [0, 0],
};
const RELEASE: Pose = {
  hip: [0.42, 0.62, 0],
  hipYaw: 0,
  chestYaw: -14,
  lean: 24,
  headYaw: 0,
  headPitch: 2,
  rh: [0.47, 0.52, 0.08],
  lh: [-0.3, -0.05, 0.32],
  rf: [-0.34, 0.1, 0.06],
  lf: [0.78, 0, -0.04],
  bat: [0, 0],
};
const FINISH: Pose = {
  hip: [0.5, 0.62, 0],
  hipYaw: -14,
  chestYaw: -46,
  lean: 46,
  headYaw: 0,
  headPitch: -8,
  rh: [0, -0.15, 0.37],
  lh: [-0.42, -0.1, 0.2],
  rf: [-0.06, 0.24, 0.24],
  lf: [0.78, 0, -0.04],
  bat: [0, 0],
};
export const WINDUP = 1.0;
const KEYS: [number, Pose][] = [
  [0, SET],
  [0.42, KICK],
  [0.8, COCK],
  [WINDUP, RELEASE],
  [WINDUP + 0.28, FINISH],
  [WINDUP + 1.3, SET],
];

export class Pitcher extends Character {
  update(clock: number, time: number): void {
    let p = SET;
    for (let i = 0; i < KEYS.length - 1; i++) {
      const [t0, a] = KEYS[i];
      const [t1, b] = KEYS[i + 1];
      if (clock >= t0 && clock < t1) {
        const t = (clock - t0) / (t1 - t0);
        p = mixPose(a, b, t * t * (3 - 2 * t));
      }
    }
    p = { ...p, hip: [p.hip[0], p.hip[1] + Math.sin(time * 1.9) * 0.008, p.hip[2]] };
    this.pose(p, time);
  }
}
