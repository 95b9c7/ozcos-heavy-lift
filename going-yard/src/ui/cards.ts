import { CARD, CARDS, type CardDef, SET, UNIQUES } from "../config/cards";
import {
  GEAR_KEYS,
  type ItemDef,
  RARITY,
  SLOT,
  STAT_NAMES,
  type StatKey,
  rankOf,
} from "../config/equipment";
import { EVOLVE, baseId } from "../config/evolve";
import { abbreviate as num } from "../core/format";
import {
  type GearItem,
  type Mods,
  formOf,
  itemMods,
  modValue,
  resolve,
  shapeOf,
} from "../sim/gear";
import type { SaveData } from "../state/save";
import { icon } from "./icons";

export const coins = (n: number) => `${icon("coin")}<b>${num(n)}</b>`;
export const tokens = (n: number) => `${icon("token")}<b>${num(n)}</b>`;
/** Crit power is stored on its own scale; everything else is a plain fraction. */
const scale = (k: StatKey) => (k === "critPower" ? 0.3 : 1);
export const statText = (k: StatKey, v: number): string => {
  const p = Math.round(v * scale(k) * 1000) / 10;
  return `${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(Math.abs(p) < 10 && p % 1 ? 1 : 0)}%`;
};
const byOrder = (a: StatKey, b: StatKey) => GEAR_KEYS.indexOf(a) - GEAR_KEYS.indexOf(b);

export const statList = (mods: Mods): string =>
  (Object.keys(mods) as StatKey[])
    .sort(byOrder)
    .map((k) => `<li><span>${STAT_NAMES[k]}</span><b>${statText(k, mods[k]!)}</b></li>`)
    .join("");

export const wornMods = (s: SaveData, slot: ItemDef["slot"]): { def: ItemDef; mods: Mods } => {
  const r = resolve(s.loot.items, s.equipped[slot])!;
  return { def: r.def, mods: r.item ? itemMods(r.item) : r.def.mods };
};
/** Every stat that differs, from what is worn now to `mods`. */
export function compare(from: Mods, to: Mods): string {
  const keys = [...new Set([...Object.keys(from), ...Object.keys(to)])] as StatKey[];
  return keys
    .sort(byOrder)
    .map((k) => {
      const d = (to[k] ?? 0) - (from[k] ?? 0);
      if (Math.abs(d) < 0.0005) return "";
      return `<li><span>${STAT_NAMES[k]}</span><b class="${d > 0 ? "plus" : "minus"}">${statText(k, d)}</b></li>`;
    })
    .join("");
}

const flag = (g: GearItem, s: SaveData) =>
  (Object.values(s.equipped).includes(g.id) ? `<em class="on">${icon("check")}</em>` : "") +
  (g.fresh ? `<em class="new">New</em>` : "") +
  (g.fav || g.lock
    ? `<em class="kept">${g.fav ? icon("star") : ""}${g.lock ? icon("lock") : ""}</em>`
    : "");

/** A small card for grids. */
export function mini(s: SaveData, g: GearItem, extra = ""): string {
  const c = shapeOf(g);
  const worn = Object.values(s.equipped).includes(g.id);
  return `<button class="mini r-${c.rarity} ${formOf(g) ? `form${formOf(g)}` : ""}" data-a="inspect" data-v="${g.id}" aria-label="${c.name}, ${RARITY[c.rarity].name} ${SLOT[c.slot].one}${g.level ? `, level ${g.level}` : ""}${worn ? ", equipped" : ""}${g.fresh ? ", new" : ""}">
    <span class="thumb" data-thumb="${c.id}"></span><span class="mini-name">${c.name}</span>
    ${g.level ? `<i class="lv">+${g.level}</i>` : ""}${flag(g, s)}${extra}</button>`;
}

/** The full trading card. Without a copy it shows the card's fixed facts only. */
export function bigCard(c: CardDef, g?: GearItem, hidden = false): string {
  const own = g ? itemMods(g) : c.mods;
  const no = CARDS.findIndex((x) => x.id === baseId(c.id)) + 1;
  const form = g ? formOf(g) : 0;
  const u = c.unique && {
    name: UNIQUES[c.unique].name,
    text: form ? EVOLVE[c.unique].texts[form - 1] : UNIQUES[c.unique].text,
  };
  const set = c.set && SET[c.set];
  return `<article class="card r-${c.rarity} ${form ? `form${form}` : ""} ${hidden ? "unseen" : ""}"><div class="card-in">
    <header><b>${hidden ? "Not found yet" : c.name}</b>${g?.level ? `<i>+${g.level}</i>` : ""}</header>
    <div class="art"><span class="thumb" data-thumb="${c.id}"></span>${rankOf(c.rarity) > 3 ? `<span class="foil"></span>` : ""}</div>
    <div class="ribbon"><span>${RARITY[c.rarity].name}</span><span>${SLOT[c.slot].one}</span></div>
    ${
      hidden
        ? `<p class="flavor">${SLOT[c.slot].job}</p>`
        : c.cosmetic
          ? `<p class="flavor">${c.blurb}</p><p class="flavor"><b>Looks only. No stats.</b></p>`
          : `<ul class="stats">${statList(own)}</ul>${u ? `<p class="uniq"><b>${u.name}</b> ${u.text}</p>` : `<p class="flavor">${c.blurb}</p>`}`
    }
    <footer>${set ? `<span class="setname" style="--s:${set.color}">${set.name}</span>` : "<span></span>"}<span>${no}/${CARDS.length}</span></footer></div></article>`;
}

/** One modifier with a bar showing how good its roll is. */
export function modRow(g: GearItem, i: number, picked: boolean): string {
  const [k, roll] = g.mods[i];
  const v = modValue(CARD[g.card].rarity, k, roll, g.level);
  return `<li><button class="mod" data-a="mod" data-v="${i}" aria-pressed="${picked}"><span>${STAT_NAMES[k]}</span><b>${statText(k, v)}</b><span class="roll" role="img" aria-label="Roll ${Math.round(roll * 100)} out of 100"><i style="width:${Math.max(4, roll * 100)}%"></i></span></button></li>`;
}
