import type { AbilityId } from "../config/abilities";
import { ABILITY } from "../config/abilities";
import { BUILD_NAME, type GoalId } from "../config/builds";
import { SLOTS, type Slot } from "../config/equipment";
import { resolve } from "../sim/gear";
import { legal, skillPoints } from "../config/skills";
import type { Build, SaveData } from "./save";

/** Saved outfits. Like the loot functions, each applies a whole change or none of it. */

export const buildOf = (s: SaveData, goal: GoalId): Build => s.builds.find((b) => b.goal === goal)!;

/** Can this reference still be worn? Shop gear is lost to the Hall, and copies can be merged. */
const have = (s: SaveData, ref: string): boolean =>
  s.owned.includes(ref) || s.loot.items.some((i) => i.id === ref);

export interface Outfit {
  gear: Record<Slot, string>;
  powers: AbilityId[];
  /** Slots whose saved piece is gone. They keep what is worn now. */
  missing: Slot[];
}
/** What putting this build on would actually give. */
export function outfitOf(s: SaveData, b: Build): Outfit {
  const gear = { ...s.equipped };
  const missing: Slot[] = [];
  if (b.gear)
    for (const { id } of SLOTS)
      if (have(s, b.gear[id])) gear[id] = b.gear[id];
      else missing.push(id);
  return {
    gear,
    powers: b.powers.filter((p) => s.allTimeFt >= ABILITY[p].unlockFt),
    missing,
  };
}
export const isOn = (s: SaveData, b: Build): boolean => {
  if (!b.gear) return false;
  const o = outfitOf(s, b);
  return (
    !o.missing.length &&
    SLOTS.every(({ id }) => s.equipped[id] === o.gear[id]) &&
    o.powers.length === s.loadout.length &&
    o.powers.every((p) => s.loadout.includes(p)) &&
    (!b.skills ||
      (b.skills.length === s.skills.length && b.skills.every((x) => s.skills.includes(x))))
  );
};
export function putOn(s: SaveData, goal: GoalId): boolean {
  const b = buildOf(s, goal);
  if (!b.gear) return false;
  const o = outfitOf(s, b);
  s.equipped = o.gear;
  if (o.powers.length) s.loadout = [...o.powers];
  if (b.skills) s.skills = legal(b.skills, skillPoints(s.xp));
  for (const g of s.loot.items)
    if (g.fresh && s.equipped[resolve(s.loot.items, g.id)!.def.slot] === g.id) delete g.fresh;
  return true;
}
/** Stores an outfit in a build. By default, what is worn right now. */
export function keep(
  s: SaveData,
  goal: GoalId,
  gear: Record<Slot, string> = s.equipped,
  powers: readonly AbilityId[] = s.loadout,
): boolean {
  if (!Object.values(gear).every((ref) => have(s, ref))) return false;
  const b = buildOf(s, goal);
  b.gear = { ...gear };
  b.powers = [...powers];
  b.skills = [...s.skills];
  return true;
}
export function rename(s: SaveData, goal: GoalId, name: string): boolean {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, BUILD_NAME);
  if (!clean) return false;
  buildOf(s, goal).name = clean;
  return true;
}
