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
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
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
