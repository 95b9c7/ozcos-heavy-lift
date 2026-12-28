import { ABILITY } from "../config/abilities";
import { BUILD_NAME, GOALS, type GoalId } from "../config/builds";
import { SLOTS, type Slot } from "../config/equipment";
import { abbreviate as num, feet } from "../core/format";
import type { Game } from "../game";
import { type Advice, advise } from "../sim/advisor";
import { outfit, resolve, wornGear } from "../sim/gear";
import { type PlayerStats, computeStats } from "../sim/stats";
import * as builds from "../state/builds";
import type { SaveData } from "../state/save";
import { icon } from "./icons";

type Shown = {
  key: Exclude<Figure, "uniques" | "skills">;
  name: string;
  as: "times" | "share" | "count";
};
/** The figures a build changes, in the order a player would care. */
const FIGURES: Shown[] = [
  { key: "power", name: "Launch power", as: "times" },
  { key: "precision", name: "Sweet spot", as: "times" },
  { key: "control", name: "Launch control", as: "share" },
  { key: "crit", name: "Crit chance", as: "share" },
  { key: "critPower", name: "Crit power", as: "share" },
  { key: "aero", name: "Aerodynamics", as: "times" },
  { key: "bounce", name: "Bounce", as: "share" },
  { key: "roll", name: "Roll", as: "times" },
  { key: "earn", name: "Earnings", as: "times" },
  { key: "pickups", name: "Coin value", as: "times" },
  { key: "boost", name: "Power-ups", as: "share" },
  { key: "env", name: "World boosts", as: "share" },
  { key: "tough", name: "Obstacle resistance", as: "share" },
  { key: "charges", name: "Extra Power Bounces", as: "count" },
];
type Figure = Exclude<keyof PlayerStats, "forms" | "uniques" | "skills">;
const show = (v: number, as: Shown["as"]) =>
  as === "times" ? `×${v.toFixed(2)}` : as === "share" ? `${Math.round(v * 100)}%` : String(v);
/** Every figure that differs between two outfits. */
export function figures(a: PlayerStats, b: PlayerStats): string {
  return FIGURES.map(({ key, name, as }) => {
    const from = show(a[key], as);
    const to = show(b[key], as);
    if (from === to) return "";
    return `<li><span>${name}</span><b class="${b[key] > a[key] ? "plus" : "minus"}">${from} → ${to}</b></li>`;
  }).join("");
}
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const BODY = SLOTS.filter((s) => !s.cosmetic);

/** Saved outfits, and the advisor that finds them. */
export class BuildsUI {
  private open: GoalId | "" = "";
  private naming = false;
  private rested = 0;
  private job: { goal: GoalId; run: Generator<number, Advice>; done: number } | null = null;
  private advice: { goal: GoalId; result: Advice } | null = null;

  constructor(
    private readonly game: Game,
    private readonly hooks: { draw: () => void; toast: (t: string, kind?: string) => void },
  ) {}
  private get save(): SaveData {
    return this.game.progress.data;
  }

  /** Leaving the screen drops any search. Nothing was changed by it. */
  stop(): void {
    this.job = null;
    this.advice = null;
    this.naming = false;
  }

  act(a: string, v: string): boolean {
    const { audio, progress } = this.game;
    const goal = v as GoalId;
    const wear = () => {
      if (this.game.phase === "home") this.game.engine.dress(outfit(this.save));
      audio.buy();
    };
    switch (a) {
      case "build":
        this.stop();
        this.open = this.open === goal ? "" : goal;
        audio.tap();
        break;
      case "build-wear":
        if (progress.change((s) => builds.putOn(s, goal)).result) wear();
        else audio.deny();
        break;
      case "build-save":
        progress.change((s) => builds.keep(s, goal));
        this.hooks.toast(`Saved to ${builds.buildOf(this.save, goal).name}`);
        audio.buy();
        break;
      case "build-name":
        this.naming = !this.naming;
        audio.tap();
        break;
      case "build-find":
        this.advice = null;
        this.job = { goal, run: advise(this.save, goal), done: 0 };
        this.rested = 0;
        audio.tap();
        // After this redraw, so the progress bar is there.
        setTimeout(() => this.work());
        break;
      case "build-stop":
        this.stop();
        audio.tap();
        break;
      case "build-take": {
        const r = this.advice?.result;
        if (!r) return true;
        progress.change((s) => builds.keep(s, goal, r.gear, r.powers) && builds.putOn(s, goal));
        this.advice = null;
        wear();
        break;
      }
      default:
        return false;
    }
    this.hooks.draw();
    if (a === "build" || a === "build-find") this.show();
    return true;
  }
  /** Brings the open build up the screen, so its answer is not below the fold. */
  private show(): void {
    const calm = this.save.settings.reducedMotion;
    document
      .querySelector(".build:has(.build-body)")
      ?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }

  input(t: HTMLInputElement): boolean {
    if (t.name !== "build-name" || !this.open) return false;
    this.game.progress.change((s) => builds.rename(s, this.open as GoalId, t.value));
    this.naming = false;
    this.hooks.draw();
    return true;
  }

  /** Runs the search in slices of a few milliseconds between frames. */
  private work(): void {
    const job = this.job;
    if (!job) return;
    const now = performance.now();
    // On a slow screen the gaps between slices are long, so each slice takes more of the time.
    const gap = this.rested ? now - this.rested : 0;
    const end = now + Math.min(70, Math.max(9, gap * 1.3));
    while (performance.now() < end) {
      const r = job.run.next();
      if (r.done) {
        this.job = null;
        this.advice = { goal: job.goal, result: r.value };
        this.game.audio.achievement();
        this.hooks.draw();
        this.show();
        return;
      }
      job.done = r.value;
    }
    const bar = document.querySelector<HTMLElement>("[data-job]");
    // The panel was closed or changed underneath.
    if (!bar) return this.stop();
    bar.style.transform = `scaleX(${Math.min(1, job.done)})`;
    this.rested = performance.now();
    setTimeout(() => this.work(), 4);
  }

  render(): string {
    const s = this.save;
    const rows = GOALS.map((g) => {
      const b = builds.buildOf(s, g.id);
      const on = builds.isOn(s, b);
      const open = this.open === g.id;
      return `<li class="build ${on ? "on" : ""}"><div class="build-head"><button class="build-open" data-a="build" data-v="${g.id}" aria-expanded="${open}"><b>${esc(b.name)}</b><span>${g.blurb}</span></button>${
        on
          ? `<span class="build-on">${icon("check")}On</span>`
          : b.gear
            ? `<button class="price alt" data-a="build-wear" data-v="${g.id}" aria-label="Wear ${esc(b.name)}">Wear</button>`
            : ""
      }</div>${b.gear ? this.strip(b.gear) : ""}${open ? this.detail(g.id) : ""}</li>`;
    }).join("");
    return `<div class="scroll"><p class="lead">Five outfits to save: gear, looks, powers and skills. Open one to fill it, or let the game test what you own.</p><ul class="builds">${rows}</ul></div>`;
  }

  private strip(gear: Record<Slot, string>): string {
    return `<div class="build-strip">${BODY.map(({ id, one }) => {
      const r = resolve(this.save.loot.items, gear[id]);
      const gone = !r || (!r.item && !this.save.owned.includes(r.def.id));
      return `<span class="thumb ${gone ? "gone" : `r-${r!.def.rarity}`}" ${gone ? "" : `data-thumb="${r!.def.id}"`} role="img" aria-label="${gone ? `${one}: no longer owned` : r!.def.name}"></span>`;
    }).join("")}</div>`;
  }

  private detail(goal: GoalId): string {
    const s = this.save;
    const b = builds.buildOf(s, goal);
    if (this.job?.goal === goal)
      return `<div class="build-body"><p><b>Testing your gear.</b> Every outfit takes the same simulated swings.</p><div class="goal"><i data-job style="transform:scaleX(${this.job.done})"></i></div><button class="big alt small" data-a="build-stop" data-v="">Stop</button></div>`;
    if (this.advice?.goal === goal) return this.answer(this.advice.result, goal);
    const o = builds.outfitOf(s, b);
    const now = computeStats(s);
    const diff = b.gear ? figures(now, computeStats({ ...s, equipped: o.gear })) : "";
    const name = this.naming
      ? `<label class="build-name">Name<input name="build-name" maxlength="${BUILD_NAME}" value="${esc(b.name)}" autocomplete="off"></label>`
      : "";
    return `<div class="build-body">${name}${
      b.gear
        ? `<h4>If you wear it now</h4>${diff ? `<ul class="diff">${diff}</ul>` : "<p>Same stats as what you have on.</p>"}<p>Powers: ${o.powers.map((p) => ABILITY[p].name).join(", ") || "none saved"}${b.skills ? `. Skills: ${b.skills.length || "none"}` : ""}</p>${o.missing.length ? `<p class="need">${o.missing.length} saved ${o.missing.length === 1 ? "piece is" : "pieces are"} gone. You'll keep what's on in ${o.missing.length === 1 ? "that slot" : "those slots"}.</p>` : ""}`
        : "<p>Nothing saved here yet.</p>"
    }<button class="big small" data-a="build-find" data-v="${goal}">Find my best gear</button>
      <div class="two"><button class="big alt small" data-a="build-save" data-v="${goal}">Save outfit</button><button class="big alt small" data-a="build-name" data-v="${goal}">Rename</button></div></div>`;
  }

  private answer(r: Advice, goal: GoalId): string {
    const s = this.save;
    const same =
      BODY.every(({ id }) => r.gear[id] === s.equipped[id]) &&
      r.powers.every((p) => s.loadout.includes(p));
    const line = (label: string, a: string, b: string, up: boolean) =>
      `<li><span>${label}</span><b class="${a === b ? "" : up ? "plus" : "minus"}">${a === b ? a : `${a} → ${b}`}</b></li>`;
    const typical = `<h4>Typical hit in testing</h4><ul class="diff">${line("Distance", `${feet(r.before.feet)} ft`, `${feet(r.after.feet)} ft`, r.after.feet > r.before.feet)}${line("Coins", num(r.before.coins), num(r.after.coins), r.after.coins > r.before.coins)}</ul>`;
    if (same)
      return `<div class="build-body"><p><b>You're already wearing the best it could find for this.</b></p>${typical}<button class="big small" data-a="build-save" data-v="${goal}">Save it here</button><button class="link" data-a="build-stop" data-v="">Back</button></div>`;
    const sets = wornGear(r.gear, s.loot.items)
      .sets.filter((x) => x.count > 1)
      .map((x) => `${x.set.name} ${x.count}`);
    return `<div class="build-body">${this.strip(r.gear)}<p>${BODY.map(({ id }) => resolve(s.loot.items, r.gear[id])!.def.name).join(", ")}</p>
      <p>Powers: ${r.powers.map((p) => ABILITY[p].name).join(", ") || "none"}${sets.length ? `. Sets: ${sets.join(", ")}` : ""}</p>${typical}
      <h4>Stats</h4><ul class="diff">${figures(computeStats(s), computeStats({ ...s, equipped: r.gear }))}</ul>
      <button class="big small" data-a="build-take" data-v="${goal}">Save and wear it</button><button class="link" data-a="build-stop" data-v="">No thanks</button></div>`;
  }
}
