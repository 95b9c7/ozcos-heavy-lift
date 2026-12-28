import { EVOLVE } from "../config/evolve";
import { ECONOMY as E, PRESTIGE, costAt } from "../config/balance";
import { BIOMES } from "../config/biomes";
import { type ItemDef, RARITY } from "../config/equipment";
import { EVENT_RULES } from "../config/events";
import { SK } from "../config/skills";
import type { UpgradeDef } from "../config/upgrades";
import type { Flight } from "./flight";
import { type Pitch, QUALITY } from "./hitting";

/** Base payout for a distance. Linear to the knee, then a gentle power curve. */
export const payoutFor = (ft: number): number =>
  ft <= E.kneeFt ? ft * E.perFoot : E.kneeFt * E.perFoot * (ft / E.kneeFt) ** E.exponent;

export interface PayLine {
  label: string;
  amount: number;
}
export interface Payout {
  lines: PayLine[];
  comboMultiplier: number;
  earnMultiplier: number;
  doubled: boolean;
  total: number;
}

export function payout(
  f: Flight,
  pitch: Pick<Pitch, "bonus" | "name">,
  bestFt: number,
  seenBiomes: number,
): Payout {
  const ft = f.feet;
  const base = payoutFor(ft);
  const lines: PayLine[] = [{ label: "Distance", amount: base }];
  const add = (label: string, amount: number) => {
    if (amount >= 1) lines.push({ label, amount });
  };
  const q = QUALITY[f.launch.quality];
  add(`${q.label.replace(/!/g, "")} contact`, base * (q.pay - 1));
  if (f.launch.crit) add("Critical hit", base * 0.2);
  add(`${pitch.name} bonus`, base * pitch.bonus * (f.stats.skills.has("reader") ? SK.reader : 1));
  // Pickups scale with how far out they were found, so they matter at every stage.
  const pick = f.stats.pickups * payoutFor(Math.max(f.coinFt, Math.min(ft, 400)));
  add(`${f.coins} ${f.coins === 1 ? "coin" : "coins"}`, f.coins * Math.max(2, pick * E.coinShare));
  add(
    `${f.gems} ${f.gems === 1 ? "jackpot" : "jackpots"}`,
    f.gems * Math.max(12, pick * E.gemShare),
  );
  // The two lines above are the pickups.
  if (f.event === "golden")
    add(
      "Golden Hour",
      (f.coins * Math.max(2, pick * E.coinShare) + f.gems * Math.max(12, pick * E.gemShare)) *
        (EVENT_RULES.golden.worth - 1),
    );
  add("Stunts", f.interactions * base * E.interactionShare);
  if (bestFt > 0 && ft > bestFt) add("New record", (base - payoutFor(bestFt)) * E.recordShare);
  let found = 0;
  for (let i = seenBiomes + 1; i <= f.furthestBiome; i++)
    found += payoutFor(BIOMES[i].ft) * E.discoveryShare;
  add("New places", found);
  const so = () => lines.reduce((s, l) => s + l.amount, 0);
  if (f.stats.skills.has("rainCheck") && bestFt > 0 && ft < bestFt * SK.rainCheck.below)
    add("Rain Check", so() * SK.rainCheck.pay);
  if (f.stats.skills.has("journey"))
    add("Golden Journey", so() * Math.min(SK.journey.most, f.furthestBiome) * SK.journey.each);
  const rush = f.stats.forms.goldrush ?? 0;
  if (f.stats.uniques.has("goldrush") && bestFt > 0 && ft > bestFt * (rush === 2 ? 0.9 : 1))
    add("Gold Rush", so() * EVOLVE.goldrush.power[rush]);

  const comboMultiplier = 1 + Math.min(E.comboCap, f.maxCombo) * E.comboStep;
  const subtotal = so();
  const total = Math.floor(subtotal * comboMultiplier * f.stats.earn * (f.doubled ? 2 : 1));
  return { lines, comboMultiplier, earnMultiplier: f.stats.earn, doubled: f.doubled, total };
}

/** Two significant figures, so prices read well. */
export const tidy = (raw: number): number => {
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / mag) * mag;
};

export const upgradeCost = (u: UpgradeDef, level: number) => costAt(u.base, u.growth, level);

/** Cost of up to `want` levels, limited by the cap and by `budget`. */
export function bulkCost(
  u: UpgradeDef,
  level: number,
  want: number,
  budget = Infinity,
): { levels: number; cost: number } {
  let levels = 0;
  let cost = 0;
  while (levels < want && level + levels < u.max) {
    const next = upgradeCost(u, level + levels);
    if (cost + next > budget) break;
    cost += next;
    levels++;
  }
  return { levels, cost };
}

/** Prices follow the payout curve at the item's unlock distance, so they stay in step with income. */
export const itemPrice = (i: ItemDef): number => {
  if (i.unlockFt === 0) return 0;
  return tidy(payoutFor(i.unlockFt) * RARITY[i.rarity].priceFactor * E.gearPrice);
};

/** Hall of Fame rings for a career that reached `bestFt`. */
export const ringsFor = (bestFt: number): number =>
  bestFt < PRESTIGE.unlockFt ? 0 : Math.floor(2 + Math.log10(bestFt / PRESTIGE.unlockFt) * 2.5);
