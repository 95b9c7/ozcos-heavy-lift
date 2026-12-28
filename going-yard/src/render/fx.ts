import * as THREE from "three";
import type { Biome } from "../config/biomes";
import type { EventId } from "../config/events";
import type { Look } from "../config/equipment";
import { clamp, lerp } from "../core/math";

const MAX = 700;
const DEBRIS = 140;
const AMBIENT = 130;
const c = new THREE.Color();
const o = new THREE.Object3D();
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const pointsMaterial = (additive: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uScale: { value: 900 } },
    vertexShader: `attribute vec4 tint; attribute float size; varying vec4 vTint; uniform float uScale;
      void main() { vTint = tint; vec3 transformed = position;
        #include <project_vertex>
        gl_PointSize = clamp( size * uScale / max( 0.1, -mvPosition.z ), 0.0, 220.0 ); }`,
    fragmentShader: `varying vec4 vTint; void main() { float d = length( gl_PointCoord - 0.5 );
        float a = smoothstep( 0.5, 0.36, d ); if ( a * vTint.a < 0.01 ) discard;
        gl_FragColor = vec4( vTint.rgb, vTint.a * a );
        #include <colorspace_fragment>
      }`,
  });

function pointCloud(n: number, additive: boolean) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(n), 1));
  const p = new THREE.Points(g, pointsMaterial(additive));
  p.frustumCulled = false;
  return p;
}

interface Burst {
  n: number;
  color: number | number[];
  speed: number;
  up?: number;
  size?: number;
  life?: number;
  gravity?: number;
  /** Inherit this much of the ball's velocity. */
  carry?: number;
}

/** Pooled particles, debris, shockwaves, the ball's ribbon and drifting ambience. */
export class Effects {
  scale = 1;
  /** What a world event fills the air with instead of the usual. */
  event: EventId | null = null;
  private readonly pts = pointCloud(MAX, false);
  private readonly p = Array.from({ length: MAX }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    max: 1,
    size: 1,
    g: 0,
    r: 1,
    gr: 1,
    b: 1,
  }));
  private next = 0;
  private readonly debris: THREE.InstancedMesh;
  private readonly d = Array.from({ length: DEBRIS }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    r: 0,
    w: 0,
    life: 0,
    s: 1,
  }));
  private nextD = 0;
  private readonly rings: {
    mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
    t: number;
    life: number;
    size: number;
  }[] = [];
  private nextRing = 0;
  private readonly amb = pointCloud(AMBIENT, false);
  private readonly lines: THREE.InstancedMesh;

  // Ribbon
  private readonly trailLen = 34;
  private readonly trail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly hist: THREE.Vector3[] = [];

  constructor(scene: THREE.Scene) {
    this.debris = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial(),
      DEBRIS,
    );
    this.debris.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(DEBRIS * 3).fill(1),
      3,
    );
    this.debris.frustumCulled = false;
    this.debris.castShadow = true;
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 1, 48),
        new THREE.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      mesh.visible = false;
      this.rings.push({ mesh, t: 0, life: 0, size: 1 });
      scene.add(mesh);
    }
    this.lines = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.035, 0.035),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        fog: false,
      }),
      36,
    );
    this.lines.frustumCulled = false;
    this.lines.visible = false;

    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(this.trailLen * 2 * 3), 3),
    );
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.trailLen * 2 * 4), 4));
    const idx: number[] = [];
    for (let i = 0; i < this.trailLen - 1; i++)
      idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.trail = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.trail.frustumCulled = false;
    scene.add(this.pts, this.debris, this.amb, this.lines, this.trail);

    const a = this.amb.geometry.attributes;
    for (let i = 0; i < AMBIENT; i++)
      a.position.setXYZ(i, rand(-10, 60), rand(-14, 22), rand(-26, 26));
  }

  setPixelScale(h: number): void {
    for (const p of [this.pts, this.amb])
      (p.material as THREE.ShaderMaterial).uniforms.uScale.value = h * 0.8;
  }

  burst(x: number, y: number, z: number, b: Burst, vx = 0): void {
    const n = Math.round(b.n * this.scale);
    for (let i = 0; i < n; i++) {
      const p = this.p[(this.next = (this.next + 1) % MAX)];
      const t = Math.random() * Math.PI * 2;
      const u = rand(-1, 1);
      const r = Math.sqrt(1 - u * u);
      const s = b.speed * rand(0.35, 1);
      c.set(Array.isArray(b.color) ? b.color[i % b.color.length] : b.color);
      Object.assign(p, {
        x,
        y,
        z,
        vx: r * Math.cos(t) * s + vx * (b.carry ?? 0.6),
        vy: u * s + (b.up ?? 0) * rand(0.5, 1),
        vz: r * Math.sin(t) * s,
        life: (b.life ?? 0.7) * rand(0.6, 1),
        max: b.life ?? 0.7,
        size: (b.size ?? 0.35) * rand(0.6, 1.3),
        g: b.gravity ?? 14,
        r: c.r,
        gr: c.g,
        b: c.b,
      });
    }
  }

  shatter(x: number, y: number, z: number, color: number, n: number, vx: number): void {
    for (let i = 0; i < n * this.scale; i++) {
      this.nextD = (this.nextD + 1) % DEBRIS;
      const d = this.d[this.nextD];
      Object.assign(d, {
        x: x + rand(-1, 1),
        y: y + rand(-1, 1.4),
        z: z + rand(-1.4, 1.4),
        vx: vx * rand(0.55, 1.12),
        vy: rand(6, 20),
        vz: rand(-13, 13),
        r: rand(0, 6),
        w: rand(-14, 14),
        life: rand(0.9, 1.6),
        s: rand(0.18, 0.55),
      });
      this.debris.setColorAt(this.nextD, c.set(color).offsetHSL(0, 0, rand(-0.08, 0.08)));
    }
    this.debris.instanceColor!.needsUpdate = true;
  }

  /** `flat` lies on the ground, otherwise it faces the camera's line of flight. */
  shockwave(
    x: number,
    y: number,
    z: number,
    size: number,
    color: number,
    flat: boolean,
    life = 0.5,
  ): void {
    const r = this.rings[(this.nextRing = (this.nextRing + 1) % this.rings.length)];
    r.t = 0;
    r.life = life;
    r.size = size;
    r.mesh.position.set(x, y, z);
    r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, flat ? 0 : Math.PI / 2, 0);
    r.mesh.material.color.set(color);
    r.mesh.visible = true;
  }

  resetTrail(): void {
    this.hist.length = 0;
  }

  update(
    dt: number,
    real: number,
    cam: THREE.Camera,
    ball: { x: number; y: number; z: number; vx: number; vy: number } | null,
    trailLook: Look,
    trailWidth: number,
    biome: Biome,
  ): void {
    // Particles
    const a = this.pts.geometry.attributes;
    this.p.forEach((p, i) => {
      if (p.life <= 0) {
        a.size.setX(i, 0);
        return;
      }
      p.life -= dt;
      p.vy -= p.g * dt;
      const k = 1 - 1.6 * dt;
      p.vx *= k;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = clamp(p.life / p.max, 0, 1);
      a.position.setXYZ(i, p.x, p.y, p.z);
      a.tint.setXYZW(i, p.r, p.gr, p.b, Math.min(1, t * 2.2));
      a.size.setX(i, p.size * (0.4 + 0.6 * t));
    });
    for (const k of ["position", "tint", "size"]) a[k].needsUpdate = true;

    // Debris
    this.d.forEach((d, i) => {
      if (d.life > 0) {
        d.life -= dt;
        d.vy -= 34 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.r += d.w * dt;
      }
      o.position.set(d.x, d.y, d.z);
      o.rotation.set(d.r, d.r * 0.7, 0);
      o.scale.setScalar(d.life > 0 ? d.s * Math.min(1, d.life * 3) : 0);
      o.updateMatrix();
      this.debris.setMatrixAt(i, o.matrix);
    });
    this.debris.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.t += real;
      const t = r.t / r.life;
      if (t >= 1) r.mesh.visible = false;
      r.mesh.scale.setScalar(r.size * (1 - (1 - t) ** 3) + 0.01);
      r.mesh.material.opacity = (1 - t) * 0.85;
    }
    this.updateTrail(ball, cam, trailLook, trailWidth, dt);
    if (ball && dt > 0) this.shed(ball, trailLook, dt);
    this.updateAmbient(dt, cam, biome);
    this.updateLines(ball, cam);
  }

  private updateTrail(
    ball: { x: number; y: number; z: number; vx: number; vy: number } | null,
    cam: THREE.Camera,
    look: Look,
    width: number,
    dt: number,
  ): void {
    this.trail.visible = !!ball && this.hist.length > 2;
    if (!ball) return;
    if (dt > 0) {
      this.hist.unshift(new THREE.Vector3(ball.x, ball.y, ball.z));
      if (this.hist.length > this.trailLen) this.hist.pop();
    }
    const n = this.hist.length;
    if (n < 3) return;
    const at = this.trail.geometry.attributes;
    const dir = new THREE.Vector3();
    const side = new THREE.Vector3();
    // Extra colours run down the length of the ribbon.
    const tints = (look.colors ?? [look.main]).map((v) => new THREE.Color(v));
    // Collected trails are solid paint; the ball's own trail is a faint streak of light.
    const bold = !!look.colors || look.kind === "dust";
    const mat = this.trail.material as THREE.Material;
    mat.blending = bold ? THREE.NormalBlending : THREE.AdditiveBlending;
    const speed = Math.hypot(ball.vx, ball.vy);
    const pace = clamp((speed - 12) / 60, 0, 1);
    const strength = bold ? Math.min(1, pace * 3) : pace;
    // A fixed length behind the ball, whatever the speed or frame rate, so it never reaches the camera.
    const reach = 4 + strength * 4.5;
    let used = 0;
    let h = 0;
    const p = new THREE.Vector3().copy(this.hist[0]);
    for (let i = 0; i < this.trailLen; i++) {
      const want = (reach * i) / (this.trailLen - 1);
      while (h < n - 2 && used + this.hist[h].distanceTo(this.hist[h + 1]) < want) {
        used += this.hist[h].distanceTo(this.hist[h + 1]);
        h++;
      }
      const seg = this.hist[h].distanceTo(this.hist[h + 1]);
      p.lerpVectors(this.hist[h], this.hist[h + 1], seg > 0 ? clamp((want - used) / seg, 0, 1) : 0);
      dir.copy(this.hist[h]).sub(this.hist[h + 1]);
      if (dir.lengthSq() > 1e-8) side.copy(cam.position).sub(p).cross(dir).normalize();
      const t = 1 - i / (this.trailLen - 1);
      const w = width * (bold ? 0.35 + t * 0.6 : t * 0.95);
      at.position.setXYZ(i * 2, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      at.position.setXYZ(i * 2 + 1, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      const al = (bold ? Math.min(1, t * 2.2) * 0.95 : t * 0.75) * strength;
      const at_ = Math.min(1, (1 - t) * 2) * (tints.length - 1);
      const lo = Math.floor(at_);
      c.lerpColors(tints[lo], tints[Math.min(tints.length - 1, lo + 1)], at_ - lo);
      at.color.setXYZW(i * 2, c.r, c.g, c.b, al);
      at.color.setXYZW(i * 2 + 1, c.r, c.g, c.b, al);
    }
    at.position.needsUpdate = at.color.needsUpdate = true;
  }

  /** Sparks, dust or stars that fall off the ball. */
  private shed(
    ball: { x: number; y: number; z: number; vx: number; vy: number },
    look: Look,
    dt: number,
  ): void {
    if (!look.kind || look.kind === "ball" || look.kind === "ribbon") return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 8) return;
    const rate = look.kind === "stars" ? 55 : look.kind === "sparks" ? 70 : 30;
    this.owed = Math.min(6, this.owed + rate * dt);
    while (this.owed >= 1) {
      this.owed--;
      const back = Math.random() * 1.5;
      this.burst(
        ball.x - (ball.vx / speed) * back,
        ball.y - (ball.vy / speed) * back + rand(-0.9, 0.9),
        ball.z + rand(-1.1, 1.1),
        {
          n: 1,
          color: look.colors ?? [look.main, look.accent],
          speed: look.kind === "dust" ? 1.2 : 3,
          size:
            look.kind === "dust" ? 0.55 : look.kind === "stars" ? 0.2 + Math.random() * 0.25 : 0.3,
          life: look.kind === "stars" ? 1.1 : 0.6,
          gravity: look.kind === "sparks" ? 6 : 0,
          carry: 0.82,
        },
        ball.vx,
      );
    }
  }
  private owed = 0;

  /** The cosmetic hit effect, on top of whatever the hit itself shows. `power` runs 0..1. */
  flourish(look: Look, x: number, y: number, z: number, power: number): void {
    if (!look.kind || look.kind === "none") return;
    const colors = look.colors ?? [look.main, look.accent];
    const n = Math.round(14 + power * 40);
    const near = { color: colors, carry: 0 };
    switch (look.kind) {
      case "puff":
        this.burst(x, 0.2, z, { ...near, n, speed: 4, up: 2, size: 0.4, life: 0.9, gravity: 1 });
        break;
      case "confetti":
        this.burst(x, y, z, {
          ...near,
          n: n + 20,
          speed: 7,
          up: 7,
          size: 0.13,
          life: 1.8,
          gravity: 7,
        });
        break;
      case "shards":
        this.shatter(x, y, z, look.main, Math.round(10 + power * 14), 6);
        this.burst(x, y, z, { ...near, n, speed: 9, size: 0.1, life: 0.7, gravity: 3 });
        this.shockwave(x, 0.1, z, 3 + power * 3, look.accent, true, 0.6);
        break;
      case "coins":
        this.burst(x, y, z, { ...near, n, speed: 5, up: 9, size: 0.18, life: 1.4, gravity: 16 });
        this.shockwave(x, y, z, 2 + power * 2, look.main, false, 0.45);
        break;
      case "nova":
        this.burst(x, y, z, { ...near, n: n + 24, speed: 14, size: 0.16, life: 0.9, gravity: 0 });
        for (let i = 0; i < 3; i++)
          this.shockwave(
            x,
            y,
            z,
            (1.5 + i * 1.6) * (0.6 + power),
            colors[i + 1],
            i === 1,
            0.5 + i * 0.2,
          );
    }
  }

  private updateAmbient(dt: number, cam: THREE.Camera, b: Biome): void {
    const look: Record<
      Biome["ambientFx"] | EventId,
      [color: number, size: number, vx: number, vy: number, alpha: number]
    > = {
      pollen: [0xfffbd8, 0.05, 0.6, 0.15, 0.7],
      leaves: [0xf0b04a, 0.13, 2.2, -1, 0.85],
      snow: [0xffffff, 0.12, 1.5, -3.2, 0.95],
      dust: [0xffe2b0, 0.08, 5, 0.1, 0.55],
      spray: [0xffffff, 0.09, 2, 0.8, 0.7],
      neon: [0x7dfff0, 0.09, 0.4, 1.2, 0.9],
      mist: [0xffffff, 0.3, 1.5, 0.2, 0.25],
      stars: [0xffffff, 0.06, -3, 0, 0.9],
      embers: [0xff9a3a, 0.12, 2, 3.4, 0.95],
      sparks: [0xffe9a0, 0.08, 1.4, 1.8, 0.95],
      bubbles: [0xbff6ff, 0.2, 0.6, 2.4, 0.6],
      golden: [0xffd76a, 0.1, 1.2, 0.5, 0.9],
      meteor: [0xff8a3a, 0.22, 16, -24, 0.95],
      hurricane: [0xe4f1fa, 0.1, 34, -13, 0.7],
      gravity: [0xc9a2ff, 0.12, 0.4, 3.4, 0.9],
      ufo: [0x9dffbe, 0.1, 0.5, 1.4, 0.85],
      jackpot: [0x7df4ff, 0.12, 1, -1, 0.95],
      supercharged: [0xfff06a, 0.12, 3, 6, 0.95],
      portal: [0xff9de8, 0.13, -5, 0.6, 0.9],
    };
    const [color, size, vx, vy, alpha] = look[this.event ?? b.ambientFx];
    c.set(color);
    const a = this.amb.geometry.attributes;
    const { x: cx, y: cy, z: cz } = cam.position;
    const wrap = (v: number, lo: number, hi: number) => {
      const w = hi - lo;
      return v < lo
        ? v + w * Math.ceil((lo - v) / w)
        : v > hi
          ? v - w * Math.ceil((v - hi) / w)
          : v;
    };
    const shown = Math.round(AMBIENT * this.scale);
    for (let i = 0; i < AMBIENT; i++) {
      const sway = Math.sin(performance.now() * 0.001 + i) * 0.5;
      a.position.setXYZ(
        i,
        wrap(a.position.getX(i) + vx * dt, cx - 6, cx + 60),
        wrap(a.position.getY(i) + (vy + sway * 0.4) * dt, cy - 16, cy + 18),
        wrap(a.position.getZ(i) + sway * dt, cz - 24, cz + 24),
      );
      a.tint.setXYZW(i, c.r, c.g, c.b, alpha);
      a.size.setX(i, i < shown ? size * (0.6 + (i % 5) * 0.2) : 0);
    }
    for (const k of ["position", "tint", "size"]) a[k].needsUpdate = true;
  }

  private updateLines(
    ball: { x: number; y: number; z: number; vx: number; vy: number } | null,
    cam: THREE.Camera,
  ): void {
    const v = ball ? Math.hypot(ball.vx, ball.vy) : 0;
    const s = clamp((v - 70) / 130, 0, 1);
    this.lines.visible = s > 0.02;
    if (!ball || !this.lines.visible) return;
    (this.lines.material as THREE.MeshBasicMaterial).opacity = s * 0.4;
    const pitch = Math.atan2(ball.vy, ball.vx);
    for (let i = 0; i < 36; i++) {
      const t = (i * 2.399963) % (Math.PI * 2);
      const r = 6 + ((i * 7) % 9);
      const cycle = (performance.now() * 0.0011 * (1 + s) + i * 0.137) % 1;
      const along = lerp(46, -8, cycle);
      o.position.set(
        cam.position.x + along * Math.cos(pitch),
        cam.position.y + Math.sin(t) * r + along * Math.sin(pitch),
        cam.position.z + Math.cos(t) * r,
      );
      o.rotation.set(0, 0, pitch);
      o.scale.set(3 + s * 9, 1, 1);
      o.updateMatrix();
      this.lines.setMatrixAt(i, o.matrix);
    }
    this.lines.instanceMatrix.needsUpdate = true;
  }
}
