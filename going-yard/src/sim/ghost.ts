import type { EventId } from "../config/events";
import type { Flight, FlightEvent } from "./flight";
import { clamp } from "../core/math";

/** What happened, one letter each: bounce, Power Bounce, power, stunt, knock, end. */
export type MarkKind = "b" | "p" | "a" | "s" | "k";
/** A recorded hit, small enough to live in the save. */
export interface Ghost {
  ft: number;
  /** Position samples, four characters each. */
  path: string;
  /** Marks, three characters each: the kind, then which sample it happened at. */
  marks: string;
  event: EventId | null;
}
export interface Track {
  x: Float32Array;
  y: Float32Array;
  marks: { kind: MarkKind; i: number }[];
  seconds: number;
}

export const HZ = 8;
/** Two minutes. No hit lasts that long. */
const MOST = 960;
const MARKS = 160;
/** Steps of an eighth of a unit. */
const FINE = 8;
const FROM = 35;
/** Printable characters without the backslash, so JSON stores one byte for each. */
const BASE = 56;
const put = (n: number) =>
  String.fromCharCode(FROM + Math.floor(n / BASE)) + String.fromCharCode(FROM + (n % BASE));
const get = (s: string, i: number) =>
  (s.charCodeAt(i) - FROM) * BASE + (s.charCodeAt(i + 1) - FROM);
const MIDDLE = (BASE * BASE) / 2;

/** Writes down a flight as it happens. It only ever reads the flight. */
export class Recorder {
  private path = "";
  private marks = "";
  private n = 0;
  private x = 0;
  private y = 0;

  sample(f: Flight): void {
    while (this.n < MOST && this.n / HZ <= f.time + 1e-9) this.add(f.x, f.y);
  }
  private add(x: number, y: number): void {
    // The rounded position is what gets carried forward, so errors never add up.
    const dx = clamp(Math.round((x - this.x) * FINE), 0, BASE * BASE - 1);
    const dy = clamp(Math.round((y - this.y) * FINE), -MIDDLE, MIDDLE - 1);
    this.x += dx / FINE;
    this.y += dy / FINE;
    this.path += put(dx) + put(dy + MIDDLE);
    this.n++;
  }
  mark(e: FlightEvent): void {
    const kind: MarkKind | null =
      e.t === "bounce"
        ? e.power
          ? "p"
          : "b"
        : e.t === "ability" || e.t === "unique"
          ? "a"
          : e.t === "touch" && e.id !== "coin" && e.id !== "gem"
            ? e.good
              ? "s"
              : "k"
            : null;
    if (kind && this.marks.length < MARKS * 3) this.marks += kind + put(Math.max(0, this.n - 1));
  }
  finish(f: Flight, event: EventId | null): Ghost {
    if (this.n < MOST) this.add(f.x, f.y);
    return { ft: f.feet, path: this.path, marks: this.marks, event };
  }
}

/** Unpacks a ghost. Null if it is damaged. */
export function readGhost(g: Ghost): Track | null {
  const n = g.path.length / 4;
  if (n < 2 || n !== Math.floor(n) || n > MOST || g.marks.length % 3) return null;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i++) {
    const dx = get(g.path, i * 4);
    const dy = get(g.path, i * 4 + 2) - MIDDLE;
    if (!(dx >= 0 && dx < BASE * BASE && Math.abs(dy) <= MIDDLE)) return null;
    x[i] = px += dx / FINE;
    y[i] = py += dy / FINE;
  }
  const marks: Track["marks"] = [];
  for (let i = 0; i < g.marks.length; i += 3) {
    const at = get(g.marks, i + 1);
    if (!"bpask".includes(g.marks[i]) || !(at >= 0 && at < n)) return null;
    marks.push({ kind: g.marks[i] as MarkKind, i: at });
  }
  return { x, y, marks, seconds: (n - 1) / HZ };
}

/** Where the ghost is `t` seconds after contact. It waits where it stopped. */
export function ghostAt(g: Track, t: number, out = { x: 0, y: 0, done: false }) {
  const last = g.x.length - 1;
  const at = clamp(t * HZ, 0, last);
  const i = Math.min(last - 1, Math.floor(at));
  const k = at - i;
  out.x = g.x[i] + (g.x[i + 1] - g.x[i]) * k;
  out.y = g.y[i] + (g.y[i + 1] - g.y[i]) * k;
  out.done = at >= last;
  return out;
}
