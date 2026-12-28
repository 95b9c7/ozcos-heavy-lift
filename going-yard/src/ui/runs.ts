import { ABILITIES, ABILITY, type AbilityId } from "../config/abilities";
import { BIOMES } from "../config/biomes";
import {
  DAILY_TOKENS,
  FIRST_TOKENS,
  MODE,
  MODES,
  MODES_AT,
  type ModeId,
  TWISTS,
} from "../config/modes";
import { CHALLENGE, CHALLENGES, challengeTokens } from "../config/challenges";
import { RANKS } from "../config/ranks";
import { rankBadge } from "./career";
import { PACK } from "../config/packs";
import { abbreviate as num, feet } from "../core/format";
import type { Game } from "../game";
import {
  type Plan,
  type Run,
  SandboxRun,
  type Swing,
  TrickRun,
  challengePlan,
  dailyPlan,
  dayKey,
  freePlan,
  newSandbox,
} from "../sim/modes";
import type { Flight } from "../sim/flight";
import { type RunResult, modeLevel } from "../state/modes";
import { packArt } from "./art";
import { icon } from "./icons";

const stars = (n: number, big = false) =>
  `<span class="stars ${big ? "big-stars" : ""}" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < n ? "on" : ""}">${icon("star")}</i>`).join("")}</span>`;
const POWERS = [1, 2, 5, 20];
const GRAVITY: [string, number][] = [
  ["Normal", 1],
  ["Light", 0.5],
  ["Moon", 0.2],
];

/** The Modes screen, and everything shown during and after a run. */
export class RunsUI {
  private readonly setup = newSandbox();

  constructor(
    private readonly game: Game,
    private readonly bar: HTMLElement,
    private readonly landing: HTMLElement,
    private readonly sheet: HTMLElement,
    private readonly hooks: {
      draw: () => void;
      show: (...names: string[]) => void;
      clear: () => void;
      leave: () => void;
      open: () => void;
      count: (el: HTMLElement, to: number) => void;
    },
  ) {}
  private get save() {
    return this.game.progress.data;
  }
  private get open(): boolean {
    return this.save.allTimeFt >= MODES_AT;
  }
  /** Modes that end at the first bounce have no use for the Power Bounce lights. */
  get noBounces(): boolean {
    const m = this.game.run?.plan.mode;
    return m === "derby" || m === "target";
  }

  act(a: string, v: string): boolean {
    const { game, setup } = this;
    switch (a) {
      case "run":
        this.begin(freePlan(v as ModeId, this.seed(), modeLevel(this.save, v as ModeId)));
        return true;
      case "trial":
        if (CHALLENGE[v] && this.game.progress.rank >= CHALLENGE[v].rank)
          this.begin(challengePlan(v));
        else game.audio.deny();
        return true;
      case "daily":
        this.begin(dailyPlan(v || dayKey()));
        return true;
      case "sandbox":
        game.audio.tap();
        this.hooks.leave();
        game.startSandbox({ ...setup, powers: [...setup.powers] });
        return true;
      case "leave-run":
        game.audio.tap();
        this.hooks.leave();
        game.home();
        this.hooks.open();
        return true;
      case "box-power":
        setup.power = Number(v);
        break;
      case "box-gravity":
        setup.gravity = Number(v);
        break;
      case "box-endless":
        setup.endless = !setup.endless;
        break;
      case "box-ability": {
        const at = setup.powers.indexOf(v as AbilityId);
        if (at >= 0) setup.powers.splice(at, 1);
        else {
          if (setup.powers.length >= 2) setup.powers.shift();
          setup.powers.push(v as AbilityId);
        }
        break;
      }
      default:
        return false;
    }
    game.audio.tap();
    this.hooks.draw();
    return true;
  }
  /** The start menu is a select, so it arrives as a change rather than a click. */
  input(t: HTMLInputElement | HTMLSelectElement): boolean {
    if (t.name !== "box-start") return false;
    this.setup.start = Number(t.value);
    return true;
  }
  private seed(): number {
    return (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  }
  private begin(plan: Plan): void {
    if (!this.open) return this.game.audio.deny();
    this.game.audio.tap();
    this.hooks.leave();
    this.game.startRun(plan);
  }

  // -------------------------------------------------------------------- menus

  /** Appears on the home screen once there is somewhere to go. */
  homeButton(): string {
    if (!this.open) return "";
    const key = dayKey();
    const done = this.save.modes.daily[key];
    const m = MODE[dailyPlan(key).mode].name;
    return `<button class="modes-go" data-a="open" data-v="modes">${icon("modes")}<b>Modes</b><span>${done ? `Today: ${m}` : `New today: ${m}`}</span>${stars(done?.stars ?? 0)}</button>`;
  }

  private twist(plan: Plan): string {
    const t = TWISTS[plan.twist];
    const bits = [
      ...(plan.twist === "none" ? [] : [`<li><b>${t.name}</b> ${t.blurb}</li>`]),
      ...(plan.powers.length
        ? [`<li><b>Powers</b> ${plan.powers.map((p) => ABILITY[p].name).join(" and ")}</li>`]
        : []),
    ];
    return bits.length ? `<ul class="twist">${bits.join("")}</ul>` : "";
  }
  private goals(plan: Plan): string {
    const unit = MODE[plan.mode].unit;
    return `<p class="goals">${plan.goals.map((g, i) => `<span>${icon("star")}${i + 1}<b>${feet(g)}</b></span>`).join("")}<small>${unit === "done" ? "tricks done" : unit}</small></p>`;
  }

  panel(): string {
    const m = this.save.modes;
    if (!this.open)
      return `<div class="scroll"><p class="need">${icon("lock")} Clear the wall, 300 ft, to open Modes</p></div>`;
    const key = dayKey();
    const plan = dailyPlan(key);
    const def = MODE[plan.mode];
    const today = m.daily[key];
    const date = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    const left = [0, 1, 2].filter((i) => i >= (today?.stars ?? 0));
    const prize = left.length
      ? `Up to ${left.reduce((n, i) => n + DAILY_TOKENS[i], 0)} tokens, coins and a pack still to win today`
      : "All three stars won. Play again to beat your score";
    const daily = `<section class="daily"><header>${icon("calendar")}<div><h3>Daily challenge</h3><p>${date}</p></div>${stars(today?.stars ?? 0)}</header>
      <h4>${def.name}</h4><p>${def.how}</p>${this.twist(plan)}${this.goals(plan)}
      <p class="soft">${prize}${today ? `. Your best: ${feet(today.score)}` : ""}</p>
      <button class="big" data-a="daily" data-v="${key}">${today ? "Try again" : "Play today's"}</button></section>`;
    const cards = MODES.filter((d) => d.id !== "long")
      .map((d) => {
        const best = m.best[d.id];
        const level = modeLevel(this.save, d.id);
        const line =
          d.id === "trick"
            ? `Set ${level + 1}`
            : best
              ? `Best ${feet(best)} ${d.unit}`
              : "Not played yet";
        const first = FIRST_TOKENS[m.stars[d.id]];
        return `<li class="mode"><div class="up-ic">${icon(d.icon)}</div><div class="up-text"><h3>${d.name}</h3><p>${d.blurb}</p><p class="mode-line">${stars(m.stars[d.id])}<b>${line}</b></p>${first ? `<p class="soft">Next star: ${first} tokens${m.stars[d.id] === 2 ? " and a pack" : ""}</p>` : ""}</div>
          <button class="price go" data-a="run" data-v="${d.id}" aria-label="Play ${d.name}">Play</button></li>`;
      })
      .join("");
    return `<div class="scroll">${daily}
      ${this.trials()}<h3 class="sub">Play any time</h3><p class="lead">Everyone gets the same club gear here, so your score is all skill. Your own gear, coins and records stay as they are.</p><ul class="ups mode-list">${cards}</ul>${this.sandbox()}</div>`;
  }

  /** Career challenges, up to the first rank still ahead. */
  private trials(): string {
    const { rank } = this.game.progress;
    const next = CHALLENGES.find((c) => c.rank > rank)?.rank;
    const won = this.save.trials;
    const rows = CHALLENGES.filter((c) => c.rank <= rank)
      .reverse()
      .map((c) => {
        const n = won[c.id] ?? 0;
        return `<li class="mode"><div>${rankBadge(c.rank)}</div><div class="up-text"><h3>${c.name}</h3><p>${c.text}</p><p class="mode-line">${stars(n)}<b>${MODE[c.mode].name}</b></p>${n < 3 ? `<p class="soft">Next star: ${challengeTokens(c.rank, n)} tokens${n === 2 ? " and a pack" : ""}</p>` : ""}</div>
          <button class="price go" data-a="trial" data-v="${c.id}" aria-label="Play ${c.name}">Play</button></li>`;
      })
      .join("");
    return `<h3 class="sub">Career challenges</h3><p class="lead">Set pieces in the big ballparks, with club gear. Every star pays once.</p>${rows ? `<ul class="ups mode-list">${rows}</ul>` : ""}${next ? `<p class="need">${icon("lock")} Two more at ${RANKS[next - 1].name}</p>` : ""}`;
  }

  private sandbox(): string {
    const s = this.setup;
    const seg = (a: string, list: [string, number][], now: number, label: string) =>
      `<p class="box-label">${label}</p><div class="seg" role="group" aria-label="${label}">${list.map(([n, v]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v === now}">${n}</button>`).join("")}</div>`;
    const places = BIOMES.filter((b, i) => i > 0 && b.ft <= this.save.allTimeFt);
    return `<h3 class="sub">Sandbox</h3><section class="box"><p>Your gear with the rules bent. <b>Nothing here counts:</b> no coins, records, awards or packs.</p>
      ${seg(
        "box-power",
        POWERS.map((p) => [`×${p}`, p]),
        s.power,
        "Hitting power",
      )}${seg("box-gravity", GRAVITY, s.gravity, "Gravity")}
      <p class="box-label">Powers, up to two</p><div class="picks">${ABILITIES.map((a) => `<button data-a="box-ability" data-v="${a.id}" aria-pressed="${s.powers.includes(a.id)}" aria-label="${a.name}" style="--c:${a.color}">${icon(a.id)}</button>`).join("")}</div>
      <label class="set"><span>Start the ball in</span><select name="box-start"><option value="0">Home field</option>${places.map((b) => `<option value="${b.ft}" ${b.ft === s.start ? "selected" : ""}>${b.name}</option>`).join("")}</select></label>
      <button class="flip" data-a="box-endless" data-v="" aria-pressed="${s.endless}">Endless Power Bounces<i></i></button>
      <button class="big alt" data-a="sandbox" data-v="">Open the sandbox</button></section>`;
  }

  // ------------------------------------------------------------------- in play

  /** The strip across the top between swings. */
  strip(last: Swing | null): void {
    const run = this.game.run;
    if (!run) return;
    const tricks =
      run instanceof TrickRun
        ? `<ul>${run.objectives.map((o) => `<li class="${o.have >= o.need ? "done" : ""}"><span>${o.text}</span><b>${o.have >= o.need ? icon("check") : o.place ? "" : `${Math.min(o.have, o.need)}/${o.need}`}</b></li>`).join("")}</ul>`
        : "";
    const first =
      run.used === 0 && !tricks && !(run instanceof SandboxRun)
        ? `<p>${MODE[run.plan.mode].how}</p>`
        : "";
    this.bar.innerHTML = `<div><b>${run.progress}</b><span>${run.tally}</span></div>${tricks}${first}`;
    if (last) this.bar.classList.add("bad");
    else this.bar.classList.remove("bad");
  }

  /** Trick Shot progress during the flight, with a cheer as each one is done. */
  live(f: Flight, box: HTMLElement): void {
    const run = this.game.run;
    const list = run instanceof TrickRun ? run.live(f) : [];
    const key = list.map((o) => Math.min(o.have, o.need)).join();
    if (box.dataset.k === key && box.childElementCount === list.length) return;
    const before = box.querySelectorAll(".done").length;
    const fresh = f.time < 0.05;
    box.dataset.k = key;
    box.innerHTML = list
      .map(
        (o) =>
          `<div class="tag ${o.have >= o.need ? "done" : ""}">${o.short}${o.have >= o.need ? icon("check") : ` <b>${o.place ? "…" : `${o.have}/${o.need}`}</b>`}</div>`,
      )
      .join("");
    if (!fresh && box.querySelectorAll(".done").length > before) this.game.audio.achievement();
  }

  landed(s: Swing): void {
    this.hooks.show("landed");
    this.hooks.clear();
    this.landing.innerHTML = `<div class="final run ${s.tone}"><b>${s.title}</b><span>${s.detail}</span></div>`;
  }

  /** Shown while paused in the middle of a run. */
  leaveButtons(): string {
    const run = this.game.run;
    if (!run) return "";
    return run instanceof SandboxRun
      ? `<button class="big alt small" data-a="leave-run" data-v="">Leave the sandbox</button>`
      : `<button class="big alt small" data-a="leave-run" data-v="">Leave this run</button><p class="lead">Leaving now scores nothing.</p>`;
  }

  results(run: Run, r: RunResult): void {
    this.hooks.show("results");
    this.hooks.clear();
    const d = MODE[run.plan.mode];
    const daily = run.plan.daily;
    const trick = run instanceof TrickRun;
    const trial = run.plan.challenge ? CHALLENGE[run.plan.challenge] : null;
    const next = run.plan.goals.find((g) => g > r.score);
    const head = trick
      ? r.stars === 3
        ? "Set cleared"
        : `${r.stars} of 3`
      : `${feet(r.score)} <small>${d.unit}</small>`;
    const more = next ? next - r.score : 0;
    const again = trial ? "Finish all three to win it" : "Finish all three for the next set";
    const line = trick
      ? r.stars === 3
        ? trial
          ? "All three, and they'll talk about it for years"
          : "The next set is harder"
        : again
      : r.record
        ? `New best! Was ${feet(r.previousBest)}`
        : more
          ? `${feet(more)} more for ${r.stars + 1} ${r.stars ? "stars" : "star"}`
          : r.previousBest && !trial
            ? `Best ${feet(Math.max(r.previousBest, r.score))}`
            : "Three stars!";
    const news = [
      ...(r.xp
        ? [`<li class="pk">${icon("trophy")}<span><b>${r.xp} Career XP</b></span></li>`]
        : []),
      ...(r.tokens
        ? [
            `<li class="pk">${icon("token")}<span><b>${r.tokens} tokens</b> for ${r.newStars === 1 ? "a new star" : `${r.newStars} new stars`}</span></li>`,
          ]
        : []),
      ...(r.pack
        ? [
            `<li class="pk">${packArt(r.pack)}<span><b>${PACK[r.pack].name}</b> for the third star</span></li>`,
          ]
        : []),
    ].join("");
    const rows = trick
      ? run.objectives.map(
          (o) =>
            `<tr><td>${o.text}</td><td>${o.have >= o.need ? "Done" : o.place ? "Not yet" : `${o.have}/${o.need}`}</td></tr>`,
        )
      : run.log.map(
          (s, i) =>
            `<tr class="${s.tone}"><td>${d.id === "survival" ? `Swing ${i + 1}` : i + 1}. ${s.title}</td><td>${s.detail}</td></tr>`,
        );
    this.sheet.innerHTML = `
      <div class="res-head"><span class="chip" style="--c:#f7c331">${daily ? "Daily: " : ""}${trial?.name ?? d.name}</span><h2>${head}</h2>${stars(r.stars, true)}<p>${line}</p></div>
      <div class="scroll">${news ? `<ul class="news">${news}</ul>` : ""}<table class="pay log"><tbody>${rows.join("")}</tbody></table></div>
      <div class="earned">${icon("coin")}<b data-c="coins">0</b><span>${r.coins || (!daily && !trial) ? "earned" : trial ? "challenges pay in tokens" : "today's stars are already paid"}</span></div>
      <div class="two"><button class="big alt" data-a="open" data-v="modes">Modes</button><button class="big" data-a="${daily ? "daily" : trial ? "trial" : "run"}" data-v="${daily ?? trial?.id ?? d.id}">Again</button></div>
      <div class="links"><button class="link" data-a="home" data-v="">Clubhouse</button>${r.pack ? `<button class="link" data-a="open" data-v="packs">Open packs</button>` : ""}</div>`;
    this.hooks.count(this.sheet.querySelector<HTMLElement>("[data-c=coins]")!, r.coins);
  }
}
