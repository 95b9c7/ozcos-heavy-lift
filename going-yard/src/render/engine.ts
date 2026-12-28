import * as THREE from "three";
import { type Biome, ROUTE, setRoute } from "../config/biomes";
import { GEAR } from "../config/cards";
import { type Look, STARTERS } from "../config/equipment";
import type { Settings } from "../state/save";
import { BallView } from "./ball";
import { CameraRig } from "./camera";
import { Batter, Character, Pitcher, makeBat } from "./character";
import { ImpactFrames } from "./impact";
import { Effects } from "./fx";
import { GhostView } from "./ghost";
import { EVENT, type EventId } from "../config/events";
import { STADIUM, type StadiumId, homeSkin } from "../config/stadiums";
import { makePropMaterial, uTime } from "./materials";
import { ObjectsView } from "./objects";
import { makeBall } from "./ball";
import { Stadium } from "./stadium";
import { TargetsView } from "./targets";
import { World } from "./world";

interface Tier {
  dpr: number;
  shadow: number;
  density: number;
  fx: number;
}
const TIERS: Tier[] = [
  { dpr: 0.85, shadow: 0, density: 0.35, fx: 0.4 },
  { dpr: 1.1, shadow: 0, density: 0.55, fx: 0.6 },
  { dpr: 1.5, shadow: 1024, density: 0.8, fx: 0.8 },
  { dpr: 2, shadow: 2048, density: 1, fx: 1 },
];

/** Owns the Three.js scene. The game tells it what is happening, never how to draw it. */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig = new CameraRig();
  readonly world: World;
  readonly objects: ObjectsView;
  readonly fx: Effects;
  readonly impact = new ImpactFrames();
  readonly ball: BallView;
  stadium: Stadium;
  readonly targets: TargetsView;
  readonly ghost: GhostView;
  /** The world event in the sky, if any. It fades in and out. */
  event: EventId | null = null;
  readonly batter = new Batter("SLUGGER", "7");
  readonly pitcher = new Pitcher("ACE", "99", 0x9a6342, 0x1c1512, false);
  trailLook: Look = { main: 0xffffff, accent: 0xffffff };
  hitLook: Look = { main: 0xffffff, accent: 0xffffff, kind: "none" };
  tier = 2;
  private setting: Settings["quality"] = "auto";
  private slow = 0;
  private quick = 0;
  private frameMs = 16;
  private readonly prop = makePropMaterial();
  private readonly focus = new THREE.Vector3();
  private readonly thumbs = new Map<string, HTMLCanvasElement>();
  /** Canvases waiting for a photo that has not been taken yet. */
  private readonly waiting = new Map<string, HTMLCanvasElement[]>();
  private readonly queue: string[] = [];
  private studio: {
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    target: THREE.WebGLRenderTarget;
    doll: Character;
  } | null = null;

  constructor(
    private readonly host: HTMLElement,
    seed: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(this.renderer.domElement);
    this.world = new World(this.scene, this.prop, seed);
    this.objects = new ObjectsView(this.scene, this.prop);
    this.fx = new Effects(this.scene);
    this.targets = new TargetsView(this.scene);
    this.ghost = new GhostView(this.scene);
    this.ball = new BallView(this.scene);
    this.stadium = this.build("field");
    this.batter.group.position.set(0, 0, -1.12);
    this.pitcher.group.position.set(18.4, 0.24, 0);
    this.pitcher.group.rotation.y = Math.PI;
    this.scene.add(this.stadium.group, this.batter.group, this.pitcher.group);
    this.applyTier(2);
    this.resize();
    this.impact.warm(this.renderer);
    new ResizeObserver(() => this.resize()).observe(host);
  }

  private build(id: StadiumId): Stadium {
    const sharp = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return new Stadium(this.prop, sharp, STADIUM[id]);
  }
  /** Sends the ball another way. Only between hits. */
  route(places: Biome[]): void {
    if (places.every((b, i) => b === ROUTE[i])) return;
    setRoute(places);
    this.world.travel(homeSkin(this.stadium.def.id));
  }
  /** Moves home plate to another ballpark. Does nothing if it is already there. */
  visit(id: StadiumId): void {
    if (id === this.stadium.def.id) return;
    this.stadium.dispose();
    this.stadium = this.build(id);
    this.scene.add(this.stadium.group);
    this.world.travel(homeSkin(id));
  }

  setQuality(q: Settings["quality"]): void {
    this.setting = q;
    this.applyTier(q === "low" ? 0 : q === "medium" ? 2 : q === "high" ? 3 : 2);
  }

  private applyTier(t: number): void {
    this.tier = t;
    const s = TIERS[t];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.dpr));
    const on = s.shadow > 0;
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m)) m.needsUpdate = true;
      });
    }
    if (on && this.world.sun.shadow.mapSize.x !== s.shadow) {
      this.world.sun.shadow.mapSize.setScalar(s.shadow);
      this.world.sun.shadow.map?.dispose();
      this.world.sun.shadow.map = null;
    }
    this.world.setDensity(s.density);
    this.fx.scale = s.fx;
    this.resize();
  }

  /** Auto quality: step down quickly when frames run long, back up slowly when there is headroom. */
  private adapt(ms: number): void {
    this.frameMs += (Math.min(ms, 100) - this.frameMs) * 0.05;
    if (this.setting !== "auto") return;
    this.slow = this.frameMs > 21 ? this.slow + ms : 0;
    this.quick = this.frameMs < 17.4 ? this.quick + ms : 0;
    if (this.slow > 1500 && this.tier > 0) {
      this.applyTier(this.tier - 1);
      this.slow = 0;
      this.quick = -60_000;
    } else if (this.quick > 9000 && this.tier < 3) {
      this.applyTier(this.tier + 1);
      this.quick = 0;
    }
  }
  get fps(): number {
    return 1000 / this.frameMs;
  }

  resize(): void {
    const w = this.host.clientWidth || 390;
    const h = this.host.clientHeight || 844;
    this.renderer.setSize(w, h);
    this.rig.camera.aspect = w / h;
    this.rig.camera.updateProjectionMatrix();
    this.fx?.setPixelScale(h * this.renderer.getPixelRatio());
  }

  /** Takes card and shop ids, never the ids of single copies: see `outfit()`. */
  dress(equipped: Record<string, string>): void {
    this.batter.dress(equipped as never);
    this.pitcher.dress({ ...STARTERS, uniform: this.stadium.def.pitcher });
    const trail = GEAR[equipped.trail].look;
    this.hitLook = GEAR[equipped.impact].look;
    this.ball.dress(equipped.ball, GEAR[equipped.ball].look);
    this.trailLook =
      trail.kind === "ball" ? { main: this.ball.trail, accent: this.ball.trail } : trail;
  }

  render(ms: number, time: number, focusX: number, focusY: number): void {
    uTime.value = time;
    this.adapt(ms);
    this.focus.set(focusX + 14, focusY, 0);
    const { tint } = this.world;
    const sky = this.event && EVENT[this.event].sky;
    if (sky) Object.assign(tint, { top: sky.top, horizon: sky.horizon, light: sky.light });
    tint.amount += ((sky ? sky.mix : 0) - tint.amount) * Math.min(1, ms / 500);
    this.fx.event = this.rig.reduced ? null : this.event;
    this.world.update(this.rig.camera.position.x + 6, this.rig.camera, this.focus);
    const near = focusX < 190;
    this.stadium.group.visible = near;
    this.batter.group.visible = this.pitcher.group.visible = focusX < 60;
    if (this.impact.shot)
      this.impact.render(this.renderer, this.scene, this.batter, this.ball.group, this.rig.camera);
    else this.renderer.render(this.scene, this.rig.camera);
    if (this.queue.length) this.shoot(this.queue.shift()!);
  }

  // -------------------------------------------------------------- shop photos

  /**
   * Paints a photo of the item's real 3D model onto `to`, now or as soon as it has been taken.
   * Each model is photographed once, one per frame.
   */
  photo(id: string, to: HTMLCanvasElement): void {
    to.width = to.height = SHOT;
    const done = this.thumbs.get(id);
    if (done) {
      to.getContext("2d")!.drawImage(done, 0, 0);
      return;
    }
    const line = this.waiting.get(id);
    if (line) line.push(to);
    else {
      this.waiting.set(id, [to]);
      this.queue.push(id);
    }
  }

  private shoot(id: string): void {
    if (!this.studio) {
      const scene = new THREE.Scene();
      const key = new THREE.DirectionalLight(0xfff4e0, 2.9);
      key.position.set(2, 4, 5);
      scene.add(key, new THREE.HemisphereLight(0xffffff, 0xaab4d0, 1.7));
      const doll = new Character("SLUGGER", "7");
      scene.add(doll.group);
      this.studio = {
        scene,
        doll,
        cam: new THREE.PerspectiveCamera(30, 1, 0.01, 50),
        target: new THREE.WebGLRenderTarget(SHOT, SHOT, {
          samples: 4,
          type: THREE.UnsignedByteType,
        }),
      };
    }
    const { scene, cam, target, doll } = this.studio;
    const item = GEAR[id];
    const temp = new THREE.Group();
    scene.add(temp);
    doll.group.visible = item.slot !== "bat" && item.slot !== "ball";
    cam.up.set(0, 1, 0);
    if (item.slot === "bat") {
      const b = makeBat(item.look);
      b.position.y = -0.48;
      const pivot = new THREE.Group();
      pivot.add(b);
      pivot.rotation.z = -0.72;
      temp.add(pivot);
      cam.position.set(0, 0, 1.85);
      cam.lookAt(0, 0, 0);
    } else if (item.slot === "ball") {
      const b = makeBall(item.look);
      b.rotation.set(0.5, 0.4, 0.3);
      temp.add(b);
      cam.position.set(0, 0, item.look.kind ? 6.4 : 5.4);
      cam.lookAt(0, 0, 0);
    } else {
      doll.dress({ ...STARTERS, [item.slot]: id });
      const cape = item.look.kind === "cape" || item.look.kind === "wings";
      const head = ["accessory", "helmet", "flair"].includes(item.slot);
      doll.pose(
        {
          hip: [0, 0.74, 0],
          hipYaw: 90,
          chestYaw: 90,
          lean: 4,
          headYaw: 90,
          headPitch: 0,
          rh: [0.2, -0.06, 0.4],
          lh: [-0.16, -0.08, 0.4],
          rf: [-0.17, 0, 0],
          lf: [0.17, 0, 0.06],
          bat: [150, 70],
        },
        0.4,
      );
      const [px, py, pz, ty] =
        item.slot === "gloves"
          ? [0.5, 1.2, 1.7, 1.02]
          : item.slot === "cleats"
            ? [0.9, 0.55, 1.6, 0.12]
            : cape
              ? [1, 1.4, -3.5, 1.05]
              : head
                ? [0.55, 1.62, 2.1, 1.55]
                : [0.65, 1.25, 4.3, 0.98];
      cam.position.set(px, py, pz);
      cam.lookAt(0, ty, item.slot === "gloves" ? 0.3 : 0);
    }
    const r = this.renderer;
    const shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(target);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, cam);
    const px = new Uint8Array(SHOT * SHOT * 4);
    r.readRenderTargetPixels(target, 0, 0, SHOT, SHOT, px);
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 1);
    r.shadowMap.autoUpdate = shadows;
    scene.remove(temp);
    const cv = document.createElement("canvas");
    cv.width = cv.height = SHOT;
    this.thumbs.set(id, cv);
    const g = cv.getContext("2d")!;
    const img = g.createImageData(SHOT, SHOT);
    for (let y = 0; y < SHOT; y++)
      for (let x = 0; x < SHOT; x++) {
        const s = ((SHOT - 1 - y) * SHOT + x) * 4;
        const d = (y * SHOT + x) * 4;
        const a = px[s + 3];
        for (let k = 0; k < 3; k++)
          img.data[d + k] = SRGB[a ? Math.min(255, Math.round((px[s + k] * 255) / a)) : 0];
        img.data[d + 3] = a;
      }
    g.putImageData(img, 0, 0);
    for (const to of this.waiting.get(id) ?? []) to.getContext("2d")!.drawImage(cv, 0, 0);
    this.waiting.delete(id);
  }
}
/** Photo size in pixels. */
const SHOT = 256;
/** Render targets hold linear light. Canvases want sRGB. */
const SRGB = Uint8Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
});
