import * as THREE from "three";
import { type Batter, INK } from "./character";

export type ShotId = "invert" | "smash" | "glare" | "grin" | "smear" | "hero" | "sun" | "lines";
export interface Cut {
  id: ShotId;
  /** Seconds on screen. */
  hold: number;
  /** Mostly light or mostly dark. Keeps the flash count honest (see the test). */
  light: boolean;
}

/**
 * Critical-hit cut-ins. Full-screen light/dark swings can trigger seizures, so a sequence never
 * makes more than three in a second: the dark shots run together and the light ones are kept apart.
 */
export const CUTS: Record<"full" | "quick", Cut[]> = {
  full: [
    { id: "invert", hold: 0.09, light: false },
    { id: "smash", hold: 0.13, light: true },
    { id: "glare", hold: 0.1, light: false },
    { id: "grin", hold: 0.1, light: false },
    { id: "smear", hold: 0.07, light: false },
    { id: "hero", hold: 0.13, light: false },
    { id: "sun", hold: 0.1, light: false },
    { id: "lines", hold: 0.09, light: true },
  ],
  quick: [
    { id: "smash", hold: 0.1, light: true },
    { id: "glare", hold: 0.08, light: false },
    { id: "hero", hold: 0.1, light: false },
    { id: "lines", hold: 0.08, light: true },
  ],
};
export const cutLength = (c: Cut[]) => c.reduce((s, p) => s + p.hold, 0);

/** How one shot is inked. Lengths are in screen widths. */
interface Style {
  ink: number;
  paper: number;
  accent: number;
  /** 1 for a black background, 0 for white. */
  dark: number;
  /** Shade above which the model is left as paper. */
  cut: number;
  /** How far the dry brush drags every edge away from the impact. */
  drag: number;
  /** Bristle marks where light meets shadow. */
  rough: number;
  line: number;
  /** 0..1, how much of the background the speed strokes fill. */
  rays: number;
  glow?: number;
  smear?: number;
  hatch?: number;
  splash?: number;
  /** Radius of the white burst behind the impact. */
  burst?: number;
}
const BLACK = 0x07070c;
const WHITE = 0xf7f5f0;
const RED = 0xff1f2e;
const base = { ink: BLACK, paper: WHITE, accent: RED };
const STYLE: Record<ShotId, Style> = {
  invert: {
    ...base,
    dark: 1,
    cut: 0.62,
    drag: 0.05,
    rough: 0.5,
    line: 0.005,
    rays: 0.5,
    burst: 0.1,
  },
  smash: {
    ...base,
    accent: 0xf5821f,
    dark: 0,
    cut: 0.5,
    drag: 0.07,
    rough: 0.55,
    line: 0.009,
    rays: 0.55,
    splash: 1,
  },
  glare: { ...base, dark: 1, cut: 0.6, drag: 0.045, rough: 0.5, line: 0.007, rays: 0.55 },
  grin: {
    ...base,
    paper: 0xfff0dc,
    dark: 1,
    cut: 0.64,
    drag: 0.06,
    rough: 0.6,
    line: 0.008,
    rays: 0.3,
    glow: 1,
  },
  smear: {
    ...base,
    dark: 1,
    cut: 0.62,
    drag: 0.02,
    rough: 0.4,
    line: 0.01,
    rays: 0.3,
    smear: 0.1,
  },
  hero: {
    ...base,
    paper: 0xf3e2b8,
    ink: 0x0a0d18,
    dark: 1,
    cut: 0.5,
    drag: 0.035,
    rough: 0.4,
    line: 0.006,
    rays: 0.36,
  },
  sun: {
    ...base,
    dark: 1,
    cut: 0.55,
    drag: 0.05,
    rough: 0.5,
    line: 0.006,
    rays: 0.62,
    burst: 0.27,
  },
  lines: {
    ...base,
    dark: 0,
    cut: 0.3,
    drag: 0.03,
    rough: 0.2,
    line: 0.005,
    rays: 0.28,
    hatch: 0.34,
  },
};

const FULLSCREEN = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** First pass: what the ink needs to know about the model. Shade, part, distance, coverage. */
const SHEET_VERTEX = /* glsl */ `
varying vec3 vN;
varying vec2 vUv;
varying float vD;
void main() {
  vUv = uv;
  vN = normalize( mat3( modelMatrix ) * normal );
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const SHEET_FRAGMENT = /* glsl */ `
uniform float tone; uniform float part; uniform float cover; uniform float flatTone;
uniform vec3 light; uniform sampler2D map; uniform float hasMap;
varying vec3 vN; varying vec2 vUv; varying float vD;
void main() {
  float lit = dot( normalize( vN ), light ) * 0.5 + 0.5;
  float t = tone;
  if ( hasMap > 0.5 ) t *= mix( 0.3, 1.0, smoothstep( 0.2, 0.8, texture2D( map, vUv ).g ) );
  gl_FragColor = vec4( mix( lit * ( 0.3 + 0.95 * t ), tone, flatTone ), part, vD, cover );
}`;

/** Second pass: redraws that sheet as brush ink, with every stroke pulled away from the impact. */
const INK_FRAGMENT = /* glsl */ `
uniform sampler2D sheet;
uniform vec2 size; uniform vec2 hit; uniform float seed;
uniform vec3 ink; uniform vec3 paper; uniform vec3 accent;
uniform float dark, cut, drag, rough, line, rays, glow, smear, hatch, splash, burst;
varying vec2 vUv;

float h3( vec3 p ) {
  p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yxz + 33.33 );
  return fract( ( p.x + p.y ) * p.z );
}
float n3( vec3 p ) {
  vec3 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
vec4 look( vec2 p ) { return texture2D( sheet, p / size + 0.5 ); }

/** Returns paper (1) or ink (0), and in y whether this is a glowing eye. */
vec2 stroke( vec2 p ) {
  vec2 d = p - hit;
  float r = length( d );
  vec2 dir = d / max( r, 1e-4 );
  // Bristles: fine across the stroke and long along it.
  // A distant focus spreads them out, so pack them tighter to keep the same brush.
  float pack = max( 1.0, length( hit ) * 1.9 );
  float broad = n3( vec3( dir * 13.0 * pack, r * 1.7 + seed ) );
  float fine = n3( vec3( dir * 58.0 * pack, r * 3.1 + seed * 1.7 ) );
  float hair = n3( vec3( dir * 150.0 * pack, r * 5.0 - seed ) );
  vec2 pull = dir * ( ( broad - 0.5 ) * 0.8 + ( fine - 0.5 ) ) * drag;
  // Only the silhouette is torn up. Inside it the drawing stays readable.
  vec2 q = p + pull * 0.16;
  if ( ( look( p + pull ).a < 0.25 ) != ( look( q ).a < 0.25 ) ) q = p + pull;
  if ( smear > 0.0 ) {
    float c = n3( vec3( p.x * 46.0, seed, 0.0 ) ) - 0.5 + ( n3( vec3( p.x * 150.0, seed, 4.0 ) ) - 0.5 ) * 0.5;
    q = p + vec2( 0.0, c * smear );
  }
  vec4 g = look( q );
  float v;
  if ( g.a < 0.25 ) {
    float t = broad * 0.5 + fine * 0.38 + hair * 0.12;
    float reach = smoothstep( 0.12, 0.95, r );
    float on = step( mix( 0.93, 0.8 - rays * 0.52, reach ), t );
    v = dark > 0.5 ? on : 1.0 - on;
    if ( burst > 0.0 && r < burst * ( 0.82 + fine * 0.5 + pow( hair, 5.0 ) * 1.2 ) ) v = 1.0;
  } else {
    float s = g.r + ( fine - 0.5 ) * rough + ( hair - 0.5 ) * rough * 0.6;
    v = step( cut, s );
    if ( hatch > 0.0 && g.r > cut - 0.1 && g.r < cut + hatch )
      v = step( 0.34, abs( fract( ( p.x * 0.8 + p.y ) * 58.0 + broad * 1.4 ) - 0.5 ) * 2.0 * ( 0.45 + ( g.r - cut ) / hatch ) + 0.1 );
  }
  // Contours: heavier and lighter along their length, like a loaded brush running dry.
  float w = line * ( 0.45 + broad * 1.5 );
  float outer = 0.0, inner = 0.0;
  for ( int i = 0; i < 6; i++ ) {
    float a = float( i ) * 1.0472 + 0.3;
    vec4 o = look( q + vec2( cos( a ), sin( a ) ) * w );
    if ( ( o.a < 0.25 ) != ( g.a < 0.25 ) ) outer = 1.0;
    else if ( g.a > 0.25 && ( abs( o.g - g.g ) > 0.004 || abs( o.b - g.b ) > 0.13 ) ) inner = 1.0;
  }
  if ( fine + hair * 0.5 > 0.32 ) {
    if ( outer > 0.5 ) v = dark;
    else if ( inner > 0.5 ) v = g.r < cut - 0.08 ? 1.0 : 0.0;
  }
  return vec2( v, step( 0.9, g.a ) );
}

void main() {
  vec2 px = size / vec2( textureSize( sheet, 0 ) );
  vec2 p = ( vUv - 0.5 ) * size;
  vec2 s = ( stroke( p + px * vec2( 0.25, 0.12 ) ) + stroke( p - px * vec2( 0.25, 0.12 ) ) ) * 0.5;
  // Paper greys a little toward the corners, like a photographed animation cel.
  vec3 sheetTone = paper * ( 1.0 - 0.16 * dot( vUv - 0.5, vUv - 0.5 ) * 2.0 );
  vec3 col = mix( ink, sheetTone, s.x );

  float halo = 0.0, eye = 0.0;
  for ( int i = 0; i < 18; i++ ) {
    float k = ( float( i ) + 0.5 ) / 18.0;
    float a = float( i ) * 2.39996;
    vec2 o = vec2( cos( a ), sin( a ) ) * sqrt( k );
    eye += step( 0.9, look( p + o * 0.034 ).a ) * ( 1.0 - k * 0.8 );
    if ( glow > 0.0 ) {
      vec4 g = look( p + o * 0.075 );
      halo += step( 0.25, g.a ) * smoothstep( cut - 0.12, cut + 0.12, g.r );
    }
  }
  halo /= 18.0;
  // White-hot paper, burning through orange to red at its edges.
  vec3 fire = mix( accent * vec3( 0.75, 0.3, 0.3 ), vec3( 1.0, 0.5, 0.18 ), smoothstep( 0.35, 0.8, halo ) );
  col = mix( col, mix( ink, fire, smoothstep( 0.04, 0.55, halo ) ), glow * ( 1.0 - s.x ) * 0.92 );
  col = mix( col, vec3( 1.0, 0.72, 0.42 ), glow * s.x * ( 1.0 - smoothstep( 0.35, 0.75, halo ) ) );
  col = mix( col, accent, clamp( eye / 5.0, 0.0, 0.9 ) * ( 1.0 - s.y ) );
  col = mix( col, mix( accent, vec3( 1.0, 0.86, 0.8 ), smoothstep( 5.0, 9.5, eye ) ), s.y );

  if ( splash > 0.0 ) {
    // One loaded flick of coloured ink across the point of contact.
    vec2 d = p - hit;
    float r = length( d );
    vec2 dir = d / max( r, 1e-4 );
    float n = n3( vec3( dir * 7.0, seed ) );
    float m = n3( vec3( dir * 26.0, seed + 3.0 ) );
    float blot = step( r, 0.05 + 0.33 * pow( n, 3.5 ) + 0.2 * pow( m, 6.0 ) );
    float hole = step( 0.6, n3( vec3( p * 19.0, seed ) ) );
    vec2 e = mat2( 0.97, 0.24, -0.24, 0.97 ) * d;
    float ring = abs( length( e * vec2( 3.4, 1.0 ) ) - 0.4 );
    float arc = step( ring, 0.03 * smoothstep( -0.45, 0.3, e.y ) * ( 0.4 + m ) ) * step( 0.24, m );
    vec2 cell = floor( p * 17.0 );
    vec2 at = ( cell + 0.2 + 0.6 * vec2( h3( vec3( cell, seed ) ), h3( vec3( cell, seed + 9.0 ) ) ) ) / 17.0;
    float dots = step( 0.86, h3( vec3( cell, seed + 5.0 ) ) ) * step( length( p - at ), 0.011 ) * step( r, 0.55 );
    col = mix( col, accent, max( blot * ( 1.0 - hole ), max( arc, dots ) ) );
  }
  gl_FragColor = vec4( col, 1.0 );
}`;

/**
 * Freezes the real batter at contact and redraws them in brush ink from a run of camera angles.
 * Nothing here is a picture: whatever the player is wearing and swinging is what gets inked.
 */
export class ImpactFrames {
  private cuts: Cut[] = [];
  private t = 0;
  private seed = 1;
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly cam = new THREE.PerspectiveCamera(50, 0.5, 0.02, 60);
  private readonly sheets = new WeakMap<THREE.Material, THREE.ShaderMaterial>();
  private parts = 0;
  private readonly inkPass: THREE.ShaderMaterial;
  private readonly quad = new THREE.Scene();
  private readonly flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly light = new THREE.Vector3(0.6, 0.62, 0.5).normalize();
  private readonly blank = new THREE.Texture();

  constructor() {
    const u = (v: number) => ({ value: v });
    this.inkPass = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN,
      fragmentShader: INK_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        sheet: { value: null },
        size: { value: new THREE.Vector2(1, 2) },
        hit: { value: new THREE.Vector2() },
        seed: u(1),
        ink: { value: new THREE.Color() },
        paper: { value: new THREE.Color() },
        accent: { value: new THREE.Color() },
        ...Object.fromEntries(
          "dark cut drag rough line rays glow smear hatch splash burst"
            .split(" ")
            .map((k) => [k, u(0)]),
        ),
      },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.inkPass);
    m.frustumCulled = false;
    this.quad.add(m);
  }

  /** Compiles the shaders up front, so the first critical hit does not stutter. */
  warm(renderer: THREE.WebGLRenderer): void {
    const m = new THREE.Mesh(
      new THREE.BufferGeometry(),
      this.sheetFor(new THREE.MeshToonMaterial(), ""),
    );
    this.quad.add(m);
    renderer.compile(this.quad, this.flatCam);
    this.quad.remove(m);
  }

  get shot(): Cut | null {
    let t = this.t;
    for (const c of this.cuts) {
      if (t < c.hold) return c;
      t -= c.hold;
    }
    return null;
  }

  start(kind: keyof typeof CUTS): void {
    this.cuts = CUTS[kind];
    this.t = 0;
    this.seed = (this.seed * 1.37 + 3.1) % 53;
  }
  stop(): void {
    this.cuts = [];
  }
  /** Returns false once the last shot has been held. */
  update(dt: number): boolean {
    this.t += dt;
    if (this.shot) return true;
    this.stop();
    return false;
  }

  /** Aims the camera for a shot. All but the first and last ride on the model itself. */
  private aim(
    id: ShotId,
    batter: Batter,
    ball: THREE.Object3D,
    game: THREE.PerspectiveCamera,
  ): void {
    const cam = this.cam;
    const head = batter.head.getWorldPosition(new THREE.Vector3());
    const to = (x: number, y: number, z: number) =>
      batter.head.localToWorld(new THREE.Vector3(x, y, z));
    const b = ball.position;
    cam.up.set(0, 1, 0);
    let roll = 0;
    if (id === "invert" || id === "lines") {
      cam.position.copy(game.position);
      cam.quaternion.copy(game.quaternion);
      // Punch in on the same view the player was just looking at.
      cam.fov = game.fov * (id === "invert" ? 0.7 : 0.72);
      cam.lookAt(b.clone().lerp(head, 0.66));
      return;
    }
    if (id === "smash") {
      cam.position.set(b.x - 0.02, b.y + 0.42, b.z + 0.92);
      cam.lookAt(b.x - 0.1, b.y + 0.04, b.z - 0.3);
      cam.fov = 58;
      roll = 0.3;
    } else if (id === "glare") {
      cam.position.copy(to(0.34, -0.2, 1.4));
      cam.lookAt(to(0, 0.03, 0.1));
      cam.fov = 46;
      roll = 0.14;
    } else if (id === "grin" || id === "smear") {
      cam.position.copy(to(-0.14, -0.2, 0.98));
      cam.lookAt(to(0, -0.03, 0.1));
      cam.fov = id === "grin" ? 44 : 50;
      roll = -0.12;
    } else if (id === "hero") {
      cam.position.set(2.3, 0.18, 0.75);
      cam.lookAt(0.32, 1.0, -0.62);
      cam.fov = 52;
      roll = 0.16;
    } else {
      // The ball fills the sky with the batter behind it.
      cam.position.set(b.x + 1.5, b.y - 0.45, b.z + 0.5);
      cam.lookAt(b.x - 0.3, b.y + 0.02, b.z - 0.52);
      cam.fov = 58;
      roll = -0.1;
    }
    cam.rotateZ(roll);
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    batter: Batter,
    ball: THREE.Object3D,
    game: THREE.PerspectiveCamera,
  ): void {
    const cut = this.shot;
    if (!cut) return;
    const { cam } = this;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!this.target)
      this.target = new THREE.WebGLRenderTarget(size.x, size.y, {
        type: THREE.HalfFloatType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
    this.target.setSize(size.x, size.y);

    // Two drawings per shot, the second pushed in, so the lines boil and the frame lurches.
    let t = this.t;
    for (const c of this.cuts) {
      if (c === cut) break;
      t -= c.hold;
    }
    const beat = t > cut.hold * 0.5 ? 1 : 0;
    this.aim(cut.id, batter, ball, game);
    cam.aspect = size.x / size.y;
    cam.zoom = 1 + beat * 0.09;
    cam.updateProjectionMatrix();

    // Pass 1: the model alone, as data.
    const hidden: THREE.Object3D[] = [];
    const hide = (o: THREE.Object3D) => {
      if (o.visible) hidden.push(o);
      o.visible = false;
    };
    for (const c of scene.children) if (c !== batter.group && c !== ball) hide(c);
    const worn: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    batter.setFury(true);
    const shown = ball.visible;
    const round = ball.scale.x;
    ball.visible = true;
    // The ball flattens against the barrel.
    if (cut.id === "smash") ball.scale.set(round * 0.68, round * 1.16, round * 1.16);
    for (const root of [batter.group, ball])
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const mat = m.material as THREE.Material;
        const back = mat.side === THREE.BackSide;
        if (mat === INK || back || mat.transparent) return hide(m);
        worn.push([m, mat]);
        m.material = this.sheetFor(mat, m.name);
      });
    const { background, fog } = scene;
    const shadows = renderer.shadowMap.autoUpdate;
    scene.background = null;
    scene.fog = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadows;
    scene.background = background;
    scene.fog = fog;
    for (const [m, mat] of worn) m.material = mat;
    for (const o of hidden) o.visible = true;
    batter.setFury(false);
    ball.visible = shown;
    ball.scale.setScalar(round);

    // Pass 2: ink.
    const style = STYLE[cut.id];
    const u = this.inkPass.uniforms;
    const unit = Math.min(size.x, size.y * 0.66);
    u.sheet.value = this.target.texture;
    u.size.value.set(size.x / unit, size.y / unit);
    if (cut.id === "glare" || cut.id === "grin" || cut.id === "smear")
      // Faces are brushed downward, from a point well above the screen.
      u.hit.value.set(0.25, 1.9);
    else {
      const h = ball.getWorldPosition(new THREE.Vector3()).project(cam);
      u.hit.value.set((h.x * size.x) / unit / 2, (h.y * size.y) / unit / 2);
    }
    u.seed.value = this.seed + this.cuts.indexOf(cut) * 7.3 + beat * 2.9;
    for (const k of ["ink", "paper", "accent"] as const)
      (u[k].value as THREE.Color).setHex(style[k], THREE.LinearSRGBColorSpace);
    for (const k of ["dark", "cut", "drag", "rough", "line", "rays"] as const)
      u[k].value = style[k];
    for (const k of ["glow", "smear", "hatch", "splash", "burst"] as const)
      u[k].value = style[k] ?? 0;
    renderer.render(this.quad, this.flatCam);
  }

  private sheetFor(mat: THREE.Material, name: string): THREE.ShaderMaterial {
    const key = mat;
    let s = this.sheets.get(key);
    if (!s) {
      const m = mat as THREE.MeshToonMaterial;
      const c = m.color ?? new THREE.Color(0xffffff);
      const srgb = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      const rgb = c.getRGB({ r: 0, g: 0, b: 0 } as THREE.Color, THREE.SRGBColorSpace);
      const flat = { eye: 1, tooth: 1, gum: 0 }[name];
      s = new THREE.ShaderMaterial({
        vertexShader: SHEET_VERTEX,
        fragmentShader: SHEET_FRAGMENT,
        side: mat.side,
        uniforms: {
          tone: {
            value: flat ?? Math.min(srgb.l + 0.1, 0.3 * rgb.r + 0.59 * rgb.g + 0.11 * rgb.b),
          },
          flatTone: { value: flat === undefined ? 0 : 1 },
          part: { value: ((this.parts++ % 40) + 1) / 41 },
          cover: { value: name === "eye" ? 1 : 0.5 },
          light: { value: this.light },
          map: { value: m.map ?? this.blank },
          hasMap: { value: m.map ? 1 : 0 },
        },
      });
      this.sheets.set(key, s);
    }
    return s;
  }
}
