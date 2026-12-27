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
} as const;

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
  lockout: 0.3,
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
} as const;

export const PRESTIGE = {
  unlockFt: 1_000_000,
  earningsPerRing: 0.12,
  powerPerRing: 0.01,
} as const;

/** Upgrade costs: base * growth^level. */
export const costAt = (base: number, growth: number, level: number) =>
  Math.floor(base * growth ** level);
