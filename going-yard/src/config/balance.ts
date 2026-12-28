/** Every tunable that is not a content table. Change numbers here, never in logic. */
export const PHYSICS = {
  fixedDt: 1 / 120,
  gravity: 24,
  baseLaunchSpeed: 23.5,
  /** Quadratic drag coefficient per world unit, before Aerodynamics. */
  drag: 0.0021,
  lift: 0.0032,
  ballRadius: 0.55,
  /** Above this altitude an extra soft pull keeps the ball near the scenery. */
  softCeiling: 130,
  softCeilingPull: 0.16,
  rollLinear: 0.13,
  stopSpeed: 1.1,
  minBounceSpeed: 2.4,
  maxRestitution: 0.72,
  maxSpeed: 420,
  /** After this many seconds friction ramps up, so an attempt always ends. */
  fatigueAfter: 32,
  /** From here the ball also grows heavy. Drag alone cannot bring it down where gravity is weak. */
  heavyAfter: 46,
  heavyRate: 0.09,
} as const;

/**
 * Launch power and aerodynamics count in full up to a knee, then each doubling adds the same amount again. Upgrades,
 * gear and rings multiply each other, and without this a long save hits everything at top speed.
 */
export const SOFT = { power: 4.5, aero: 2.6 } as const;
export const soften = (raw: number, knee: number): number =>
  raw <= knee ? raw : knee * (1 + Math.log(raw / knee));

export const TIMING = {
  /** Half-width of each window in seconds, before Precision. */
  legendary: 0.013,
  perfect: 0.034,
  great: 0.066,
  good: 0.11,
  offset: 0.175,
  poor: 0.24,
  /** Seconds between a tap and the bat meeting the ball. */
  swingLead: 0.07,
} as const;

export const POWER_BOUNCE = {
  window: 0.17,
  grace: 0.07,
  /** Seconds a tap that came too soon costs. Short enough to still catch the same landing. */
  lockout: 0.2,
  /** A tap this close to the landing is sweet: more combo and a little more speed. */
  sweet: 0.055,
  sweetSpeed: 0.03,
  baseCharges: 3,
  maxCharges: 6,
  restitution: 0.92,
  comboPerRefill: 6,
  /** How quickly repeated launchers weaken within one attempt. */
  fade: 0.55,
} as const;

export const ECONOMY = {
  /** Coins per foot over the first stretch. */
  perFoot: 0.4,
  kneeFt: 2000,
  /** Payout exponent after the knee. Distance is exponential, so this is < 1. */
  exponent: 0.565,
  coinShare: 0.012,
  gemShare: 0.09,
  interactionShare: 0.012,
  recordShare: 0.5,
  comboStep: 0.025,
  comboCap: 40,
  /** Discovering an environment pays this many times its entry payout. */
  discoveryShare: 0.7,
  /** Shop gear costs this many typical payouts at its unlock distance, before rarity. */
  gearPrice: 4,
} as const;

export const PRESTIGE = {
  unlockFt: 1_000_000,
  earningsPerRing: 0.12,
  powerPerRing: 0.01,
  /** Rings count in full up to here. Past it each one still adds, but a little less than the last. */
  fullRings: 12,
  /** The distance needed rises with each induction: unlockFt × (inductions + 1) ^ barPower. */
  barPower: 2,
} as const;
/** Feet needed in one hit to retire, after this many inductions. */
export const hallBar = (inductions: number): number => {
  const raw = PRESTIGE.unlockFt * (inductions + 1) ** PRESTIGE.barPower;
  const mag = 10 ** (Math.floor(Math.log10(raw)) - 2);
  return Math.round(raw / mag) * mag;
};
/** Rings as they count toward bonuses. */
export const ringWeight = (rings: number): number => {
  const k = PRESTIGE.fullRings;
  return rings <= k ? rings : k * (2 * Math.sqrt(rings / k) - 1);
};

/** Upgrade costs: base * growth^level. */
export const costAt = (base: number, growth: number, level: number) =>
  Math.floor(base * growth ** level);
