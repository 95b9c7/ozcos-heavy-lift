import { ABILITY, type AbilityId } from "../config/abilities";
import { ACHIEVEMENTS } from "../config/achievements";
import { BIOMES } from "../config/biomes";
import { GEAR } from "../config/cards";
import { ITEM } from "../config/equipment";
import { MODES } from "../config/modes";
import { PACK } from "../config/packs";
import { RANKS, type RankDef, rankAt } from "../config/ranks";
import { CHALLENGES } from "../config/challenges";
import { STADIUMS } from "../config/stadiums";
import { abbreviate as num, feet } from "../core/format";
import { total } from "../sim/xp";
import { type AttemptResult, upcoming } from "../state/progress";
import type { SaveData } from "../state/save";
import { packArt } from "./art";
import { icon } from "./icons";

export type CareerView = "rank" | "awards" | "stats";

/** A home-plate patch with the rank's number. Counted from 1. */
export function rankBadge(rank: number): string {
  const { color } = RANKS[rank - 1];
  const pips = Array.from({ length: Math.min(3, Math.ceil(rank / 3)) }, (_, i, all = 3) => {
    const n = Math.min(all, Math.ceil(rank / 3));
    return `<circle cx="${32 + (i - (n - 1) / 2) * 9}" cy="45" r="3" fill="#ffe08a"/>`;
  }).join("");
  return `<svg class="badge" viewBox="0 0 64 64" aria-hidden="true"><path d="M7 7h50v31L32 60 7 38z" fill="#1b2036" stroke="#1b2036" stroke-width="7" stroke-linejoin="round"/><path d="M8 8h48v29.500L32 58 8 37.500z" fill="#fff6e3"/><path d="M12 12h40v23.700L32 52.800 12 35.700z" fill="${color}"/><text x="32" y="37" text-anchor="middle">${rank}</text>${pips}</svg>`;
}
/** How far through the current rank, 0 to 1. Full at the top. */
export function rankProgress(xp: number): number {
  const n = rankAt(xp);
  const next = RANKS[n + 1];
  return next ? (xp - RANKS[n].xp) / (next.xp - RANKS[n].xp) : 1;
}
const prizes = (r: RankDef): string[] => [
  ...(CHALLENGES.some((c) => RANKS[c.rank - 1] === r)
    ? [`${icon("modes")}<span><b>Two career challenges</b></span>`]
    : []),
  ...STADIUMS.filter((s) => s.rank && RANKS[s.rank - 1] === r).map(
    (s) => `${icon("park")}<span><b>${s.name}</b>, a new home field</span>`,
  ),
  ...(r.xp ? [`${icon("powers")}<span><b>2</b> skill points</span>`] : []),
  ...(r.item
    ? [`${icon("gear")}<span><b>${ITEM[r.item].name}</b>, only from this rank</span>`]
    : []),
  ...(r.tier
    ? [
        `${packArt(r.tier)}<span><b>${(r.packs ?? 1) > 1 ? `${r.packs} × ` : ""}${PACK[r.tier].name}</b></span>`,
      ]
    : []),
  ...(r.tokens ? [`${icon("token")}<span><b>${r.tokens}</b> tokens</span>`] : []),
];
const whole = (n: number) => Math.floor(n).toLocaleString("en-US");

export const careerTabs = (view: CareerView): string =>
  `<div class="seg" role="group" aria-label="Career section">${(
    [
      ["rank", "Rank"],
      ["awards", "Awards"],
      ["stats", "Stats"],
    ] as const
  )
    .map(
      ([v, l]) =>
        `<button data-a="career" data-v="${v}" aria-pressed="${view === v}">${l}</button>`,
    )
    .join("")}</div>`;

export function rankPanel(d: SaveData): string {
  const n = rankAt(d.xp);
  const next = RANKS[n + 1];
  const soon = upcoming(d)
    .map(
      (u) =>
        `<li>${icon(u.icon)}<span>${u.kind}<br><b>${u.name}</b></span><strong>${feet(u.ft)} ft</strong></li>`,
    )
    .join("");
  const ladder = RANKS.map((r, i) => {
    const state = i < n ? "done" : i === n ? "now" : "";
    return `<li class="rung ${state}">${rankBadge(i + 1)}<div><h3>${r.name}</h3><p>${i ? `${whole(r.xp)} XP` : "Where everyone starts"}</p>${
      prizes(r).length
        ? `<ul>${prizes(r)
            .map((x) => `<li>${x}</li>`)
            .join("")}</ul>`
        : ""
    }</div>${i <= n ? icon("check") : ""}</li>`;
  }).join("");
  return `<div class="scroll"><section class="rank-card">${rankBadge(n + 1)}<div><h3>${RANKS[n].name}</h3><div class="goal"><i style="transform:scaleX(${rankProgress(d.xp).toFixed(3)})"></i></div><p>${next ? `${whole(next.xp - d.xp)} XP to ${next.name}` : `${whole(d.xp)} XP. The top of the ladder`}</p></div></section>
    <p class="lead">Clean swings, Power Bounces, combos, new places, awards and mode stars all earn Career XP. A Hall of Fame induction never takes it away.</p>
    <h3 class="sub">The ladder</h3><ul class="ladder">${ladder}</ul>${soon ? `<h3 class="sub">Coming up by distance</h3><ul class="ways">${soon}</ul>` : ""}</div>`;
}

export function awardsPanel(d: SaveData): string {
  const stamps = BIOMES.map((b, i) => {
    const seen = d.allTimeFt >= b.ft;
    const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
    return `<li class="${seen ? "seen" : ""}" style="--a:${hex(b.sky[0])};--b:${hex(b.sky[1])};--g:${hex(b.ground[0])}"><i></i><b>${seen ? b.name : "???"}</b><span>${i ? feet(b.ft) + " ft" : "Home"}</span></li>`;
  }).join("");
  const list = [...ACHIEVEMENTS]
    .sort((a, b) => Number(d.achievements.includes(a.id)) - Number(d.achievements.includes(b.id)))
    .map((a) => {
      const done = d.achievements.includes(a.id);
      const [v, g] = a.at(d);
      const k = done ? 1 : Math.min(1, v / g);
      return `<li class="up ${done ? "done" : ""}"><div class="up-ic">${icon(done ? "check" : "trophy")}</div><div class="up-text"><h3>${a.name}</h3><p>${a.goal}</p>${done ? "" : `<div class="goal"><i style="transform:scaleX(${k})"></i></div>`}</div><span class="reward">${icon("coin")}<b>${num(a.coins)}</b>${a.item ? `<small>+ ${ITEM[a.item].name}</small>` : ""}</span></li>`;
    })
    .join("");
  return `<div class="scroll"><h3 class="sub">Places seen</h3><ul class="stamps">${stamps}</ul><h3 class="sub">${d.achievements.length} of ${ACHIEVEMENTS.length} awards</h3><ul class="ups">${list}</ul></div>`;
}

const top = (counts: Record<string, number>): string | undefined =>
  Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
const clock = (s: number): string =>
  s < 3600
    ? `${Math.floor(s / 60)} min`
    : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

/** Every lifetime figure, in groups. Exported on its own so a test can read it. */
export function lifetime(d: SaveData): [string, [string, string][]][] {
  const s = d.stats;
  const l = d.loot;
  const bat = top(d.bats);
  const power = top(d.powers as Record<string, number>);
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const n = (v: number) => (v < 100_000 ? whole(v) : num(v));
  return [
    [
      "At the plate",
      [
        ["Hits", n(s.attempts)],
        ["Strikes", n(s.misses)],
        ["Home runs", n(s.homeRuns)],
        ["Perfect hits", n(s.perfects)],
        ["Legendary hits", n(s.legendaries)],
        ["Critical hits", n(s.crits)],
      ],
    ],
    [
      "In the air",
      [
        ["Longest hit", `${feet(d.allTimeFt)} ft`],
        ["Average hit", `${feet(s.attempts ? s.totalFt / s.attempts : 0)} ft`],
        ["Total distance", `${feet(s.totalFt)} ft`],
        ["Top speed", `${n(s.topMph)} mph`],
        ["Highest", `${n(s.topAltitude * 3.28)} ft`],
        ["Best combo", n(s.bestCombo)],
        ["Power Bounces", n(s.powerBounces)],
        ["Sweet Bounces", n(s.sweets)],
        ["Stunts", n(s.stunts)],
        ["Things smashed", n(s.smashes)],
        ["World events", n(sum(d.events as Record<string, number>))],
      ],
    ],
    [
      "Clubhouse",
      [
        ["Coins earned", num(s.totalCoins)],
        ["Coins spent", num(s.coinsSpent)],
        ["Packs opened", n(sum(l.opened))],
        ["Cards found", n(Object.keys(l.seen).length)],
        ["Legendary pulls", n(l.pulled.legendary)],
        ["Mythic pulls", n(l.pulled.mythic)],
        ["Tokens earned", n(l.tokensEarned)],
        ["Cards crafted", n(l.crafted)],
      ],
    ],
    [
      "Career",
      [
        ["Rank", RANKS[rankAt(d.xp)].name],
        ["Career XP", n(d.xp)],
        ["Inductions", n(d.inductions)],
        ["Rings", n(d.rings)],
        ["Favorite bat", bat ? (GEAR[bat]?.name ?? "None yet") : "None yet"],
        ["Favorite power", power ? ABILITY[power as AbilityId].name : "None yet"],
        ["Time played", clock(s.seconds)],
      ],
    ],
    [
      "Mode records",
      [
        ...MODES.map((m): [string, string] => [
          m.name,
          d.modes.best[m.id]
            ? m.id === "trick"
              ? `${d.modes.best.trick} ${d.modes.best.trick === 1 ? "set" : "sets"}`
              : `${feet(d.modes.best[m.id])} ${m.unit}`
            : "Not played",
        ]),
        ["Daily challenges", n(d.modes.dailies)],
      ],
    ],
  ];
}
export function statsPanel(d: SaveData): string {
  const counted = Object.values(d.bats).reduce((a, b) => a + b, 0);
  const late =
    d.stats.attempts > counted
      ? `<p class="lead">Coins spent, sweet bounces, stunts, favorites and time played started counting ${counted ? `${whole(counted)} ${counted === 1 ? "hit" : "hits"} ago` : "just now"}. Everything else covers your whole career.</p>`
      : "";
  return `<div class="scroll">${late}${lifetime(d)
    .map(
      ([title, rows]) =>
        `<h3 class="sub">${title}</h3><dl class="facts life">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`,
    )
    .join("")}</div>`;
}

/** Career XP on the results screen. The bar grows from where it stood before the hit. */
export function xpRow(r: AttemptResult): string {
  const gain = total(r.xp);
  const now = r.xpBefore + gain;
  const was = rankAt(r.xpBefore);
  const up = rankAt(now) > was;
  return `<section class="xp" style="--from:${up ? 0 : rankProgress(r.xpBefore).toFixed(3)};--to:${rankProgress(now).toFixed(3)}">${rankBadge(rankAt(now) + 1)}<div><p><b>${RANKS[rankAt(now)].name}</b><strong>+${whole(gain)} XP</strong></p><div class="goal"><i></i></div><small>${r.xp.map((l) => `${l.label} ${l.xp}`).join(" · ")}</small></div></section>`;
}

/** The promotion card, covering every rank since the last one shown. */
export function promotion(from: number, to: number): string {
  const r = RANKS[to - 1];
  const won = RANKS.slice(from, to).flatMap(prizes);
  return `<div class="promo-in"><p class="promo-top">Promoted</p><div class="promo-badge"><i></i>${rankBadge(to)}</div><h2>${r.name}</h2>
    <ul class="news">${won.map((w) => `<li>${w}</li>`).join("")}</ul>
    <p class="promo-next">${to < RANKS.length ? `Next: ${RANKS[to].name} at ${whole(RANKS[to].xp)} XP` : "There is nothing above this. You are the ladder now."}</p>
    <button class="big" data-a="promoted" data-v="">Keep swinging</button></div>`;
}
