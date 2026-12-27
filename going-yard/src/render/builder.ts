import * as THREE from "three";

export interface Place {
  rx?: number;
  ry?: number;
  rz?: number;
  /** 0..1 self-illumination. */
  glow?: number;
  /** Faceted shading. */
  flat?: boolean;
  s?: [number, number, number];
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const c = new THREE.Color();

/** Assembles many simple shapes into one vertex-coloured geometry, so each prop is a single draw. */
export class Builder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];

  add(
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    p: Place = {},
  ): this {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (p.flat) {
      if (g === geo) g = geo.clone();
      g.computeVertexNormals();
    }
    q.setFromEuler(e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, "YXZ"));
    const s = p.s ?? [1, 1, 1];
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(...s));
    g = g === geo ? geo.clone() : g;
    g.applyMatrix4(m4);
    c.set(color);
    const n = g.attributes.position.count;
    const pa = g.attributes.position.array;
    const na = g.attributes.normal.array;
    for (let i = 0; i < n * 3; i++) {
      this.pos.push(pa[i]);
      this.nor.push(na[i]);
    }
    for (let i = 0; i < n; i++) {
      this.col.push(c.r, c.g, c.b);
      this.glow.push(p.glow ?? 0);
    }
    return this;
  }
  /** Box standing on y. */
  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
    p?: Place,
  ): this {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, p);
  }
  /** Cylinder standing on y. */
  cyl(
    top: number,
    bottom: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: number,
    seg = 8,
    p?: Place,
  ): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), x, y + h / 2, z, color, p);
  }
  cone(
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: number,
    seg = 7,
    p?: Place,
  ): this {
    return this.cyl(0, r, h, x, y, z, color, seg, { flat: true, ...p });
  }
  /** Sphere centred on y. */
  ball(r: number, x: number, y: number, z: number, color: number, p?: Place, seg = 10): this {
    return this.add(
      new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.7))),
      x,
      y,
      z,
      color,
      p,
    );
  }
  rock(r: number, x: number, y: number, z: number, color: number, p?: Place, detail = 0): this {
    return this.add(new THREE.IcosahedronGeometry(r, detail), x, y, z, color, { flat: true, ...p });
  }
  gem(r: number, x: number, y: number, z: number, color: number, p?: Place): this {
    return this.add(new THREE.OctahedronGeometry(r), x, y, z, color, { flat: true, ...p });
  }
  torus(
    r: number,
    tube: number,
    x: number,
    y: number,
    z: number,
    color: number,
    p?: Place,
    seg = 20,
    arc = Math.PI * 2,
  ): this {
    return this.add(new THREE.TorusGeometry(r, tube, 6, seg, arc), x, y, z, color, p);
  }
  /** Gabled roof: ridge runs along z. */
  roof(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
    p?: Place,
  ): this {
    const s = new THREE.CylinderGeometry(0.5774, 0.5774, 1, 3);
    s.rotateX(-Math.PI / 2);
    s.translate(0, 0.2887, 0);
    return this.add(s, x, y, z, color, { flat: true, ...p, s: [w, h / 0.866, d] });
  }
  /** Rows of windows on the two faces that look along z. */
  windows(
    w: number,
    d: number,
    y0: number,
    y1: number,
    cols: number,
    rows: number,
    color: number,
    glow: number,
    lit = 1,
  ): this {
    const cw = w / cols;
    const rh = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const on = (r * 7 + k * 5 + r * k) % 10 < lit * 10;
        const x = -w / 2 + cw * (k + 0.5);
        const y = y0 + rh * r + rh * 0.22;
        for (const side of [-1, 1])
          this.box(cw * 0.56, rh * 0.56, 0.12, x, y, (side * d) / 2, on ? color : 0x35405c, {
            glow: on ? glow : 0,
          });
      }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("glow", new THREE.Float32BufferAttribute(this.glow, 1));
    return g;
  }
}
