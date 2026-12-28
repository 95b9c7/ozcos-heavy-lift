import * as THREE from "three";
import { type Biome, ROUTE } from "../config/biomes";
import { clamp, lerp, noise2, smooth } from "../core/math";
import { Rng, hash2 } from "../core/rng";
import { BIOME_START, biomeIndexAt, biomeMix } from "../sim/distance";
import { CHUNK } from "../sim/flight";
import { groundY } from "../sim/terrain";
import { uTime } from "./materials";
import { LANDMARKS, PROPS } from "./models";
import { InstancePool } from "./pool";

const BEHIND = 1;
const AHEAD = 11;
const SEG_X = 8;
const HALF = [0, 3, 6, 9, 12, 16, 22, 30, 42, 58, 80, 110, 150, 200, 270, 360, 480];
const ZS = [
  ...HALF.slice(1)
    .reverse()
    .map((z) => -z),
  ...HALF,
];

const ca = new THREE.Color();
const cb = new THREE.Color();
const cc = new THREE.Color();
/** Blend a colour picked from two biomes. */
const mixColor = (out: THREE.Color, a: number, b: number, t: number) =>
  out.set(a).lerp(cb.set(b), t);

/** How high the tide is, from -1 to 1, where there is one. */
export const uSwell = { value: 0 };

function makeGroundMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.uniforms.uSwell = uSwell;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uSwell;\nattribute vec4 road;\nattribute vec4 fx;\nvarying vec4 vRoad;\nvarying vec4 vFx;\nvarying vec2 vL;\nvarying vec2 vW;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRoad = road; vFx = fx; transformed.y += ( uSwell - 1.0 ) * fx.w; vL = position.xz; vW = vec2( position.x + mod( modelMatrix[3].x, 1536.0 ), position.z );",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec4 vRoad; varying vec4 vFx; varying vec2 vL; varying vec2 vW;
        float h21( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
        float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float az = abs( vL.y );
        float px = fwidth( vL.y ) + 0.001;
        float px2 = fwidth( vL.x ) + 0.001;
        float near = 1.0 - smoothstep( 0.1, 0.9, max( px, px2 ) );
        // surface grain and mown stripes
        diffuseColor.rgb *= 1.0 + ( vn( vW * 0.9 ) - 0.5 ) * 0.16 * near * ( 1.0 - vFx.x );
        float band = smoothstep( -0.15, 0.15, sin( vL.x * 0.7853982 ) );
        diffuseColor.rgb *= 1.0 + ( band - 0.5 ) * 0.13 * vFx.z;
        // water
        float w1 = vn( vW * vec2( 0.16, 0.3 ) + vec2( uTime * 0.5, uTime * 0.2 ) );
        float w2 = vn( vW * vec2( 0.3, 0.55 ) - vec2( uTime * 0.6, -uTime * 0.3 ) );
        float crest = smoothstep( 0.56, 0.62, w1 * 0.55 + w2 * 0.5 );
        diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * 0.9, vec3( 0.80, 0.97, 1.0 ), crest * 0.75 ), vFx.x * mix( 0.25, 1.0, near ) );
        // road, kerb and lines
        float road = vRoad.a * ( 1.0 - smoothstep( 7.9 - px, 7.9 + px, az ) );
        float walk = vRoad.a * ( 1.0 - smoothstep( 10.8 - px, 10.8 + px, az ) );
        vec3 walkC = mix( vec3( 0.72, 0.68, 0.62 ), vRoad.rgb * 2.2, vFx.y );
        float slab = 1.0 - 0.18 * near * step( 0.93, fract( vL.x / 3.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, walkC * slab, walk );
        diffuseColor.rgb = mix( diffuseColor.rgb, vRoad.rgb * ( 0.94 + 0.12 * vn( vW * 2.3 ) * near ), road );
        float dash = smoothstep( 0.0, 0.03, fract( vL.x / 8.0 ) ) * ( 1.0 - smoothstep( 0.5, 0.53, fract( vL.x / 8.0 ) ) );
        float lines = dash * ( 1.0 - smoothstep( 0.16, 0.16 + px, az ) ) + ( 1.0 - smoothstep( 0.1, 0.1 + px, abs( az - 7.1 ) ) );
        vec3 lineC = mix( vec3( 1.0, 0.94, 0.78 ), vec3( 0.2, 0.95, 1.0 ), vFx.y );
        diffuseColor.rgb = mix( diffuseColor.rgb, lineC, clamp( lines, 0.0, 1.0 ) * road * 0.9 );
        totalEmissiveRadiance += lineC * lines * road * vFx.y;
        // glowing ground grid
        vec2 g = abs( fract( vL / 12.0 ) - 0.5 );
        float grid = ( 1.0 - smoothstep( 0.0, 0.012 + px / 12.0, g.y ) ) + ( 1.0 - smoothstep( 0.0, 0.012 + px2 / 12.0, g.x ) );
        float pulse = 0.55 + 0.45 * sin( vL.x * 0.2618 - uTime * 3.0 );
        totalEmissiveRadiance += mix( vec3( 0.75, 0.3, 1.0 ), vec3( 0.2, 0.9, 1.0 ), pulse ) * grid * pulse * vFx.y * ( 1.0 - walk ) * 0.8 * ( 1.0 - smoothstep( 40.0, 160.0, az ) );
        totalEmissiveRadiance += diffuseColor.rgb * smoothstep( 0.93, 1.0, h21( floor( vL * 1.6 ) ) ) * vFx.y * 0.9 * near;`,
      );
  };
  return m;
}

function makeSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSun: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(1, 0.4, 0.3).normalize() },
      uStars: { value: 0 },
      uNebula: { value: 0 },
      uTime,
    },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uStars, uNebula, uTime; varying vec3 vDir;
      float h31( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float n3( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( h31( i ), h31( i + vec3( 1, 0, 0 ) ), f.x ), mix( h31( i + vec3( 0, 1, 0 ) ), h31( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
          mix( mix( h31( i + vec3( 0, 0, 1 ) ), h31( i + vec3( 1, 0, 1 ) ), f.x ), mix( h31( i + vec3( 0, 1, 1 ) ), h31( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      void main() {
        vec3 d = normalize( vDir );
        float up = clamp( d.y + 0.08, 0.0, 1.0 );
        vec3 col = mix( uHorizon, uTop, pow( smoothstep( 0.0, 0.75, up ), 0.7 ) );
        float sd = max( dot( d, uSunDir ), 0.0 );
        col += uSun * ( pow( sd, 12.0 ) * 0.16 + smoothstep( 0.9975, 0.9985, sd ) * 0.9 );
        if ( uNebula > 0.01 ) {
          float a = n3( d * 3.0 + 4.0 ) * 0.6 + n3( d * 7.0 ) * 0.3 + n3( d * 15.0 ) * 0.12;
          float b = n3( d * 2.4 + 19.0 ) * 0.7 + n3( d * 9.0 + 3.0 ) * 0.3;
          col += ( vec3( 0.85, 0.2, 0.75 ) * smoothstep( 0.46, 0.8, a ) + vec3( 0.1, 0.5, 0.95 ) * smoothstep( 0.5, 0.85, b ) ) * uNebula * 0.75;
        }
        if ( uStars > 0.01 ) {
          vec3 p = d * 95.0; vec3 c = floor( p ); float r = h31( c );
          float s = smoothstep( 0.965, 1.0, r ) * smoothstep( 0.42, 0.06, length( fract( p ) - 0.5 ) );
          col += vec3( 1.0, 0.97, 0.92 ) * s * uStars * ( 1.1 + 0.6 * sin( uTime * 2.0 + r * 400.0 ) ) * smoothstep( -0.05, 0.25, d.y );
        }
        gl_FragColor = vec4( col, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

interface PlanetSpec {
  biomes: Record<string, [dx: number, dy: number, dz: number, size: number]>;
  a: number;
  b: number;
  c: number;
  bands: number;
  ring?: number;
}
/** Bodies in the sky, placed by direction from the camera for each environment that shows them. */
const PLANETS: PlanetSpec[] = [
  {
    a: 0x2a7fe0,
    b: 0x49b06a,
    c: 0xffffff,
    bands: 0,
    biomes: {
      space: [1, 0.1, -0.36, 260],
      moon: [1, 0.36, 0.2, 90],
      "home-lunar": [1, 0.42, 0.3, 120],
    },
  },
  {
    a: 0xffb36a,
    b: 0xff7f7a,
    c: 0xfff0c8,
    bands: 1,
    ring: 0xffe0b0,
    biomes: { alien: [1, 0.34, 0.16, 120] },
  },
  {
    a: 0x9ad8ff,
    b: 0x6a8fe8,
    c: 0xffffff,
    bands: 0,
    biomes: { alien: [1, 0.2, -0.3, 40] },
  },
  // The hole itself: nothing at all, with everything else going round it.
  {
    a: 0x000000,
    b: 0x000000,
    c: 0x000000,
    bands: 1,
    ring: 0xffb060,
    biomes: { horizon: [1, 0.36, -0.1, 170] },
  },
  {
    a: 0x2ad0d8,
    b: 0x6a5af0,
    c: 0xd8fff8,
    bands: 1,
    biomes: { cosmicsea: [1, 0.36, 0.2, 110] },
  },
  {
    a: 0xff6a8a,
    b: 0x7a2fb0,
    c: 0xffe0a0,
    bands: 0,
    biomes: { fractured: [1, 0.34, -0.2, 130] },
  },
  {
    a: 0x7a3fd8,
    b: 0x35d0ff,
    c: 0xffc0f4,
    bands: 1,
    ring: 0x9ff4ff,
    biomes: { interstellar: [1, 0.3, -0.12, 150], "home-cosmic": [1, 0.4, 0.34, 130] },
  },
];

interface ChunkData {
  index: number;
  /** Per prop: 16 matrix floats then rgb. */
  props: Map<string, number[]>;
  mesh: THREE.Mesh;
}

const PAINT = [0xe8452c, 0xf4b52f, 0x2f7fd6, 0xffffff, 0x3f9a63, 0x8a94a4];
const TINTS = [0xffffff, 0xfff0dc, 0xe6f0ff, 0xffe6e0, 0xf0ffe8];
const obj = new THREE.Object3D();

/** Endless ground, scenery, sky and light. Driven only by how far along x the camera is. */
export class World {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight(0xffffff, 2.6);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.5);
  readonly fog = new THREE.Fog(0xffffff, 130, 520);
  density = 1;
  readonly sky = makeSky();
  /** A world event takes over the light, by `amount` from 0 to 1. */
  readonly tint = { top: 0, horizon: 0, light: 0, amount: 0 };
  private readonly chunks = new Map<number, ChunkData>();
  private readonly spare: THREE.Mesh[] = [];
  private readonly ground = makeGroundMaterial();
  private readonly pool: InstancePool;
  private readonly planets: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly rings: (THREE.Mesh | null)[] = [];
  private home: Biome | null = null;
  private readonly index: THREE.BufferAttribute;
  private readonly mix = { a: 0, b: 0, t: 0 };

  constructor(
    scene: THREE.Scene,
    propMaterial: THREE.Material,
    private seed: number,
  ) {
    const idx: number[] = [];
    const W = ZS.length;
    for (let i = 0; i < SEG_X; i++)
      for (let j = 0; j < W - 1; j++) {
        const p = i * W + j;
        idx.push(p, p + 1, p + W, p + 1, p + W + 1, p + W);
      }
    this.index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    this.pool = new InstancePool(
      this.group,
      propMaterial,
      (id) => (PROPS[id] ?? LANDMARKS[id].make)(),
      24,
    );
    scene.add(this.group, this.sky, this.hemi, this.sun, this.sun.target);
    scene.fog = this.fog;
    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -46;
    cam.right = cam.top = 46;
    cam.near = 1;
    cam.far = 260;
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.bias = -0.0006;
    this.makePlanets(scene);
  }

  /** What a stretch looks like: the route's place there, or the home field's own scenery. */
  private land(i: number): Biome {
    // On another world, the first streets are part of it too.
    return this.home && (i === 0 || (i === 1 && this.home.stars === 1)) ? this.home : ROUTE[i];
  }
  /** Changes the scenery. The caller has already set the route. */
  travel(home: Biome | null): void {
    this.home = home;
    this.clear();
  }

  setSeed(seed: number): void {
    if (seed === this.seed) return;
    this.seed = seed;
    this.clear();
  }
  setDensity(d: number): void {
    if (d === this.density) return;
    this.density = d;
    this.clear();
  }
  private clear(): void {
    for (const c of this.chunks.values()) this.retire(c);
    this.chunks.clear();
  }
  private retire(c: ChunkData): void {
    c.mesh.visible = false;
    this.spare.push(c.mesh);
  }

  update(x: number, camera: THREE.Camera, focus: THREE.Vector3): void {
    const here = Math.floor(x / CHUNK);
    let dirty = false;
    for (const [i, c] of this.chunks)
      if (i < here - BEHIND || i > here + AHEAD) {
        this.retire(c);
        this.chunks.delete(i);
        dirty = true;
      }
    // After the first fill, at most two new chunks per frame keeps the cost flat.
    let budget = this.chunks.size < 6 ? 99 : 2;
    for (let i = here - BEHIND; i <= here + AHEAD && budget > 0; i++)
      if (!this.chunks.has(i)) {
        this.chunks.set(i, this.makeChunk(i));
        budget--;
        dirty = true;
      }
    if (dirty) {
      this.pool.begin();
      for (const c of this.chunks.values())
        for (const [id, d] of c.props)
          for (let k = 0; k < d.length; k += 19)
            this.pool.push(id, d, k, d[k + 16], d[k + 17], d[k + 18]);
      this.pool.end();
    }
    this.light(x, camera, focus);
  }

  private light(x: number, camera: THREE.Camera, focus: THREE.Vector3): void {
    const { a: ia, b: ib, t } = biomeMix(x + 20, this.mix);
    const a = this.land(ia);
    const b = this.land(ib);
    const u = this.sky.material.uniforms;
    mixColor(u.uTop.value, a.sky[0], b.sky[0], t);
    mixColor(u.uHorizon.value, a.sky[1], b.sky[1], t);
    mixColor(u.uSun.value, a.sun, b.sun, t);
    u.uStars.value = lerp(a.stars ?? 0, b.stars ?? 0, t);
    u.uNebula.value = lerp(a.nebula ?? 0, b.nebula ?? 0, t);
    this.sun.intensity = lerp(a.light, b.light, t);
    this.hemi.intensity = lerp(a.ambient, b.ambient, t);
    const { home } = this;
    // The home field's own light follows the ball for a while, so night never snaps to day.
    const near = home ? 1 - smooth(70, 620, x) : 0;
    if (home && near > 0) {
      u.uTop.value.lerp(cc.set(home.sky[0]), near);
      u.uHorizon.value.lerp(cc.set(home.sky[1]), near);
      u.uSun.value.lerp(cc.set(home.sun), near);
      u.uStars.value = lerp(u.uStars.value, home.stars ?? 0, near);
      u.uNebula.value = lerp(u.uNebula.value, home.nebula ?? 0, near);
      this.sun.intensity = lerp(this.sun.intensity, home.light, near);
      this.hemi.intensity = lerp(this.hemi.intensity, home.ambient, near);
    }
    if (this.tint.amount > 0.001) {
      const { top, horizon, light, amount } = this.tint;
      u.uTop.value.lerp(cc.set(top), amount);
      u.uHorizon.value.lerp(cc.set(horizon), amount);
      u.uSun.value.lerp(cc.set(light), amount);
    }
    this.fog.color.copy(u.uHorizon.value);
    this.sun.color.copy(u.uSun.value);
    this.hemi.color.copy(u.uTop.value).lerp(cc.set(0xffffff), 0.72);
    mixColor(this.hemi.groundColor, a.ground[1], b.ground[1], t).lerp(cc.set(0xffffff), 0.3);
    this.sun.position.set(focus.x - 46, focus.y + 96, focus.z + 52);
    this.sun.target.position.copy(focus);
    this.sky.position.copy(camera.position);

    PLANETS.forEach((p, i) => {
      const pa = p.biomes[a.id];
      const pb = p.biomes[b.id];
      const mesh = this.planets[i];
      const alpha = (pa ? 1 - t : 0) + (pb ? t : 0);
      mesh.visible = alpha > 0.01;
      const ring = this.rings[i];
      if (ring) ring.visible = mesh.visible;
      if (!mesh.visible) return;
      const va = pa ?? pb!;
      const vb = pb ?? pa!;
      const k = ia === ib ? 0 : t;
      const dir = new THREE.Vector3(
        lerp(va[0], vb[0], k),
        lerp(va[1], vb[1], k),
        lerp(va[2], vb[2], k),
      ).normalize();
      mesh.position.copy(camera.position).addScaledVector(dir, 900);
      mesh.scale.setScalar(lerp(va[3], vb[3], k));
      mesh.material.uniforms.uAlpha.value = Math.min(1, alpha);
      if (ring) {
        ring.position.copy(mesh.position);
        ring.scale.copy(mesh.scale);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.min(1, alpha) * 0.75;
      }
    });
  }

  private makePlanets(scene: THREE.Scene): void {
    for (const p of PLANETS) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uA: { value: new THREE.Color(p.a) },
          uB: { value: new THREE.Color(p.b) },
          uC: { value: new THREE.Color(p.c) },
          uBands: { value: p.bands },
          uAlpha: { value: 1 },
          uTime,
        },
        vertexShader: `varying vec3 vN; varying vec3 vP; void main() { vN = normalize( mat3( modelMatrix ) * normal ); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
        fragmentShader: `uniform vec3 uA, uB, uC; uniform float uBands, uAlpha, uTime; varying vec3 vN; varying vec3 vP;
          float h( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
          float n( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
            return mix( mix( mix( h( i ), h( i + vec3( 1, 0, 0 ) ), f.x ), mix( h( i + vec3( 0, 1, 0 ) ), h( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( h( i + vec3( 0, 0, 1 ) ), h( i + vec3( 1, 0, 1 ) ), f.x ), mix( h( i + vec3( 0, 1, 1 ) ), h( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
          void main() {
            vec3 p = vP; float s = uTime * 0.01; p.xz = mat2( cos( s ), -sin( s ), sin( s ), cos( s ) ) * p.xz;
            float land = smoothstep( 0.5, 0.54, n( p * 2.6 + 3.0 ) * 0.7 + n( p * 6.0 ) * 0.3 );
            float cloud = smoothstep( 0.58, 0.68, n( p * vec3( 3.0, 7.0, 3.0 ) + 9.0 ) * 0.7 + n( p * 11.0 ) * 0.3 );
            vec3 rocky = mix( mix( uA, uB, land ), uC, cloud * 0.85 );
            float y = p.y * 7.0 + n( p * 4.0 ) * 1.4;
            vec3 gas = mix( mix( uA, uB, 0.5 + 0.5 * sin( y ) ), uC, smoothstep( 0.6, 1.0, sin( y * 2.3 + 1.0 ) ) * 0.6 );
            vec3 col = mix( rocky, gas, uBands );
            float l = smoothstep( -0.35, 0.7, dot( vN, normalize( vec3( -0.5, 0.7, 0.55 ) ) ) );
            float rim = pow( 1.0 - max( dot( vN, normalize( vec3( -1.0, 0.0, 0.0 ) ) ), 0.0 ), 3.0 );
            col = col * mix( 0.22, 1.12, l ) + uA * rim * 0.5 * l;
            gl_FragColor = vec4( col, uAlpha );
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
      mesh.renderOrder = -9;
      mesh.frustumCulled = false;
      mesh.rotation.z = 0.35;
      scene.add(mesh);
      this.planets.push(mesh);
      let ring: THREE.Mesh | null = null;
      if (p.ring) {
        ring = new THREE.Mesh(
          new THREE.RingGeometry(1.35, 2.1, 64),
          new THREE.MeshBasicMaterial({
            color: p.ring,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false,
          }),
        );
        ring.rotation.set(1.25, 0.35, 0);
        ring.renderOrder = -8;
        ring.frustumCulled = false;
        scene.add(ring);
      }
      this.rings.push(ring);
    }
  }

  // ------------------------------------------------------------------ chunks

  private makeChunk(i: number): ChunkData {
    let mesh = this.spare.pop();
    const n = (SEG_X + 1) * ZS.length;
    if (!mesh) {
      const g = new THREE.BufferGeometry();
      for (const [name, size] of [
        ["position", 3],
        ["normal", 3],
        ["color", 3],
        ["road", 4],
        ["fx", 4],
      ] as const)
        g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size));
      g.setIndex(this.index);
      (g.attributes.normal.array as Float32Array).forEach(
        (_, k, arr) => (arr[k] = k % 3 === 1 ? 1 : 0),
      );
      mesh = new THREE.Mesh(g, this.ground);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    mesh.visible = true;
    const x0 = i * CHUNK;
    mesh.position.x = x0;
    const at = mesh.geometry.attributes;
    let v = 0;
    const mix = { a: 0, b: 0, t: 0 };
    for (let s = 0; s <= SEG_X; s++) {
      const x = x0 + (s * CHUNK) / SEG_X;
      biomeMix(Math.max(0, x), mix);
      const a = this.land(mix.a);
      const b = this.land(mix.b);
      const t = mix.t;
      const f = (k: "water" | "glow" | "stripes") => lerp(a[k] ?? 0, b[k] ?? 0, t);
      const ra = roadColor(a);
      const rb = roadColor(b);
      cc.set(ra).lerp(cb.set(rb), t);
      const road = x < 108 ? 0 : lerp(a.road ?? 0, b.road ?? 0, t);
      const [rr, rg, rbl] = [cc.r, cc.g, cc.b];
      for (const z of ZS) {
        const y = groundY(x, z);
        at.position.setXYZ(v, x - x0, y, z);
        const az = Math.abs(z);
        const paint = (bm: Biome, out: THREE.Color) => {
          out
            .set(bm.ground[0])
            .lerp(cb.set(bm.ground[1]), smooth(9, 24, az))
            .lerp(cb.set(bm.ground[2]), smooth(40, 130, az));
          if (bm.edge > 100)
            out.lerp(cb.set(0xffffff), smooth(26, 60, y + (noise2(x * 0.06, z * 0.06) - 0.5) * 40));
          else if (bm.edge > 20) out.lerp(cb.set(bm.ground[2]), smooth(8, 40, y) * 0.8);
          return out;
        };
        paint(a, ca);
        if (t > 0) ca.lerp(paint(b, cc), t);
        const tint = 0.93 + noise2(x * 0.045 + 3, z * 0.045 + 11) * 0.14;
        at.color.setXYZ(v, ca.r * tint, ca.g * tint, ca.b * tint);
        at.road.setXYZW(v, rr, rg, rbl, road);
        at.fx.setXYZW(
          v,
          f("water"),
          f("glow"),
          f("stripes") * (az < 200 ? 1 : 0),
          lerp(waves(a), waves(b), t),
        );
        v++;
      }
    }
    for (const k of ["position", "color", "road", "fx"]) at[k].needsUpdate = true;
    return { index: i, props: i < 0 ? new Map() : this.populate(i), mesh };
  }

  private populate(i: number): Map<string, number[]> {
    const out = new Map<string, number[]>();
    const rng = new Rng(hash2(this.seed * 7919 + 17, i));
    const x0 = i * CHUNK;
    const put = (
      id: string,
      x: number,
      y: number,
      z: number,
      ry: number,
      s: number,
      color: number,
    ) => {
      obj.position.set(x, y, z);
      obj.rotation.set(0, ry, 0);
      obj.scale.setScalar(s);
      obj.updateMatrix();
      let list = out.get(id);
      if (!list) out.set(id, (list = []));
      ca.set(color);
      for (const e of obj.matrix.elements) list.push(e);
      list.push(ca.r, ca.g, ca.b);
    };
    const mix = biomeMix(x0 + CHUNK / 2, { a: 0, b: 0, t: 0 });
    const taken: [number, number, number][] = [];
    const landmarkHere = this.landmarks(x0, put, taken);
    for (const [idx, weight] of mix.a === mix.b
      ? [[mix.a, 1]]
      : [
          [mix.a, 1 - mix.t],
          [mix.b, mix.t],
        ]) {
      const b = this.land(idx);
      for (const [id, per, z0, z1, s0, s1] of b.props) {
        const expect = per * weight * (z0 > 45 ? this.density : 0.5 + this.density * 0.5);
        for (const side of [-1, 1]) {
          let n = Math.floor(expect) + (rng.chance(expect % 1) ? 1 : 0);
          const slot = CHUNK / Math.max(1, n);
          for (let k = 0; n > 0; n--, k++) {
            const row = z1 - z0 < 12;
            const x =
              x0 + (row ? (k + 0.5) * slot + rng.range(-0.18, 0.18) * slot : rng.range(0, CHUNK));
            const z = side * lerp(z0, z1, rng.next() ** 1.3);
            const s = rng.range(s0, s1);
            const big = BIG.has(id) ? 7 * s : 0;
            if (x < 100 && (x - 0) ** 2 + z * z < 100 * 100 && Math.abs(z) < x + 40) continue;
            // A bigger ballpark needs the ground behind its fence.
            if (this.home && x < 142 && Math.abs(z) < 72) continue;
            if (landmarkHere && Math.abs(z) > 12 && Math.abs(z) < 40 && side > 0 && big) continue;
            if (
              big &&
              taken.some(
                ([tx, tz, tr]) =>
                  Math.abs(tx - x) < tr + big * 0.8 && Math.abs(tz - z) < tr + big * 0.8,
              )
            )
              continue;
            if (big) taken.push([x, z, big]);
            const y = groundY(x, z) - (b.edge > 5 ? 0.35 : 0);
            const faces = BIG.has(id) || FACING.has(id);
            const ry = faces
              ? (side > 0 ? 0 : Math.PI) +
                (id === "billboard" || id === "hoverSign" ? side * 0.9 : 0)
              : rng.range(0, Math.PI * 2);
            const color = id === "parked" ? rng.pick(PAINT) : rng.pick(TINTS);
            put(id, x, y, z, id === "parked" ? (side > 0 ? 0 : Math.PI) : ry, s, color);
          }
        }
      }
      // High clouds, while there is still weather.
      if (!b.stars && !(this.home?.stars && x0 < 700) && rng.chance(0.75 * weight)) {
        const side = rng.pick([-1, 1]);
        put(
          "cloudPuff",
          x0 + rng.range(0, CHUNK),
          rng.range(62, 135),
          side * rng.range(26, 190),
          rng.range(0, 6),
          rng.range(1.6, 4.4),
          0xffffff,
        );
      }
    }
    return out;
  }

  private landmarks(
    x0: number,
    put: (id: string, x: number, y: number, z: number, ry: number, s: number, c: number) => void,
    taken: [number, number, number][],
  ): boolean {
    let here = false;
    ROUTE.forEach((b, i) => {
      if (!b.landmark || (i === 1 && this.home?.stars === 1)) return;
      const l = LANDMARKS[b.landmark];
      const first = BIOME_START[i] + Math.min(b.len, 1100) * 0.55;
      const n = l.every ? Math.max(0, Math.floor((x0 - first) / l.every) + 1) : 0;
      const x = first + n * l.every;
      if (x < x0 || x >= x0 + CHUNK || (i + 1 < ROUTE.length && x >= BIOME_START[i + 1])) return;
      here = true;
      const y = l.z === 0 ? groundY(x, 0) : groundY(x, l.z);
      put(b.landmark, x, y, l.z, 0, 1, 0xffffff);
      if (l.z) taken.push([x, l.z, 18]);
    });
    return here;
  }

  biomeAt(x: number): Biome {
    return this.land(biomeIndexAt(x));
  }
}
/** Only one sea rises and falls. */
const waves = (b: Biome) => (b.rule === "swell" ? 1 : 0);
const roadColor = (b: Biome) =>
  b.id === "future" || b.id === "neonhood" ? 0x15163a : b.id === "highway" ? 0x565a63 : 0x4d525e;
const BIG = new Set([
  "houseA",
  "houseB",
  "houseC",
  "shopA",
  "shopB",
  "shopC",
  "block",
  "towerA",
  "towerB",
  "towerC",
  "barn",
  "silo",
  "chalet",
  "mesa",
  "neonA",
  "neonB",
  "dome",
  "island",
  "liner",
  "skyIsle",
  "moonBase",
  "hive",
  "crater",
  "neonHouse",
  "frozenTower",
  "ruinTower",
  "gearTower",
  "marbleTemple",
  "lavaCone",
]);
const FACING = new Set([
  "lamp",
  "bench",
  "picket",
  "billboard",
  "hoverSign",
  "neonLamp",
  "eyeStalk",
  "windTurbine",
  "cabinet",
  "bigGear",
  "branchSpan",
  "solarPanel",
]);
export const clampAltitude = (y: number) => clamp(y, 0, 400);
