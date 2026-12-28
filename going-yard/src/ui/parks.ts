import { BIOMES } from "../config/biomes";
import { STADIUMS, type StadiumDef, type StadiumId, stadiumNeeds } from "../config/stadiums";
import type { SaveData } from "../state/save";
import {
  DEPTHS,
  EMBLEMS,
  FEAT,
  FINISHES,
  type FinishId,
  HALL,
  finishOpen,
  placesOf,
} from "../config/hall";
import { PLACE, RULES, WORLDS, WORLD } from "../config/places";
import { icon } from "./icons";

const num = (n: number) => Math.floor(n).toLocaleString("en-US");
/** The skyline behind each fence, in a 100 by 60 frame with the ground at 44. */
const SHAPES: Record<StadiumId, string> = {
  field: "M6 44V22h2v-6h8v6h2v22zM58 44V24h26v20z",
  highschool: "M4 44V26h22v-9h14v9h22v18zM78 44V10h2v3h9v6h-9v25z",
  college: "M6 44V30l14-8 14 8v14zM44 44V14l7-11 7 11v30zM66 44V30l14-8 14 8v14z",
  minor:
    "M28 6a18 18 0 1 1-.1 0zm0 5a13 13 0 1 0 .1 0zM26 24h4l8 20h-4l-6-15-6 15h-4zM70 44V24l3-6V8h6v10l3 6v20z",
  major: "M0 44V14h10v8h12v-8h8v30zM36 30V8h28v22zM70 44V14h8v8h12v-8h10v30z",
  championship:
    "M0 44V22C8 6 30 2 50 2s42 4 50 20v22h-8V26C84 12 66 9 50 9S16 12 8 26v18zM44 26h12c0 6-2 9-5 10v4h4v4H45v-4h4v-4c-3-1-5-4-5-10z",
  hall: "M4 44V22h4v22zM14 44V22h4v22zM24 44V22h4v22zM2 16h28v5H2zM40 44V24c0-10 9-17 20-17s20 7 20 17v20zM88 44V22h4v22zM84 16h14v5H84z",
  lunar:
    "M6 44a15 15 0 0 1 30 0zM52 44V20c0-8 4-13 7-16 3 3 7 8 7 16v24zM46 44l6-12v12zM72 44l-6-12v12zM76 44a10 10 0 0 1 20 0z",
  cosmic:
    "M50 0a22 22 0 1 1-.1 0zm0 5a17 17 0 1 0 .1 0zM12 14l7 12-7 14-7-14zM88 14l7 12-7 14-7-14zM50 14l5 8-5 9-5-9z",
};
const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");

function picture(s: StadiumDef): string {
  const [top, low] = s.skin?.sky ?? BIOMES[0].sky;
  const night = !!s.skin?.stars;
  return `<svg class="park-pic" viewBox="0 0 100 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="g-${s.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(top)}"/><stop offset="1" stop-color="${hex(low)}"/></linearGradient></defs>
    <path d="M0 0h100v60H0z" fill="url(#g-${s.id})"/><path d="${SHAPES[s.id]}" fill="${hex(night ? s.trim : s.steel)}" fill-rule="evenodd" stroke="#1b2036" stroke-width="1.6"/>
    <path d="M0 40h100v6H0z" fill="${hex(s.wall)}"/><path d="M0 39h100v1.800H0z" fill="${hex(s.trim)}"/><path d="M0 45.500h100V60H0z" fill="${s.grass[0]}"/><path d="M0 50h100v4.500H0z" fill="${s.grass[1]}"/></svg>`;
}

/** The way out that Classic hits take. */
export function worldsPanel(d: SaveData): string {
  const cards = WORLDS.map((w) => {
    const shut = d.inductions < w.inductions;
    const on = d.world === w.id;
    const places = placesOf(w.id);
    const seen = places.filter((p) => d.visited.includes(p));
    const next = DEPTHS.find((f) => f.at(d)[0] < f.at(d)[1]);
    const more = shut
      ? `<p>${icon("lock")} ${w.inductions} inductions (you have ${d.inductions})</p>`
      : `<p>${w.text}</p>` +
        (places.length
          ? `<p class="postcards">${places.map((p) => (seen.includes(p) ? `<i style="--c:${hex(PLACE[p].sky[1])}">${PLACE[p].name}</i>` : `<i class="blank">?</i>`)).join("")}</p>`
          : w.id === "infinite"
            ? `<p><b>${num(d.yard)}</b> places deep${next ? `. Next prize at ${next.at(d)[1]}` : ""}</p>`
            : "");
    return `<li class="world ${shut ? "shut" : ""} ${on ? "on" : ""}" style="--c:${w.color}"><span class="orb">${icon(shut ? "lock" : w.icon)}</span><div><h3>${w.name}</h3>${more}</div>${shut ? "" : `<button class="price go" data-a="world" data-v="${w.id}" ${on ? "disabled" : ""} aria-label="${on ? `Hits go through ${w.name}` : `Send hits through ${w.name}`}">${on ? "Here" : "Go"}</button>`}</li>`;
  }).join("");
  return `<h3 class="sub">Where hits go</h3><p class="lead">Same distances, different places. Each one plays by a rule of its own. Modes always use The Way Out.</p><ul class="parks">${cards}</ul>`;
}

/** The Hall of Fame plaque, in the finish and with the mark the player chose. */
export function plaque(d: SaveData): string {
  const f = FINISHES[d.plaque.finish];
  const chooser = d.inductions
    ? `<div class="engrave" role="group" aria-label="Plaque">${(Object.keys(FINISHES) as FinishId[])
        .map((id) => {
          const open = finishOpen(id, d.inductions);
          const { metal, name } = FINISHES[id];
          return `<button data-a="finish" data-v="${id}" ${open ? "" : "disabled"} aria-pressed="${d.plaque.finish === id}" aria-label="${name} finish" style="--a:${metal[0]};--b:${metal[1]}">${open ? "" : icon("lock")}</button>`;
        })
        .join("")}</div><div class="engrave marks" role="group" aria-label="Emblem">${EMBLEMS.map(
        (e) =>
          `<button data-a="emblem" data-v="${e}" aria-pressed="${d.plaque.emblem === e}" aria-label="${e === "hall" ? "Ring" : e === "derby" ? "Bat" : e === "crit" ? "Bolt" : e[0].toUpperCase() + e.slice(1)} emblem">${icon(e)}</button>`,
      ).join("")}</div>`
    : "";
  const title = [...HALL].reverse().find((t) => t.inductions <= d.inductions);
  return `<div class="plaque ${d.plaque.finish}" style="--a:${f.metal[0]};--b:${f.metal[1]};--t:${f.ink}">${icon(d.plaque.emblem)}<b>${num(d.rings)}</b><span>${d.rings === 1 ? "ring" : "rings"} · ${d.inductions} induction${d.inductions === 1 ? "" : "s"}</span>${title ? `<small>${title.name}</small>` : ""}</div>${chooser}`;
}
/** What the next inductions open. */
export function hallTiers(d: SaveData): string {
  return `<h3 class="sub">Hall tiers</h3><ol class="tiers">${HALL.map((t) => {
    const done = t.inductions <= d.inductions;
    const gift = t.world
      ? `${WORLD[t.world].text}, and ${t.finish === "infinite" ? "an" : "a"} ${FINISHES[t.finish].name.toLowerCase()} plaque`
      : "The Hall of Fame Grounds, The Immortal bat, and your own plaque";
    return `<li class="${done ? "done" : ""}"><b>${done ? icon("check") : t.inductions}</b><div><h4>${t.name}</h4><p>${gift}</p></div></li>`;
  }).join("")}</ol>`;
}

/** Home fields to choose from. Looks only. */
export function parksPanel(d: SaveData): string {
  const cards = STADIUMS.map((s) => {
    const need = stadiumNeeds(s.id, d);
    const on = d.park === s.id;
    return `<li class="park ${need ? "shut" : ""} ${on ? "on" : ""}">${picture(s)}<div><h3>${s.name}</h3><p>${need ? `${icon("lock")} ${need}` : s.text}</p></div>${need ? "" : `<button class="price go" data-a="park" data-v="${s.id}" ${on ? "disabled" : ""} aria-label="${on ? `${s.name} is your home field` : `Play at ${s.name}`}">${on ? "Home" : "Move in"}</button>`}</li>`;
  }).join("");
  return `<h3 class="sub">Home field</h3><p class="lead">Ballparks change the view, the crowd and your walk-up music. The ball flies the same from all of them.</p><ul class="parks">${cards}</ul>`;
}
