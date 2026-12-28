import { clamp, lerp } from "../core/math";
import { LAYERS, type Layer, type Style } from "./score";

/** What the screen is doing. Every theme is the same piece with other players at the front. */
export type Theme = "ballpark" | "batting" | "flight" | "clubhouse" | "packs" | "space" | "hall";
export interface Mix {
  gain: Record<Layer, number>;
  /** Lowpass over the whole band, in hertz. */
  tone: number;
  /** Cutoff of the bass and the lead. */
  bass: number;
  lead: number;
  /** Echo and hall, from 0 to 1. */
  echo: number;
  hall: number;
  /** How far off-beats lean back, in eighths. */
  swing: number;
  style: Style;
}
const gains = (g: Partial<Record<Layer, number>>): Record<Layer, number> =>
  Object.fromEntries(LAYERS.map((l) => [l, g[l] ?? 0])) as Record<Layer, number>;

export const THEMES: Record<Theme, Mix> = {
  /** Home and results: nostalgic, funky, welcoming. */
  ballpark: {
    gain: gains({ drums: 0.7, bass: 0.85, keys: 0.9, lead: 0.8, pads: 0.22, perc: 0.12 }),
    tone: 14000,
    bass: 950,
    lead: 2300,
    echo: 0.3,
    hall: 0.3,
    swing: 0.12,
    style: { drums: "groove", bass: "funk", keys: "stabs", lead: "sing", arp: "eighths" },
  },
  /** Waiting for the pitch: the tune steps back and the pulse comes forward. */
  batting: {
    gain: gains({
      drums: 0.85,
      perc: 0.5,
      bass: 0.95,
      keys: 0.6,
      lead: 0.3,
      pads: 0.15,
      pulse: 0.5,
    }),
    tone: 12000,
    bass: 1150,
    lead: 2000,
    echo: 0.2,
    hall: 0.2,
    swing: 0.1,
    style: { drums: "groove", bass: "funk", keys: "stabs", lead: "sing", arp: "eighths" },
  },
  /** Ball in the air. Energy adds the rest, see mixFor(). */
  flight: {
    gain: gains({
      drums: 0.95,
      perc: 0.55,
      bass: 1,
      keys: 0.75,
      lead: 0.8,
      pads: 0.2,
      pluck: 0.55,
      arp: 0.35,
      pulse: 0.15,
    }),
    tone: 16000,
    bass: 1300,
    lead: 2700,
    echo: 0.35,
    hall: 0.25,
    swing: 0.08,
    style: { drums: "drive", bass: "funk", keys: "stabs", lead: "sing", arp: "eighths" },
  },
  /** Menus: brushes, a lazy bass and the electric piano. */
  clubhouse: {
    gain: gains({ drums: 0.38, bass: 0.6, keys: 1, lead: 0.16, pads: 0.32, pluck: 0.26 }),
    tone: 9000,
    bass: 700,
    lead: 1500,
    echo: 0.3,
    hall: 0.45,
    swing: 0.15,
    style: { drums: "light", bass: "easy", keys: "easy", lead: "sing", arp: "eighths" },
  },
  /** Packs: something is about to happen. */
  packs: {
    gain: gains({
      drums: 0.2,
      perc: 0.22,
      bass: 0.55,
      keys: 0.35,
      pads: 0.42,
      pluck: 0.6,
      arp: 0.42,
      bell: 0.55,
      pulse: 0.2,
    }),
    tone: 8000,
    bass: 620,
    lead: 1500,
    echo: 0.6,
    hall: 0.6,
    swing: 0.1,
    style: { drums: "light", bass: "long", keys: "easy", lead: "float", arp: "eighths" },
  },
  /** The whole piece turned weightless. Places blend toward this by their `cosmos`. */
  space: {
    gain: gains({
      drums: 0.32,
      perc: 0.1,
      bass: 0.62,
      keys: 0.42,
      lead: 0.75,
      pads: 0.95,
      arp: 0.75,
      bell: 0.4,
    }),
    tone: 12000,
    bass: 520,
    lead: 1900,
    echo: 0.85,
    hall: 0.9,
    swing: 0.04,
    style: { drums: "float", bass: "long", keys: "wide", lead: "float", arp: "orbit" },
  },
  /** Hall of Fame: the full band in its good suit. */
  hall: {
    gain: gains({
      drums: 0.75,
      perc: 0.45,
      bass: 0.9,
      keys: 0.7,
      lead: 0.95,
      pads: 0.6,
      brass: 0.6,
      bell: 0.25,
    }),
    tone: 16000,
    bass: 1000,
    lead: 2900,
    echo: 0.35,
    hall: 0.7,
    swing: 0.1,
    style: { drums: "groove", bass: "funk", keys: "stabs", lead: "sing", arp: "eighths" },
  },
};

export type PlaceId =
  | "neighborhood"
  | "city"
  | "wild"
  | "open"
  | "neon"
  | "clouds"
  | "orbit"
  | "gloop"
  | "interstellar";
export interface Place {
  name: string;
  biomes: string[];
  /** How far the band has drifted from the ballpark, from 0 to 1. */
  cosmos: number;
  /** Multiplies a layer that is playing. */
  scale?: Partial<Record<Layer, number>>;
  /** Adds a layer even if the theme leaves it out. */
  add?: Partial<Record<Layer, number>>;
  hall?: number;
  echo?: number;
  bass?: number;
  style?: Partial<Style>;
}
export const PLACES: Record<PlaceId, Place> = {
  neighborhood: {
    name: "Neighborhood",
    biomes: ["field", "park", "suburbs", "diamond"],
    cosmos: 0,
  },
  city: {
    name: "Downtown and highway",
    biomes: ["commercial", "downtown", "highway", "frostown", "clockwork"],
    cosmos: 0,
    scale: { drums: 1.08, perc: 1.35, bass: 1.05, pads: 0.7 },
    add: { perc: 0.12 },
    bass: 1.15,
  },
  wild: {
    name: "Forest and mountains",
    biomes: ["forest", "mountains", "inverted", "volcanic"],
    cosmos: 0.06,
    scale: { drums: 0.82, perc: 1.25, pluck: 1.35, arp: 0.7 },
    add: { pluck: 0.15, pads: 0.12 },
    hall: 0.25,
    bass: 0.85,
  },
  open: {
    name: "Desert and ocean",
    biomes: ["desert", "ocean", "abandoned", "endless"],
    cosmos: 0.16,
    scale: { drums: 0.75, bass: 0.9, pluck: 0.8 },
    add: { pads: 0.25, bell: 0.15 },
    hall: 0.3,
    echo: 0.2,
    style: { keys: "easy" },
  },
  neon: {
    name: "Neo Metropolis",
    biomes: ["future", "neonhood", "skycity"],
    cosmos: 0.12,
    scale: { keys: 0.75, arp: 1.5 },
    add: { pulse: 0.4, arp: 0.2 },
    echo: 0.15,
    bass: 1.35,
    style: { arp: "sixteenths" },
  },
  clouds: {
    name: "Above the Clouds",
    biomes: ["atmosphere", "islands", "celestial"],
    cosmos: 0.5,
    scale: { drums: 0.7 },
    add: { pads: 0.08 },
    style: { bass: "easy", drums: "light" },
  },
  orbit: { name: "Outer Space", biomes: ["space", "dyson", "horizon"], cosmos: 0.72 },
  gloop: {
    name: "Moon and Planet Gloop",
    biomes: ["moon", "alien", "crystal", "cosmicsea"],
    cosmos: 0.85,
    scale: { arp: 1.15 },
    add: { pluck: 0.4, bell: 0.2, pulse: 0.15 },
  },
  interstellar: { name: "Interstellar", biomes: ["interstellar", "fractured"], cosmos: 1 },
};
export const placeOf = (biome: string): PlaceId =>
  (Object.keys(PLACES) as PlaceId[]).find((p) => PLACES[p].biomes.includes(biome)) ??
  "neighborhood";

export interface Scene {
  theme: Theme;
  place: PlaceId;
  /** 0 to 1: ball speed and combo. Only flight uses it. */
  energy: number;
}
/** Menus sound the same wherever the last ball went. */
const TRAVELS: Theme[] = ["ballpark", "batting", "flight"];

export function mixFor(s: Scene): Mix {
  const base = THEMES[s.theme];
  if (!TRAVELS.includes(s.theme)) return base;
  const place = PLACES[s.place];
  const far = THEMES.space;
  const c = place.cosmos;
  const e = s.theme === "flight" ? clamp(s.energy, 0, 1) : 0;
  // Out in space energy still counts, so a fast ball never sounds asleep.
  const push: Partial<Record<Layer, number>> = {
    perc: 0.6 + e * 0.75,
    pluck: 0.5 + e * 0.75,
    arp: 0.35 + e * 1.15,
    drums: 0.86 + e * 0.17,
  };
  const gain = gains({});
  for (const l of LAYERS) {
    const near = base.gain[l] * (s.theme === "flight" ? (push[l] ?? 1) : 1);
    gain[l] = clamp(
      lerp(near, far.gain[l], c) * (place.scale?.[l] ?? 1) + (place.add?.[l] ?? 0),
      0,
      1.1,
    );
  }
  return {
    gain,
    tone: lerp(base.tone, far.tone, c),
    bass: lerp(base.bass * (0.85 + e * 0.3), far.bass, c) * (place.bass ?? 1),
    lead: lerp(base.lead, far.lead, c),
    echo: clamp(lerp(base.echo, far.echo, c) + (place.echo ?? 0), 0, 1),
    hall: clamp(lerp(base.hall, far.hall, c) + (place.hall ?? 0), 0, 1),
    swing: lerp(base.swing, far.swing, c),
    style: { ...(c >= 0.6 ? far.style : base.style), ...place.style },
  };
}
