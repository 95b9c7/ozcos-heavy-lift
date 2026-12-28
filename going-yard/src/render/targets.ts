import * as THREE from "three";
import { TARGET } from "../config/modes";
import { type Target, TargetRun } from "../sim/modes";
import { groundY } from "../sim/terrain";

const INK = 0x1b2036;

/** The painted rings of Target Practice, each with a pole and a flag that shows what it multiplies. */
export class TargetsView {
  private readonly group = new THREE.Group();
  private readonly marks: THREE.Group[] = [];
  private targets: readonly Target[] = [];

  constructor(private readonly scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);
  }

  /** Built the first time it is needed. Classic never pays for it. */
  private build(): void {
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    const [bull, inner] = TARGET.rings;
    const layers: [number, number][] = [
      [1.06, INK],
      [1, 0xffffff],
      [inner.at + 0.04, INK],
      [inner.at, 0x2f7fd6],
      [bull.at + 0.04, INK],
      [bull.at, 0xe8452c],
    ];
    const paint = new Map(
      [INK, 0xffffff, 0x2f7fd6, 0xe8452c].map((c) => [
        c,
        new THREE.MeshBasicMaterial({
          color: c,
          // Drawn with the painted field, and after it.
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -6,
          polygonOffsetUnits: -6,
        }),
      ]),
    );
    const pole = new THREE.CylinderGeometry(0.14, 0.14, 11, 6).translate(0, 5.5, 0);
    const cloth = new THREE.PlaneGeometry(5, 3);
    for (const times of TARGET.times) {
      const g = new THREE.Group();
      layers.forEach(([r, color], i) => {
        const m = new THREE.Mesh(disc, paint.get(color));
        m.scale.set(r, 1, r);
        m.position.y = i * 0.012;
        m.renderOrder = 3 + i;
        g.add(m);
      });
      const flag = new THREE.Group();
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 96;
      const p = c.getContext("2d")!;
      p.fillStyle = "#1b2036";
      p.fillRect(0, 0, 160, 96);
      p.fillStyle = "#ffd24a";
      p.fillRect(7, 7, 146, 82);
      p.fillStyle = "#1b2036";
      p.font = "400 58px 'Lilita One', sans-serif";
      p.textAlign = "center";
      p.textBaseline = "middle";
      p.fillText(`×${times}`, 80, 51);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const f = new THREE.Mesh(cloth, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
      // Faces home plate, where the camera is.
      f.rotation.y = -Math.PI / 2;
      f.position.set(0, 9.4, 2.5);
      flag.add(new THREE.Mesh(pole, paint.get(INK)), f);
      flag.name = "flag";
      g.add(flag);
      this.marks.push(g);
      this.group.add(g);
    }
  }

  show(targets: readonly Target[]): void {
    this.targets = targets;
    this.group.visible = targets.length > 0;
    if (!targets.length) return;
    if (!this.marks.length) this.build();
    targets.forEach((t, i) => {
      const g = this.marks[i];
      g.children.forEach((c) => {
        // The pole stands at the edge, clear of the ball.
        if (c.name === "flag") c.position.set(0, 0, t.r + 0.6);
      });
      for (const c of g.children)
        if (c instanceof THREE.Mesh) {
          c.userData.r ??= c.scale.x;
          c.scale.set(c.userData.r * t.r, 1, c.userData.r * t.r);
        }
    });
    this.slide(0);
  }

  slide(time: number): void {
    this.targets.forEach((t, i) => {
      const x = TargetRun.at(t, time);
      this.marks[i].position.set(x, groundY(x, 0) + 0.1, 0);
    });
  }
}
