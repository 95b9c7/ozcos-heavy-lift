import * as THREE from "three";
import { clamp, damp, lerp } from "../core/math";
import { groundY } from "../sim/terrain";

export type CameraMode = "home" | "pitch" | "impact" | "follow" | "end";
export interface CameraSubject {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  altitude: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * One continuous camera. Every mode only proposes a position, a target and a field of view relative
 * to its subject. The rig eases between them, so modes never cut.
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 1400);
  mode: CameraMode = "home";
  reduced = false;
  /** Looks down over the ball, so the ground beneath it stays in view. For Target Practice. */
  overhead = false;
  private readonly pos = V(3, 1.4, 1.6);
  private readonly look = V(0, 0.8, -1);
  /** Position relative to the ball while following, so speed never causes lag. */
  private readonly offset = V(-8, 2, 0);
  private readonly aim = V(12, 0, 0);
  private fov = 50;
  private shakeAmp = 0;
  private orbit = 0;

  shake(a: number): void {
    this.shakeAmp = Math.min(0.7, Math.max(this.shakeAmp, a * (this.reduced ? 0.2 : 1)));
  }

  set(mode: CameraMode, ball?: CameraSubject): void {
    if (
      ball &&
      (mode === "follow" || mode === "end") &&
      this.mode !== "follow" &&
      this.mode !== "end"
    ) {
      this.offset.copy(this.pos).sub(V(ball.x, ball.y, ball.z));
      this.aim.copy(this.look).sub(V(ball.x, ball.y, ball.z));
    }
    this.mode = mode;
    this.orbit = 0;
  }

  update(dt: number, time: number, b: CameraSubject): void {
    const p = V(0, 0, 0);
    const l = V(0, 0, 0);
    let fov = 60;
    let rate = 5;
    if (this.mode === "home") {
      const s = Math.sin(time * 0.32) * 0.35;
      p.set(2.95, 1.35, 2.5 + s);
      l.set(0.06, 0.95, -1.05);
      fov = 52;
      rate = 3.2;
    } else if (this.mode === "pitch") {
      p.set(-4.9, 2.25 + Math.sin(time * 0.9) * 0.03, -0.32);
      l.set(9, 0.72, -0.12);
      fov = 58;
      rate = 5.5;
    } else if (this.mode === "impact") {
      p.set(-1.9, 1.15, 3.1);
      l.set(0.62, 1.2, -0.7);
      fov = 56;
      rate = 9;
    }
    if (this.mode === "home" || this.mode === "pitch" || this.mode === "impact") {
      const k = damp(rate, dt);
      this.pos.lerp(p, k);
      this.look.lerp(l, k);
      this.fov = lerp(this.fov, fov, k);
    } else {
      const v = Math.hypot(b.vx, b.vy);
      const fast = clamp(v / 200, 0, 1);
      const high = clamp(b.altitude / 90, 0, 1);
      if (this.mode === "follow" && this.overhead) {
        const up = clamp(b.altitude / 28, 0, 1);
        p.set(-13, 8.5, 0.6);
        l.set(17, lerp(-3, -21, up), 0);
        fov = 74;
        rate = 5;
      } else if (this.mode === "follow") {
        const dist = lerp(11.5, 16, fast);
        p.set(-dist, lerp(3.9, 6.4, high) - clamp(b.vy * 0.018, -1.6, 1.4), 1.1);
        l.set(13, -lerp(0.6, 6.5, high) + clamp(b.vy * 0.05, -3, 2), 0);
        fov = lerp(60, 78, fast);
        rate = 3.6;
      } else {
        this.orbit += dt * 0.35;
        p.set(-Math.cos(this.orbit) * 6.2, 2.7, Math.sin(this.orbit) * 6.2 + 0.6);
        l.set(1.2, 0.55, 0);
        fov = 54;
        rate = 2.4;
      }
      const k = damp(rate, dt);
      this.offset.lerp(p, k);
      this.aim.lerp(l, k);
      this.fov = lerp(this.fov, fov, k);
      this.pos.set(b.x + this.offset.x, b.y + this.offset.y, b.z * 0.7 + this.offset.z);
      const floor = groundY(this.pos.x, this.pos.z) + 1.7;
      if (this.pos.y < floor) this.pos.y = floor;
      this.look.set(b.x + this.aim.x, b.y + this.aim.y, b.z * 0.8 + this.aim.z);
    }
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    if (this.shakeAmp > 0.002) {
      const s = this.shakeAmp;
      this.camera.rotateX(Math.sin(time * 61) * s * 0.03);
      this.camera.rotateY(Math.sin(time * 47 + 1) * s * 0.03);
      this.camera.rotateZ(Math.sin(time * 53 + 2) * s * 0.03);
      this.shakeAmp *= Math.exp(-6.5 * dt);
    }
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }
}
