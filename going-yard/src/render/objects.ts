import * as THREE from "three";
import { ROUTE } from "../config/biomes";
import type { WorldObject } from "../sim/flight";
import { MODEL_DROP, OBJECT_MODELS } from "./models";
import { InstancePool } from "./pool";
import { groundY } from "../sim/terrain";

const o = new THREE.Object3D();
const c = new THREE.Color();
const PAINT = [0xe8452c, 0xf4b52f, 0x2f7fd6, 0xf4f6fa, 0x3fae6a, 0xb66be0];
const back = (t: number) => {
  const k = t - 1;
  return 1 + 2.4 * k * k * k + 1.4 * k * k;
};

/** Draws the simulation's interactive objects. Holds no game state of its own. */
export class ObjectsView {
  private readonly pool: InstancePool;
  private readonly squash = new Map<number, number>();
  constructor(parent: THREE.Object3D, material: THREE.Material) {
    this.pool = new InstancePool(parent, material, (id) => OBJECT_MODELS[id](), 12);
  }

  update(objects: readonly WorldObject[], time: number, dt: number): void {
    this.pool.begin();
    for (const w of objects) {
      if (w.gone || w.id === "fence") continue;
      let model: string = w.id;
      const biome = ROUTE[w.biome];
      if (w.tier) model = "pack-" + w.tier;
      if (w.id === "tree" && biome.id === "mountains") model = "treeSnow";
      const drop = MODEL_DROP[w.id] ?? 0;
      const pop = Math.min(1, w.born / 0.35);
      let s = back(pop);
      let sy = s;
      if (w.hit) {
        const t = (this.squash.get(w.uid) ?? 0) + dt;
        this.squash.set(w.uid, t);
        const wob = Math.exp(-t * 5) * Math.cos(t * 26) * 0.45;
        sy = s * (1 - wob);
        s *= 1 + wob * 0.3;
      }
      let y = w.y + drop * s;
      o.rotation.set(0, 0, 0);
      switch (w.id) {
        case "coin":
        case "gem":
          o.rotation.set(w.id === "coin" ? Math.PI / 2 : 0, 0, 0);
          o.rotation.z = w.id === "coin" ? time * 3.4 + w.x * 0.12 + Math.PI / 2 : 0;
          if (w.id === "gem") o.rotation.y = time * 2.4;
          y += Math.sin(time * 3 + w.x * 0.3) * 0.15;
          break;
        case "pack":
          o.rotation.set(0, time * 2.6, 0.12);
          s *= 1.15 + Math.sin(time * 6) * 0.05;
          sy = s;
          y += Math.sin(time * 2.4 + w.x) * 0.3;
          break;
        case "orb":
          o.rotation.set(time * 1.4, time * 2, 0);
          break;
        case "asteroid":
        case "satellite":
          if (w.id === "asteroid") o.rotation.set(time * 0.4 + w.spin, w.spin, 0);
          break;
        case "lowGrav":
        case "speedRing":
          o.rotation.x = time * (w.id === "speedRing" ? 0.9 : 0.5);
          break;
        case "windTunnel":
          o.rotation.x = time * 1.6;
          break;
        case "fan":
          o.rotation.y = time * 5;
          break;
        case "cog":
          o.rotation.z = -time * 1.5;
          break;
        case "piston":
          y += Math.sin(time * 4 + w.spin) * 0.4;
          break;
        case "waterspout":
          o.rotation.y = -time * 4;
          break;
        case "lens":
          o.rotation.x = time * 0.8;
          break;
        case "bell":
          o.rotation.z = Math.sin(time * 3 + w.spin) * 0.2;
          break;
        case "starRay":
        case "bubble":
        case "balloon":
        case "blimp":
        case "ufo":
        case "platform":
        case "drone":
        case "cloudTramp":
          y += Math.sin(time * 1.3 + w.spin) * 0.5;
          if (w.id === "ufo") o.rotation.y = time;
          break;
        case "car":
          o.rotation.y = w.vx < 0 ? Math.PI : 0;
          y = groundY(w.x, w.z);
          break;
        case "plane":
          o.rotation.y = w.vx < 0 ? Math.PI : 0;
          break;
        case "boulder":
        case "tree":
        case "mud":
        case "puddle":
        case "ice":
        case "sandTrap":
          o.rotation.y = w.spin;
          break;
      }
      o.position.set(w.x, y, w.z);
      if (w.id === "satellite") {
        o.scale.setScalar(s * 0.75);
        o.position.y = w.y - 13 * 0.75;
      } else o.scale.set(s, sy, s);
      o.updateMatrix();
      c.set(
        w.id === "car" ? PAINT[w.uid % PAINT.length] : w.id === "boulder" ? biome.rock : 0xffffff,
      );
      this.pool.push(model, o.matrix.elements, 0, c.r, c.g, c.b);
    }
    this.pool.end();
    if (objects.length === 0) this.squash.clear();
  }
}
