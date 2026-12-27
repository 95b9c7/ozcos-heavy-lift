import { Rng } from "../core/rng";

type G = CanvasRenderingContext2D;
type PanelId = "stance" | "strike" | "glare" | "grin" | "wide" | "laugh" | "orb" | "sketch";
export interface Cut {
  id: PanelId;
  /** Seconds on screen. */
  hold: number;
  /** Mostly light or mostly dark. Keeps the flash count honest (see the test). */
  light: boolean;
}

/**
 * Critical-hit cut-ins. Full-screen light/dark swings can trigger seizures, so a sequence never
 * makes more than three in a second: the dark panels run together and the light ones are kept apart.
 */
export const CUTS: Record<"full" | "quick", Cut[]> = {
  full: [
    { id: "stance", hold: 0.11, light: false },
    { id: "strike", hold: 0.12, light: true },
    { id: "glare", hold: 0.085, light: false },
    { id: "grin", hold: 0.085, light: false },
    { id: "wide", hold: 0.085, light: false },
    { id: "laugh", hold: 0.1, light: false },
    { id: "orb", hold: 0.11, light: false },
    { id: "sketch", hold: 0.09, light: true },
  ],
  quick: [
    { id: "strike", hold: 0.1, light: true },
    { id: "grin", hold: 0.08, light: false },
    { id: "laugh", hold: 0.09, light: false },
    { id: "sketch", hold: 0.08, light: true },
  ],
};
export const cutLength = (c: Cut[]) => c.reduce((s, p) => s + p.hold, 0);

const INK = "#090a10";
const PAPER = "#f6f4ee";
const MINT = "#9ed8c6";
const DEEP = "#2f6f66";
const PLUM = "#7b3a55";
const PINK = "#f2a8bf";
const RED = "#ff2136";
const TAU = Math.PI * 2;

/** Draws and times the panels on one canvas laid over the 3D view. */
export class ImpactFrames {
  private readonly canvas = document.createElement("canvas");
  private readonly g = this.canvas.getContext("2d")!;
  private cuts: Cut[] = [];
  private t = 0;
  private drawn = "";
  private seed = 1;

  constructor(private readonly host: HTMLElement) {
    this.canvas.className = "impact";
    this.canvas.hidden = true;
    host.append(this.canvas);
  }

  get active(): boolean {
    return this.cuts.length > 0;
  }
  /** The first panel lets the inked 3D batter show through. */
  get panel(): PanelId | null {
    let t = this.t;
    for (const c of this.cuts) {
      if (t < c.hold) return c.id;
      t -= c.hold;
    }
    return null;
  }

  start(kind: keyof typeof CUTS): void {
    this.cuts = CUTS[kind];
    this.t = 0;
    this.drawn = "";
    this.seed = (this.seed * 48271 + 11) % 2147483647;
    const w = this.host.clientWidth || 390;
    const h = this.host.clientHeight || 844;
    const k = Math.min(window.devicePixelRatio || 1, 2, 1100 / w);
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    this.canvas.hidden = false;
    this.draw();
  }

  stop(): void {
    this.cuts = [];
    this.canvas.hidden = true;
  }

  /** Returns false once the last panel has been held. */
  update(dt: number): boolean {
    this.t += dt;
    if (!this.panel) {
      this.stop();
      return false;
    }
    this.draw();
    return true;
  }

  private draw(): void {
    // Every panel is redrawn once while held, so its lines boil like hand-inked animation.
    let t = this.t;
    let i = 0;
    while (i < this.cuts.length && t >= this.cuts[i].hold) t -= this.cuts[i++].hold;
    const cut = this.cuts[i];
    if (!cut) return;
    const beat = t > cut.hold * 0.5 ? 1 : 0;
    const key = `${i}.${beat}`;
    if (key === this.drawn) return;
    this.drawn = key;
    paint(this.g, cut.id, beat, new Rng(this.seed + i * 977 + beat * 131));
  }
}

/** Draws one panel to fill the canvas. `beat` pushes in slightly on the second drawing. */
export function paint(g: G, id: PanelId, beat: number, r: Rng): void {
  const { width: W, height: H } = g.canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  const u = Math.min(W, H * 0.66);
  const zoom = 1 + beat * 0.06;
  g.translate(W / 2, H / 2);
  g.scale(u * zoom, u * zoom);
  // From here the origin is the centre of the screen and 1 is about one screen width.
  const ex = W / u / 2;
  const ey = H / u / 2;
  g.lineCap = g.lineJoin = "round";
  if (id === "stance") stance(g, r, ex, ey);
  else if (id === "strike") strike(g, r, ex, ey);
  else if (id === "orb") orb(g, r, ex, ey, true);
  else if (id === "sketch") orb(g, r, ex, ey, false);
  else {
    fill(g, INK, ex, ey);
    const [size, y, open, tilt] = {
      glare: [0.3, -0.02, 0, -0.1],
      grin: [0.46, -0.16, 0.05, 0.07],
      wide: [0.68, -0.34, 0.1, -0.05],
      laugh: [0.6, -0.27, 1, 0.1],
    }[id];
    mane(g, r, size, y, ex, ey);
    face(g, r, size, y, open, tilt);
  }
}

const fill = (g: G, c: string, ex: number, ey: number) => {
  g.fillStyle = c;
  g.fillRect(-ex, -ey, ex * 2, ey * 2);
};

/** A brush stroke along a curve: swells and tapers, with a slightly shaky edge. */
function brush(
  g: G,
  r: Rng,
  color: string,
  w: number,
  [x0, y0, cx, cy, x1, y1]: [number, number, number, number, number, number],
  shape: "both" | "in" | "out" = "both",
): void {
  const n = 12;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) ** 2;
    const b = 2 * t * (1 - t);
    const c = t * t;
    const x = a * x0 + b * cx + c * x1;
    const y = a * y0 + b * cy + c * y1;
    const dx = (1 - t) * (cx - x0) + t * (x1 - cx);
    const dy = (1 - t) * (cy - y0) + t * (y1 - cy);
    const d = Math.hypot(dx, dy) || 1;
    const p = shape === "both" ? Math.sin(Math.PI * t) ** 0.7 : shape === "in" ? t : 1 - t;
    const h = (w / 2) * p * r.range(0.8, 1.15);
    left.push([x - (dy / d) * h, y + (dx / d) * h]);
    right.push([x + (dy / d) * h, y - (dx / d) * h]);
  }
  g.fillStyle = color;
  g.beginPath();
  for (const [x, y] of left) g.lineTo(x, y);
  for (const [x, y] of right.reverse()) g.lineTo(x, y);
  g.closePath();
  g.fill();
}

function star(g: G, x: number, y: number, size: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const d = i % 2 ? size * 0.12 : size;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fill();
}

/** Glints over the inked 3D batter, which is drawn by the engine underneath. */
function stance(g: G, r: Rng, ex: number, ey: number): void {
  // Where the engine's ink camera sees bat meet ball.
  const x = -0.34;
  const y = -0.065;
  g.fillStyle = PINK;
  for (const [cx, cy, w] of [
    [x, y, 0.012],
    [0.2, -0.5, 0.005],
    [0.4, 0.42, 0.004],
  ]) {
    g.fillRect(-ex, cy - w / 2, ex * 2, w);
    g.fillRect(cx - w / 2, -ey, w, ey * 2);
  }
  star(g, x, y, 0.27, PAPER);
  star(g, x, y, 0.15, RED);
  for (let i = 0; i < 7; i++)
    star(g, r.range(-ex, ex), r.range(-ey * 0.85, -ey * 0.1), r.range(0.025, 0.06), PINK);
  for (let i = 0; i < 16; i++) {
    const a = r.range(0, TAU);
    const d = r.range(0.24, 0.32);
    const e = d + r.range(0.1, 0.5);
    const c = [Math.cos(a), Math.sin(a)];
    brush(
      g,
      r,
      MINT,
      0.012,
      [x + c[0] * d, y + c[1] * d, x + c[0] * d, y + c[1] * d, x + c[0] * e, y + c[1] * e],
      "out",
    );
  }
}

/** The barrel splitting the ball. */
function strike(g: G, r: Rng, ex: number, ey: number): void {
  fill(g, MINT, ex, ey);
  const px = 0.06;
  const py = -0.08;
  // Ink rushing in from the edges.
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU + r.range(-0.05, 0.05);
    const far = ex + ey;
    const near = r.range(0.46, 0.8);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const bend = r.range(-0.12, 0.12);
    brush(
      g,
      r,
      i % 5 === 0 ? PLUM : i % 3 === 0 ? PAPER : INK,
      r.range(0.05, 0.2),
      [
        px + c * near,
        py + s * near,
        px + c * (near + 0.4) - s * bend,
        py + s * (near + 0.4) + c * bend,
        px + c * far,
        py + s * far,
      ],
      "in",
    );
  }
  const burst = (n: number, lo: number, hi: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU;
      const d = i % 2 ? lo * r.range(0.85, 1.1) : hi * r.range(0.72, 1.15);
      g.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d);
    }
    g.closePath();
    g.fill();
  };
  burst(17, 0.36, 0.62, INK);
  burst(17, 0.31, 0.52, PAPER);
  burst(13, 0.2, 0.36, RED);

  // Along the bat is +x here, and the ball flattens against +y's opposite face.
  g.save();
  g.translate(px, py);
  g.rotate(-0.62);
  const bat = (grow: number) => {
    g.beginPath();
    g.moveTo(-1.7, 0.16 - grow);
    g.lineTo(-0.7, 0.11 - grow);
    g.quadraticCurveTo(-0.2, 0.05 - grow, 0.2, 0.05 - grow);
    g.quadraticCurveTo(0.42, 0.06 - grow, 0.43 + grow, 0.19);
    g.quadraticCurveTo(0.42, 0.33 + grow, 0.2, 0.34 + grow);
    g.quadraticCurveTo(-0.2, 0.34 + grow, -0.7, 0.27 + grow);
    g.lineTo(-1.7, 0.22 + grow);
    g.closePath();
  };
  g.fillStyle = PAPER;
  bat(0.022);
  g.fill();
  g.fillStyle = INK;
  bat(0);
  g.fill();
  for (let i = 0; i < 8; i++) {
    const y = 0.1 + i * 0.028;
    const x = r.range(-1.2, -0.3);
    brush(g, r, i % 3 ? PAPER : MINT, 0.008, [x, y, x + 0.2, y + 0.01, x + r.range(0.3, 0.7), y]);
  }
  // The ball, squashed flat where it meets the wood.
  const ball = (k: number) => {
    g.beginPath();
    g.moveTo(-0.235 * k, 0.045);
    g.bezierCurveTo(-0.32 * k, -0.2 * k, -0.14 * k, -0.3 * k, 0, -0.3 * k);
    g.bezierCurveTo(0.14 * k, -0.3 * k, 0.32 * k, -0.2 * k, 0.235 * k, 0.045);
    g.closePath();
  };
  g.fillStyle = INK;
  ball(1.09);
  g.fill();
  g.fillStyle = PAPER;
  ball(1);
  g.fill();
  g.save();
  ball(1);
  g.clip();
  for (const s of [-1, 1]) {
    g.strokeStyle = RED;
    g.lineWidth = 0.013;
    g.beginPath();
    g.ellipse(s * 0.27, -0.1, 0.17, 0.22, 0, 0, TAU);
    g.stroke();
    for (let i = -5; i <= 5; i++) {
      const a = (s > 0 ? Math.PI : 0) + i * 0.24;
      const x = s * 0.27 + Math.cos(a) * 0.17;
      const y = -0.1 + Math.sin(a) * 0.22;
      g.beginPath();
      g.moveTo(x - 0.02, y - 0.014);
      g.lineTo(x + 0.02, y + 0.004);
      g.stroke();
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = -0.24 + i * 0.044;
    brush(g, r, INK, 0.012, [x, 0.05, x, 0, x + 0.01, -r.range(0.03, 0.1)], "out");
  }
  g.restore();
  // Cracks running through the barrel.
  for (const s of [-1, -0.3, 0.45, 1]) {
    let x = s * 0.17;
    let y = 0.05;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 5; i++) {
      x += s * 0.045 + r.range(-0.05, 0.05);
      y += r.range(0.03, 0.07);
      g.lineTo(x, y);
    }
    g.strokeStyle = PAPER;
    g.lineWidth = 0.013;
    g.lineJoin = "miter";
    g.stroke();
  }
  g.restore();

  // Splinters and sparks.
  for (let i = 0; i < 20; i++) {
    const a = r.range(0, TAU);
    const d = r.range(0.4, 0.95);
    g.save();
    g.translate(px + Math.cos(a) * d, py + Math.sin(a) * d);
    g.rotate(a);
    const l = r.range(0.02, 0.06);
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(0, 0, l + 0.01, l * 0.42 + 0.01, 0, 0, TAU);
    g.fill();
    g.fillStyle = i % 3 ? RED : PAPER;
    g.beginPath();
    g.ellipse(0, 0, l, l * 0.42, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}

/** White-hot ink flames around the head. */
function mane(g: G, r: Rng, s: number, y: number, ex: number, ey: number): void {
  const n = 46;
  const far = Math.hypot(ex, ey) + 0.3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r.range(-0.04, 0.04);
    const c = Math.cos(a);
    const d = Math.sin(a);
    const near = s * r.range(1.3, 1.75);
    const swirl = r.range(-0.1, 0.22);
    const end = Math.max(far, near + 0.4);
    const mid = (near + end) / 2;
    const path: [number, number, number, number, number, number] = [
      c * near,
      y + s * 0.2 + d * near * 1.1,
      c * mid - d * swirl,
      y + s * 0.2 + d * mid + c * swirl,
      c * end,
      y + s * 0.2 + d * end,
    ];
    brush(g, r, PAPER, r.range(0.09, 0.22), path, "in");
    // Dry-brush gaps scratched back into the white.
    for (let k = 0; k < 2; k++) {
      const o = r.range(-0.035, 0.035);
      brush(g, r, INK, 0.012, [
        path[0] - d * o,
        path[1] + c * o,
        path[2] - d * o,
        path[3] + c * o,
        path[4] - d * o * 2,
        path[5] + c * o * 2,
      ]);
    }
  }
}

/** The slugger: eyes lost under the helmet, nothing showing but the grin. */
function face(g: G, r: Rng, s: number, y: number, open: number, tilt: number): void {
  g.save();
  g.translate(0, y);
  g.rotate(tilt);
  g.scale(s, s);
  // Head and helmet in solid ink, cut out of the flames.
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(-1.16, 0);
  g.bezierCurveTo(-1.2, -1.75, 1.2, -1.75, 1.16, 0);
  g.bezierCurveTo(1.12, 0.95, 0.5, 1.5, 0, 1.52);
  g.bezierCurveTo(-0.5, 1.5, -1.12, 0.95, -1.16, 0);
  g.fill();
  // Shine along the dome.
  for (let i = 0; i < 9; i++) {
    const k = 1.02 - i * 0.055;
    const a = -2.75 + i * 0.05 + r.range(0, 0.1);
    const b = a + r.range(0.45, 0.95) * (1 - i * 0.06);
    const m = (a + b) / 2;
    const at = (q: number, e = 1) => [Math.cos(q) * k * e, -0.12 + Math.sin(q) * k * 1.12 * e];
    const [x0, y0] = at(a);
    const [x1, y1] = at(b);
    const [cx, cy] = at(m, 1.06);
    brush(g, r, PAPER, i ? 0.03 : 0.06, [x0, y0, cx, cy, x1, y1]);
  }
  brush(g, r, PAPER, 0.045, [0.35, -1.18, 0.95, -0.92, 1.05, -0.3]);
  // Ear flap.
  brush(g, r, PAPER, 0.05, [0.72, 0.02, 0.86, 0.62, 1.04, 0.05]);
  // Brim, lit from below.
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(-1.32, -0.16);
  g.quadraticCurveTo(0, -0.52, 1.24, -0.2);
  g.quadraticCurveTo(0, 0.24, -1.32, -0.16);
  g.fill();
  brush(g, r, PAPER, 0.075, [-1.3, -0.17, 0, -0.55, 1.2, -0.21]);
  brush(g, r, PAPER, 0.05, [-1.3, -0.13, -0.1, 0.24, 1.2, -0.18]);
  for (let i = 0; i < 9; i++) {
    const x = -0.95 + i * 0.22;
    brush(g, r, PAPER, 0.022, [x, -0.2, x + 0.03, -0.12, x + 0.1, -0.07 + r.range(0, 0.04)]);
  }
  // Two slits of light for eyes, and the tip of a nose.
  for (const e of [-1, 1]) brush(g, r, PAPER, 0.05, [e * 0.52, 0.13, e * 0.36, 0.2, e * 0.2, 0.2]);
  brush(g, r, PAPER, 0.04, [-0.08, 0.36, 0, 0.27, 0.08, 0.36]);

  // Jaw line and cheek hatching.
  for (const e of [-1, 1]) {
    brush(g, r, PAPER, 0.06, [e * 1.08, 0.15, e * 1.02, 1.1, e * 0.18, 1.45]);
    for (let i = 0; i < 9; i++) {
      const v = 0.22 + i * 0.1;
      const x = e * (1.04 - i * i * 0.006);
      brush(
        g,
        r,
        PAPER,
        0.028,
        [x, v, x - e * 0.1, v + 0.03, x - e * r.range(0.14, 0.26), v + 0.1],
        "out",
      );
    }
  }
  grin(g, r, open);
  g.restore();
}

function grin(g: G, r: Rng, open: number): void {
  const w = 0.8;
  const top = (t: number) => 0.4 + 0.44 * t * (1 - t);
  const deep = 0.98 + open * 0.42;
  const bot = (t: number) => 0.4 + 4 * deep * 0.72 * t * (1 - t);
  const x = (t: number) => -w + 2 * w * t;
  const shape = (grow: number) => {
    g.beginPath();
    for (let i = 0; i <= 24; i++) g.lineTo(x(i / 24) * (1 + grow), top(i / 24) - grow);
    for (let i = 24; i >= 0; i--) g.lineTo(x(i / 24) * (1 + grow), bot(i / 24) + grow);
    g.closePath();
  };
  g.fillStyle = INK;
  shape(0.07);
  g.fill();
  g.fillStyle = PAPER;
  shape(0);
  g.fill();
  g.save();
  shape(0);
  g.clip();
  g.strokeStyle = g.fillStyle = INK;
  const row = (k: number) => (t: number) => top(t) + (bot(t) - top(t)) * k;
  const wide = open > 0.5;
  if (wide) {
    // Laughing: two rows of teeth with a dark mouth between them.
    const a = row(0.36);
    const b = row(0.8);
    g.beginPath();
    for (let i = 0; i <= 24; i++) g.lineTo(x(i / 24), a(i / 24));
    for (let i = 24; i >= 0; i--) g.lineTo(x(i / 24), b(i / 24));
    g.fill();
    for (let i = 0; i < 9; i++) {
      const t = 0.3 + i * 0.05;
      const q = row(0.62)(t);
      brush(g, r, PAPER, 0.024, [x(t), q, x(t) + 0.02, q + 0.08, x(t), row(0.79)(t)]);
    }
  } else {
    g.lineWidth = 0.035;
    g.beginPath();
    for (let i = 0; i <= 24; i++) g.lineTo(x(i / 24), row(0.52)(i / 24) + r.range(-0.006, 0.006));
    g.stroke();
  }
  const teeth = 9;
  for (let i = 1; i < teeth; i++) {
    const t = i / teeth;
    const bow = (t - 0.5) * 0.16;
    g.lineWidth = 0.03 + r.range(0, 0.012);
    g.beginPath();
    g.moveTo(x(t), top(t) - 0.02);
    g.quadraticCurveTo(x(t) + bow, row(0.5)(t), x(t), bot(t) + 0.02);
    g.stroke();
  }
  // Shade under the lip and in the corners.
  for (let i = 0; i < 26; i++) {
    const t = 0.04 + (i / 25) * 0.92;
    const edge = Math.abs(t - 0.5) * 2;
    brush(
      g,
      r,
      INK,
      0.018,
      [x(t), top(t), x(t), top(t) + 0.03, x(t), top(t) + 0.05 + edge * 0.16 * r.range(0.6, 1.2)],
      "out",
    );
  }
  g.restore();
  for (const e of [-1, 1]) {
    brush(g, r, PAPER, 0.06, [e * 0.84, 0.24, e * 1.0, 0.42, e * 0.86, 0.62]);
    brush(g, r, PAPER, 0.03, [e * 0.93, 0.2, e * 1.1, 0.42, e * 0.95, 0.68]);
  }
  brush(g, r, PAPER, 0.035, [-0.22, bot(0.5) + 0.12, 0, bot(0.5) + 0.17, 0.22, bot(0.5) + 0.12]);
}

/** The ball hanging in a whirl of ink: glowing on black, then a bare pencil drawing. */
function orb(g: G, r: Rng, ex: number, ey: number, dark: boolean): void {
  fill(g, dark ? INK : PAPER, ex, ey);
  const line = dark ? MINT : "#3a2433";
  const R = 0.33;
  // Broken ripples circling the ball.
  for (let ring = 0; ring < 17; ring++) {
    const d = R * 1.16 + ring * 0.058 + r.range(-0.012, 0.012);
    let a = r.range(0, TAU);
    const stop = a + TAU;
    while (a < stop) {
      const len = r.range(0.25, 0.95);
      const wob = r.range(-0.05, 0.05);
      const at = (q: number, o = 0): [number, number] => [
        Math.cos(q) * (d + o) * 1.0,
        Math.sin(q) * (d + o) * 1.12,
      ];
      const [x0, y0] = at(a);
      const [cx, cy] = at(a + len / 2, d * (1 / Math.cos(len / 2) - 1) + wob);
      const [x1, y1] = at(a + len, wob * 0.6);
      const w = dark ? r.range(0.006, 0.02) : r.range(0.003, 0.008);
      brush(g, r, dark && ring % 4 === 3 ? DEEP : line, w, [x0, y0, cx, cy, x1, y1]);
      a += len + r.range(0.08, 0.4);
    }
  }
  const curl = (x: number, y: number, size: number, turns: number, dir: number, w: number) => {
    g.lineWidth = w;
    g.beginPath();
    const a0 = r.range(0, TAU);
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = a0 + dir * t * turns * TAU;
      g.lineTo(x + Math.cos(a) * size * t, y + Math.sin(a) * size * t);
    }
    g.stroke();
  };
  g.strokeStyle = line;
  for (let i = 0; i < 12; i++) {
    const a = r.range(0, TAU);
    const d = r.range(0.55, 1.1);
    const w = dark ? 0.012 : 0.005;
    curl(Math.cos(a) * d * 0.85, Math.sin(a) * d, r.range(0.03, 0.07), 1.6, i % 2 ? 1 : -1, w);
  }

  g.save();
  g.rotate(-0.35);
  g.fillStyle = dark ? MINT : PAPER;
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  const seam = dark ? INK : line;
  g.strokeStyle = seam;
  for (const s of [-1, 1]) {
    const cx = s * R * 1.12;
    const rx = R * 0.78;
    const ry = R * 1.02;
    g.lineWidth = dark ? 0.018 : 0.007;
    g.beginPath();
    g.ellipse(cx, 0, rx, ry, 0, 0, TAU);
    g.stroke();
    for (let i = -7; i <= 7; i++) {
      const a = (s > 0 ? Math.PI : 0) + i * 0.17;
      const x = cx + Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      g.lineWidth = dark ? 0.012 : 0.006;
      g.beginPath();
      g.moveTo(x - 0.028, y - 0.016);
      g.quadraticCurveTo(x, y + 0.012, x + 0.028, y - 0.016);
      g.stroke();
    }
    // The leather seems to churn inside the seams.
    curl(s * R * 0.72, -R * 0.12, R * 0.22, 2.2, s, dark ? 0.014 : 0.006);
  }
  curl(0, -R * 0.42, R * 0.24, 2.4, 1, dark ? 0.014 : 0.006);
  curl(0, R * 0.36, R * 0.27, 2.4, -1, dark ? 0.014 : 0.006);
  // Shadow side, hatched.
  if (dark) {
    g.fillStyle = DEEP;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.arc(0, 0, R * 1.05, 0, TAU);
    g.arc(-R * 0.22, -R * 0.26, R * 1.05, 0, TAU, true);
    g.fill();
    g.globalAlpha = 1;
  }
  for (let i = 0; i < 30; i++) {
    const a = -0.35 + (i / 29) * 2.3;
    const d = R * r.range(0.62, 0.84);
    const c = Math.cos(a);
    const n = Math.sin(a);
    const at = [c * R, n * R, c * d + 0.01, n * d, c * d, n * d] as const;
    brush(g, r, seam, dark ? 0.013 : 0.007, [...at], "out");
  }
  g.restore();
  g.strokeStyle = line;
  for (let i = 0; i < (dark ? 1 : 4); i++) {
    g.lineWidth = dark ? 0.012 : 0.005;
    g.beginPath();
    g.ellipse(
      r.range(-0.008, 0.008),
      r.range(-0.008, 0.008),
      R * r.range(1, 1.03),
      R * r.range(1, 1.03),
      0,
      0,
      TAU,
    );
    g.stroke();
  }
  g.restore();
  if (dark)
    for (let i = 0; i < 4; i++) {
      const y = R * 1.2 + i * 0.035;
      const w = 0.2 - i * 0.04;
      brush(g, r, "#9c1424", 0.02, [-w, y, 0, y + 0.03, w, y]);
    }
}
