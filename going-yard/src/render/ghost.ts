import * as THREE from "three";
import { HZ, type Track, ghostAt } from "../sim/ghost";
import { toon } from "./materials";

const TAIL = 9;
const o = new THREE.Object3D();
const at = { x: 0, y: 0, done: false };

/** The record hit, flying beside you. Drawn only: it can't touch anything. */
export class GhostView {
  private readonly ball: THREE.Mesh;
  private readonly tail: THREE.InstancedMesh;
  constructor(scene: THREE.Scene) {
    const skin = toon(0xbfe4ff, 0.6);
    skin.transparent = true;
    skin.opacity = 0.5;
    skin.depthWrite = false;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), skin);
    this.tail = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.4, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xd8f0ff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      TAIL,
    );
    this.tail.frustumCulled = false;
    this.ball.renderOrder = this.tail.renderOrder = 9;
    this.hide();
    scene.add(this.ball, this.tail);
  }
  hide(): void {
    this.ball.visible = this.tail.visible = false;
  }
  /** Shows where the record was `t` seconds after contact. */
  show(g: Track, t: number): void {
    ghostAt(g, t, at);
    this.ball.visible = true;
    // A step to the side, so it never hides the real ball.
    this.ball.position.set(at.x, at.y, -1.5);
    this.tail.visible = !at.done;
    for (let i = 0; i < TAIL; i++) {
      ghostAt(g, Math.max(0, t - (i + 1) * (0.35 / HZ)), at);
      o.position.set(at.x, at.y, -1.5);
      o.scale.setScalar(1 - i / TAIL);
      o.updateMatrix();
      this.tail.setMatrixAt(i, o.matrix);
    }
    this.tail.instanceMatrix.needsUpdate = true;
  }
}
