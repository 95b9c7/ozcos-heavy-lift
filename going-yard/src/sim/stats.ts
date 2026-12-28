import { TOP_FORM, YARD_CHARGES } from "../config/evolve";
import { PRESTIGE, SOFT, ringWeight, soften } from "../config/balance";
import type { UniqueId } from "../config/cards";
import { SK, type SkillId } from "../config/skills";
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
  /** Multiplies what coins and jackpots pay. */
  pickups: number;
  /** Extra Power Bounces per hit. */
  charges: number;
  /** Gravity multipliers everywhere, and beyond the clouds. */
  gravity: number;
  farGravity: number;
  /** Special abilities of worn legendary and mythic gear. */
  uniques: ReadonlySet<UniqueId>;
  /** Evolved forms of those abilities, where they have any. */
  forms: Readonly<Partial<Record<UniqueId, number>>>;
  /** Skills learned. */
  skills: ReadonlySet<SkillId>;
}

export type Loadout = Pick<SaveData, "upgrades" | "equipped" | "rings" | "loot"> &
  Partial<Pick<SaveData, "skills" | "streak" | "world">>;

export function computeStats(save: Loadout): PlayerStats {
  const up = (id: UpgradeId) => UPGRADE[id].value(save.upgrades[id] ?? 0);
  const worn = wornGear(save.equipped, save.loot.items);
  const skills = new Set(save.skills);
  const rhythm = skills.has("rhythm")
    ? 1 + Math.min(SK.rhythm.most, save.streak ?? 0) * SK.rhythm.step
    : 1;
  const gear = (k: StatKey) => (worn.shop[k] ?? 0) + (worn.pack[k] ?? 0);
  return {
    power:
      rhythm *
      soften(
        (1 + up("strength")) *
          (1 + up("batSpeed")) *
          (1 + gear("power")) *
          (1 + gear("batSpeed")) *
          (1 + ringWeight(save.rings) * PRESTIGE.powerPerRing),
        SOFT.power,
      ),
    precision: (1 + up("precision")) * (1 + gear("precision")),
    control: Math.max(0, Math.min(0.97, up("control") + gear("control"))),
    bounce: Math.max(0, Math.min(1.25, up("bounce") + gear("bounce"))),
    aero: soften((1 + up("aero")) * (1 + gear("aero")), SOFT.aero),
    roll: (1 + up("momentum")) * (1 + gear("momentum")),
    crit: Math.min(0.9, 0.03 + up("crit") + gear("crit")),
    critPower: 0.22 + gear("critPower") * 0.3,
    luck: Math.min(0.75, up("luck") + gear("luck")),
    earn:
      // Lasting bonuses add to the upgrade instead of multiplying it. Multiplied together they made
      // careers after the tenth induction last three swings.
      (1 +
        up("earnings") +
        ringWeight(save.rings) * PRESTIGE.earningsPerRing +
        pagesDone(save.loot.seen) * PAGE_EARN) *
      (1 + gear("earn")),
    boost: gear("boost"),
    tough: Math.min(0.9, gear("tough")),
    env: gear("env"),
    pickups: 1 + worn.pickups,
    charges:
      worn.charges +
      (save.world === "infinite"
        ? Math.min(YARD_CHARGES, Object.values(worn.forms).filter((n) => n === TOP_FORM).length)
        : 0),
    gravity: 1 - worn.gravity,
    farGravity: 1 - worn.farGravity,
    uniques: worn.uniques,
    forms: worn.forms,
    skills,
  };
}
