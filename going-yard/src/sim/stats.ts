import { PRESTIGE } from "../config/balance";
import type { UniqueId } from "../config/cards";
import type { StatKey } from "../config/equipment";
import { PAGE_EARN, pagesDone } from "../config/packs";
import { UPGRADE, type UpgradeId } from "../config/upgrades";
import type { SaveData } from "../state/save";
import { wornGear } from "./gear";

export interface PlayerStats {
  /** Multiplies launch speed. */
  power: number;
  /** Multiplies timing windows. */
  precision: number;
  /** 0..1, pulls bad launch angles toward ideal. */
  control: number;
  /** 0..1, recovers energy lost in bounces. */
  bounce: number;
  /** Divides drag. */
  aero: number;
  /** Divides rolling friction. */
  roll: number;
  crit: number;
  critPower: number;
  luck: number;
  earn: number;
  /** Strengthens power-ups: 0.3 means 30% more. */
  boost: number;
  /** 0..1, share of the speed lost to obstacles that is kept. */
  tough: number;
  /** Strengthens launchers and wind out in the world. */
  env: number;
  /** Extra Power Bounces per hit. */
  charges: number;
  /** Gravity multipliers everywhere, and beyond the clouds. */
  gravity: number;
  farGravity: number;
  /** Special abilities of worn legendary and mythic gear. */
  uniques: ReadonlySet<UniqueId>;
}

export type Loadout = Pick<SaveData, "upgrades" | "equipped" | "rings" | "loot">;

export function computeStats(save: Loadout): PlayerStats {
  const up = (id: UpgradeId) => UPGRADE[id].value(save.upgrades[id] ?? 0);
  const worn = wornGear(save.equipped, save.loot.items);
  const gear = (k: StatKey) => (worn.shop[k] ?? 0) + (worn.pack[k] ?? 0);
  return {
    power:
      (1 + up("strength")) *
      (1 + up("batSpeed")) *
      (1 + gear("power")) *
      (1 + gear("batSpeed")) *
      (1 + save.rings * PRESTIGE.powerPerRing),
    precision: (1 + up("precision")) * (1 + gear("precision")),
    control: Math.max(0, Math.min(0.97, up("control") + gear("control"))),
    bounce: Math.max(0, Math.min(1.25, up("bounce") + gear("bounce"))),
    aero: (1 + up("aero")) * (1 + gear("aero")),
    roll: (1 + up("momentum")) * (1 + gear("momentum")),
    crit: Math.min(0.9, 0.03 + up("crit") + gear("crit")),
    critPower: 0.22 + gear("critPower") * 0.3,
    luck: Math.min(0.75, up("luck") + gear("luck")),
    earn:
      (1 + up("earnings")) *
      (1 + gear("earn")) *
      (1 + save.rings * PRESTIGE.earningsPerRing) *
      (1 + pagesDone(save.loot.seen) * PAGE_EARN),
    boost: gear("boost"),
    tough: Math.min(0.9, gear("tough")),
    env: gear("env"),
    charges: worn.charges,
    gravity: 1 - worn.gravity,
    farGravity: 1 - worn.farGravity,
    uniques: worn.uniques,
  };
}
