/** Things the ball can touch. Sizes are half extents in world units. */
export type ObjectRole = "launch" | "zone" | "pickup" | "smash" | "block" | "patch";

export interface ObjectDef {
  role: ObjectRole;
  hx: number;
  hy: number;
  hz: number;
  /** Spoken in the combo callout. */
  label: string;
  /** Fraction of forward speed kept when hit (smash and block). */
  keep?: number;
  /** Debris colour. */
  debris?: number;
  speed?: number;
}

const o = (
  role: ObjectRole,
  hx: number,
  hy: number,
  hz: number,
  label: string,
  extra: Partial<ObjectDef> = {},
): ObjectDef => ({ role, hx, hy, hz, label, ...extra });

export const OBJECTS = {
  // launchers
  trampoline: o("launch", 3.4, 0.7, 4.6, "Trampoline"),
  boostPad: o("launch", 4, 0.5, 4.2, "Boost pad"),
  barrel: o("launch", 1.9, 1.5, 3, "Kaboom", { debris: 0xe8452c }),
  ramp: o("launch", 4, 0.9, 4, "Ramp"),
  platform: o("launch", 4.5, 0.7, 5, "Sky bounce"),
  speedRing: o("launch", 1.2, 5, 5, "Speed ring"),
  balloon: o("launch", 4.6, 5, 5, "Balloon bop"),
  blimp: o("launch", 9, 4.2, 5, "Blimp bonk"),
  plane: o("launch", 8, 2.4, 7, "Jet lag", { speed: 14 }),
  cloudTramp: o("launch", 6, 2, 6, "Cloud nine"),
  satellite: o("launch", 4.5, 2.5, 6, "Signal lost", { debris: 0xb8c4d8 }),
  ufo: o("launch", 5, 2.2, 5.5, "Close encounter", { speed: 9 }),
  // launchers from other worlds
  bumper: o("launch", 2.8, 1.6, 3, "Bumper"),
  vent: o("launch", 2.6, 0.8, 3, "Letting off steam"),
  mushroom: o("launch", 3.2, 1.9, 3.4, "Mushroom"),
  geyser: o("launch", 2.8, 1.1, 3.2, "Geyser"),
  vineNet: o("launch", 1.6, 3.4, 4.4, "Slingshot"),
  cog: o("launch", 3.2, 3, 2.6, "In gear"),
  piston: o("launch", 2.6, 1.8, 3, "Full stroke"),
  flipPad: o("launch", 3.6, 0.6, 4.2, "Flip"),
  prism: o("launch", 1.8, 3, 2.8, "Refracted"),
  whale: o("launch", 6, 2.4, 4.4, "Thar she blows"),
  lily: o("launch", 3.4, 0.6, 4, "Lily pad"),
  waterspout: o("launch", 3, 9, 4, "Waterspout"),
  fan: o("launch", 3.4, 1, 4, "Big fan"),
  bell: o("launch", 2.6, 2.8, 3, "Ding"),
  sail: o("launch", 2, 4.6, 5, "Solar wind"),
  lens: o("launch", 1.6, 5.4, 5.4, "Gravity lens"),
  starRay: o("launch", 6, 2, 6, "Star ray", { speed: 6 }),
  // zones
  bubble: o("zone", 3.6, 3.6, 3.8, "Bubble"),
  windTunnel: o("zone", 7, 9, 6, "Tailwind"),
  lowGrav: o("zone", 7, 7, 7, "Low gravity"),
  portal: o("zone", 1.6, 9, 8, "Through the portal"),
  // pickups
  coin: o("pickup", 1, 1, 1, ""),
  gem: o("pickup", 1.5, 1.5, 2, "Jackpot"),
  orb: o("pickup", 1.8, 1.8, 2.4, "Power orb"),
  pack: o("pickup", 2, 2.4, 3, "Pack"),
  // destructibles
  crates: o("smash", 1.6, 1.6, 2, "Smash", { keep: 0.95, debris: 0xc98a4b }),
  car: o("smash", 2.4, 0.95, 1.4, "Fender bender", { keep: 0.92, debris: 0xf4c542, speed: 11 }),
  hydrant: o("smash", 0.6, 0.8, 1.2, "Splash zone", { keep: 0.98, debris: 0x6fd0ff }),
  sign: o("smash", 0.6, 3.6, 4.2, "Sign off", { keep: 0.94, debris: 0xfff1d0 }),
  cart: o("smash", 1.7, 1.7, 1.8, "Hot dog", { keep: 0.95, debris: 0xf0503c }),
  hay: o("smash", 1.6, 1.4, 1.8, "Hay day", { keep: 0.93, debris: 0xe9c25a }),
  snowman: o("smash", 1, 1.6, 1.5, "Snow way", { keep: 0.96, debris: 0xffffff }),
  cactus: o("smash", 1, 2.1, 1.5, "Prickly", { keep: 0.95, debris: 0x4d9a55 }),
  buoy: o("smash", 1.1, 1.6, 1.5, "Buoy oh buoy", { keep: 0.96, debris: 0xf0503c }),
  drone: o("smash", 1.8, 0.8, 1.8, "Drone down", { keep: 0.97, debris: 0x5af2ff }),
  canister: o("smash", 1, 1.4, 1.5, "Core breach", { keep: 0.97, debris: 0x8dffce }),
  asteroid: o("smash", 2.6, 2.4, 2.6, "Rock breaker", { keep: 0.94, debris: 0x9b8f88 }),
  crystal: o("smash", 1.6, 2.4, 1.8, "Shattered", { keep: 0.96, debris: 0xd07bff }),
  icicle: o("smash", 1.2, 2.6, 1.8, "Ice cold", { keep: 0.96, debris: 0xbfe8ff }),
  wreck: o("smash", 2.4, 1.1, 1.6, "Scrapped", { keep: 0.95, debris: 0x9a6a3c }),
  scrapHeap: o("smash", 2.2, 1.9, 2.2, "Space junk", { keep: 0.95, debris: 0x9aa4b8 }),
  fence: o("smash", 0.5, 1.6, 40, "Over the wall", { keep: 0.72, debris: 0x2f7a4d }),
  // obstacles
  tree: o("block", 1.3, 3.6, 1.8, "Timber", { keep: 0.7, debris: 0x57a84a }),
  boulder: o("block", 1.9, 1.5, 2, "Rocky", { keep: 0.62, debris: 0x8d8f98 }),
  shed: o("block", 2.6, 2.4, 2.8, "Knock knock", { keep: 0.66, debris: 0xd9694e }),
  iceBlock: o("block", 1.8, 1.9, 2, "Ice block", { keep: 0.68, debris: 0xbfe8ff }),
  // surface patches
  mud: o("patch", 5, 0.2, 5, "Mud"),
  sandTrap: o("patch", 5, 0.2, 5, "Sand trap"),
  puddle: o("patch", 4.6, 0.2, 4.6, "Puddle"),
  ice: o("patch", 7, 0.2, 5, "Ice slide"),
  lavaPool: o("patch", 5, 0.2, 5, "Too hot"),
} satisfies Record<string, ObjectDef>;
export type ObjectId = keyof typeof OBJECTS;
export const objectDef = (id: ObjectId): ObjectDef => OBJECTS[id];

export type SurfaceId =
  | "grass"
  | "concrete"
  | "dirt"
  | "sand"
  | "ice"
  | "water"
  | "mud"
  | "metal"
  | "cloud"
  | "regolith"
  | "moss"
  | "starlight"
  | "lava";

/** e: restitution, loss: forward speed lost per bounce, roll: rolling deceleration. */
export const SURFACES: Record<SurfaceId, { e: number; loss: number; roll: number; dust: number }> =
  {
    grass: { e: 0.44, loss: 0.2, roll: 6.5, dust: 0x7cc25a },
    concrete: { e: 0.58, loss: 0.13, roll: 5, dust: 0xc9c6bd },
    dirt: { e: 0.46, loss: 0.19, roll: 6.5, dust: 0xb98555 },
    sand: { e: 0.36, loss: 0.25, roll: 9, dust: 0xf0cf86 },
    ice: { e: 0.44, loss: 0.08, roll: 2.6, dust: 0xe8f7ff },
    water: { e: 0.34, loss: 0.24, roll: 11, dust: 0xd6f6ff },
    mud: { e: 0.16, loss: 0.4, roll: 16, dust: 0x6b4a2e },
    metal: { e: 0.6, loss: 0.11, roll: 4, dust: 0x63f0ff },
    cloud: { e: 0.62, loss: 0.16, roll: 6, dust: 0xffffff },
    regolith: { e: 0.52, loss: 0.15, roll: 5.5, dust: 0xcfcfd4 },
    moss: { e: 0.56, loss: 0.16, roll: 5.5, dust: 0x7dffc0 },
    // Slow and painful, but it does throw things back out.
    lava: { e: 0.66, loss: 0.32, roll: 12, dust: 0xff7a2a },
    starlight: { e: 0.62, loss: 0.12, roll: 4.5, dust: 0xffd6ff },
  };
