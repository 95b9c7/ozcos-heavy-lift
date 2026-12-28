import * as THREE from "three";
import type { Look } from "../config/equipment";
import { makeInk, toon } from "./materials";

const css = (n: number) => "#" + n.toString(16).padStart(6, "0");

function ballTexture(l: Look): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = css(l.main);
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = css(l.accent);
  // Two sine seams read as a baseball from any angle.
  for (const off of [0, 128]) {
    g.lineWidth = 3;
    const y = (x: number) => 64 + Math.sin(((x + off) / 256) * Math.PI * 4) * 34;
    g.beginPath();
    for (let x = 0; x <= 256; x += 2) g.lineTo(x, y(x));
    g.stroke();
    for (let x = 0; x < 256; x += 9) {
      g.beginPath();
      g.moveTo(x - 3, y(x) - 7);
      g.lineTo(x + 3, y(x) + 7);
      g.stroke();
    }
    break;
  }
  if (l.kind === "rivets" || l.kind === "dimples") {
    g.fillStyle = l.kind === "rivets" ? "#8d95a8" : "#ffffff66";
    for (let y = 12; y < 128; y += 20)
      for (let x = y % 40 === 12 ? 6 : 16; x < 256; x += 21) {
        g.beginPath();
        g.arc(x, y, l.kind === "rivets" ? 3.4 : 5, 0, 7);
        g.fill();
      }
  }
  if (l.kind === "target")
    for (const x of [64, 192])
      for (const r of [24, 14, 5]) {
        g.fillStyle = r === 14 ? css(l.main) : css(l.accent);
        g.beginPath();
        g.arc(x, 64, r, 0, 7);
        g.fill();
      }
  if (l.kind === "bands") {
    // A tangle of rubber bands, like the inside of an old ball.
    const shades = ["#1f9c5c", "#8dffc0", css(l.accent), "#4be08f"];
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = shades[i % 4];
      g.lineWidth = 4 + (i % 3) * 2;
      g.beginPath();
      for (let x = 0; x <= 256; x += 8)
        g.lineTo(
          x,
          64 + Math.sin((x / 256) * Math.PI * 2 * (1 + (i % 2)) + i * 1.7) * (14 + ((i * 13) % 46)),
        );
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeBall(l: Look): THREE.Mesh {
  const m = toon(0xffffff, l.glow ?? 0);
  m.map = ballTexture(l);
  const geo = new THREE.SphereGeometry(1, 28, 20);
  const mesh = new THREE.Mesh(geo, m);
  mesh.add(new THREE.Mesh(geo, makeInk(0.09, 0x1b2036, true)));
  const glow = (color: number, opacity = 1) =>
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
  if (l.kind === "flame")
    // A crown of fire that trails off one side, like the ball is already moving.
    for (let i = 0; i < 11; i++) {
      const t = (i / 11) * Math.PI * 2;
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.3, 1.1 + (i % 3) * 0.35, 7),
        glow([0xff5a1e, 0xffa62b, 0xffe08a][i % 3]),
      );
      const d = new THREE.Vector3(-0.75, Math.sin(t) * 0.72, Math.cos(t) * 0.72).normalize();
      f.position.copy(d).multiplyScalar(1.15);
      f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      mesh.add(f);
    }
  if (l.kind === "orbit" || l.kind === "quantum") {
    const rings = l.kind === "quantum" ? 3 : 1;
    for (let i = 0; i < rings; i++) {
      const spin = new THREE.Group();
      spin.rotation.set(1.2 + i * 1.05, i * 1.05, 0);
      spin.add(new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.045, 6, 44), glow(l.accent)));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(0xffffff));
      dot.position.x = 1.5;
      spin.add(dot);
      mesh.add(spin);
    }
  }
  // Evolved balls carry moons.
  for (let i = 0; i < (l.tier ?? 0); i++) {
    const orbit = new THREE.Group();
    orbit.rotation.set(0.5 + i * 1.5, 0, 0.4 - i);
    const r = 1.75 + i * 0.22;
    orbit.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 44), glow(l.accent, 0.8)));
    for (let k = 0; k < 2 + i; k++) {
      const a = (k / (2 + i)) * Math.PI * 2;
      const moon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), glow(k ? l.accent : 0xffffff));
      moon.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      orbit.add(moon);
    }
    mesh.add(orbit);
  }
  return mesh;
}

/** The ball, its shadow, the landing ring and the aura shown while an ability runs. */
export class BallView {
  readonly group = new THREE.Group();
  readonly shadow: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  readonly cue: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  readonly target: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly aura: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private mesh: THREE.Mesh | null = null;
  private current = "";
  trail = 0xffffff;

  constructor(scene: THREE.Scene) {
    const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    const mat = (color: number) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -8,
        polygonOffsetUnits: -8,
        fog: false,
      });
    this.shadow = new THREE.Mesh(
      flat(new THREE.CircleGeometry(1, 24)) as THREE.CircleGeometry,
      mat(0x101528),
    );
    this.cue = new THREE.Mesh(
      flat(new THREE.RingGeometry(0.86, 1, 40)) as THREE.RingGeometry,
      mat(0xffffff),
    );
    this.target = new THREE.Mesh(
      flat(new THREE.RingGeometry(0.7, 1, 32)) as THREE.RingGeometry,
      mat(0xffd24a),
    );
    this.aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 20, 14),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.aura.visible = false;
    this.group.add(this.aura);
    // After the painted field and the targets, which would otherwise cover them.
    this.shadow.renderOrder = 10;
    this.target.renderOrder = 11;
    this.cue.renderOrder = 12;
    scene.add(this.group, this.shadow, this.cue, this.target);
  }

  dress(id: string, look: Look): void {
    if (id === this.current) return;
    this.current = id;
    if (this.mesh) this.group.remove(this.mesh);
    this.mesh = makeBall(look);
    this.group.add(this.mesh);
    this.trail = look.glow ? look.accent : id === "ball-std" ? 0xffffff : look.main;
  }

  spin(rate: number, dt: number): void {
    if (!this.mesh) return;
    this.mesh.rotation.z -= rate * dt;
    this.mesh.rotation.x += rate * 0.12 * dt;
  }
  setAura(color: number | null, time: number): void {
    this.aura.visible = color !== null;
    if (color === null) return;
    this.aura.material.color.set(color);
    this.aura.scale.setScalar(1 + Math.sin(time * 14) * 0.08);
  }
  set ghost(v: boolean) {
    const m = this.mesh?.material as THREE.MeshToonMaterial | undefined;
    if (!m || m.transparent === v) return;
    m.transparent = v;
    m.opacity = v ? 0.55 : 1;
    m.needsUpdate = true;
  }
}
