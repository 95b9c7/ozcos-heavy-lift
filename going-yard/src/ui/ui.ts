import { ABILITIES, ABILITY, type AbilityId } from "../config/abilities";
import { ACHIEVEMENTS } from "../config/achievements";
import { POWER_BOUNCE, PRESTIGE, ringWeight } from "../config/balance";
import { ROUTE } from "../config/biomes";
import { TIPS } from "../config/tips";
import {
  ITEM,
  ITEMS,
  RARITY,
  SLOTS,
  STAT_NAMES,
  type Slot,
  type StatKey,
} from "../config/equipment";
import { UPGRADES, type UpgradeId } from "../config/upgrades";
import { abbreviate as num, feet } from "../core/format";
import type { Game } from "../game";
import { feetAt } from "../sim/distance";
import { itemPrice, ringsFor } from "../sim/economy";
import type { Carry, Flight } from "../sim/flight";
import { type Pitch, QUALITY, type Quality } from "../sim/hitting";
import {
  type AttemptResult,
  type BuyAmount,
  MAX_LOADOUT,
  nextMilestone,
  upcoming,
} from "../state/progress";
import type { Theme } from "../audio/themes";
import { EVENT, type EventDef } from "../config/events";
import { eventFor } from "../sim/events";
import { flightPath } from "./path";
import {
  type CareerView,
  awardsPanel,
  careerTabs,
  promotion,
  rankBadge,
  rankPanel,
  rankProgress,
  statsPanel,
  xpRow,
} from "./career";
import { RANKS } from "../config/ranks";
import { SKILL, SKILLS, type SkillId, type TreeId } from "../config/skills";
import { STADIUM, type StadiumId } from "../config/stadiums";
import { hallTiers, parksPanel, plaque, worldsPanel } from "./parks";
import { type Emblem, FEAT, FINISHES, type FinishId } from "../config/hall";
import { RULES, type WorldId } from "../config/places";
import { skillsPanel } from "./skills";
import { type Settings, SWITCHES, type Switch, exportSave, importSave } from "../state/save";
import { PACK_COLORS, PACK, type TierId } from "../config/packs";
import { outfit } from "../sim/gear";
import { packArt } from "./art";
import { coins, statText, tokens, wornMods } from "./cards";
import { icon } from "./icons";
import { BuildsUI } from "./builds";
import { LootUI } from "./loot";
import { RunsUI } from "./runs";

type Panel = "modes" | "upgrades" | "packs" | "gear" | "powers" | "awards" | "hall" | "settings";
const TITLES: Record<Panel, string> = {
  modes: "Modes",
  upgrades: "Upgrades",
  packs: "Packs",
  gear: "Gear",
  powers: "Powers",
  awards: "Career",
  hall: "Hall of Fame",
  settings: "Settings",
};
const pct = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;

/** How the ball was being carried, in the order it usually happens. */
const CARRIES: Record<Carry, { name: string; color: string }> = {
  bat: { name: "Off the bat", color: "#e8452c" },
  bounce: { name: "Bounces", color: "#8b95a5" },
  power: { name: "Power Bounces", color: "#f7c331" },
  stunt: { name: "Stunts", color: "#2f9a4d" },
  ability: { name: "Powers and gear", color: "#8f42d0" },
  roll: { name: "Rolling", color: "#b08a5a" },
};

/** All DOM. Reads progress and forwards intent to the game. Never touches the simulation. */
export class UI {
  panelOpen: Panel | null = null;
  private readonly el: Record<string, HTMLElement> = {};
  readonly loot: LootUI;
  private readonly builds: BuildsUI;
  readonly runs: RunsUI;
  private amount: BuyAmount = 1;
  private slot: Slot = "bat";
  private picked = "";
  private confirming = "";
  private view: CareerView = "rank";
  private promotedAt = 0;
  private skilling = false;
  private touring = false;
  private tree: TreeId = "power";
  private pickedSkill: SkillId | "" = "";
  private promoting: ReturnType<typeof setTimeout> | undefined;
  private shownText = new Map<HTMLElement, string>();
  private counters: {
    el: HTMLElement;
    from: number;
    to: number;
    t: number;
    d: number;
    f: (n: number) => string;
    tick: number;
  }[] = [];
  private hudAbilities = "";
  private lastError = "";
  private place_: ReturnType<typeof setTimeout> | undefined;
  private paused = false;
  private lastFocus: HTMLElement | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly game: Game,
  ) {
    root.innerHTML = `
      <div class="flash" data-e="flash"></div>
      <section class="home" data-e="home"></section>
      <section class="hud" data-e="hud" hidden>
        <div class="hud-top">
          <div class="board">
            <div class="feet"><b data-e="feet">0</b><span>ft</span></div>
            <div class="goal"><i data-e="goalBar"></i></div>
            <div class="goal-text"><span data-e="goalName"></span><span data-e="goalFt"></span></div>
          </div>
        </div>
        <div class="hud-side left"><div class="tag" data-e="where"></div><div class="tag weather" data-e="weather" hidden></div><div class="tag"><b data-e="mph">0</b> mph</div><div class="tag gap" data-e="gap" hidden></div><div class="tricks" data-e="tricks"></div></div>
        <div class="hud-side right"><div class="tag">${icon("coin")}<b data-e="picked">0</b></div><div class="found" data-e="found" hidden></div><div class="combo" data-e="combo" hidden></div></div>
        <div class="hud-bottom"><div class="charges" data-e="charges"></div><div class="abilities" data-e="abilities"></div></div>
      </section>
      <button class="round pause" data-e="pause" data-a="pause" aria-label="Pause" hidden>${icon("pause")}</button>
      <div class="runbar" data-e="runbar" hidden></div>
      <div class="ring" data-e="ring" hidden><i></i><u></u></div>
      <div class="call" data-e="call" role="status"></div>
      <div class="pops" data-e="pops" aria-hidden="true"></div>
      <div class="place" data-e="place"></div>
      <div class="hint" data-e="hint" role="status"></div>
      <section class="landed" data-e="landed" hidden></section>
      <section class="sheet" data-e="results" hidden role="dialog" aria-label="Results"></section>
      <section class="panel" data-e="panel" hidden role="dialog" aria-modal="true"></section>
      <section class="sheet-over" data-e="inspect" hidden role="dialog" aria-modal="true" aria-label="Card"></section>
      <section class="sheet-over promo" data-e="promo" hidden role="dialog" aria-modal="true" aria-label="Promotion"></section>
      <section class="opening" data-e="opening" hidden role="dialog" aria-modal="true" aria-label="Opening a pack"></section>
      <div class="toasts" data-e="toasts" role="status"></div>`;
    root.querySelectorAll<HTMLElement>("[data-e]").forEach((e) => (this.el[e.dataset.e!] = e));
    this.loot = new LootUI(game, this.el.inspect, this.el.opening, {
      draw: () => this.draw(),
      toast: (t, kind) => this.toast(t, kind),
      locker: () => this.open("gear"),
      closed: () => {
        this.draw();
        if (this.game.phase === "home" && !this.panelOpen) this.home();
      },
    });
    this.builds = new BuildsUI(game, {
      draw: () => this.draw(),
      toast: (t, kind) => this.toast(t, kind),
    });
    this.runs = new RunsUI(game, this.el.runbar, this.el.landed, this.el.results, {
      draw: () => this.draw(),
      show: (...n) => this.show(...n),
      clear: () => this.clearPlay(),
      leave: () => this.close(true),
      count: (el, to) => (this.counters = [{ el, from: 0, to, t: 0, d: 0.8, f: num, tick: 0 }]),
      open: () => this.open("modes"),
    });
    root.addEventListener("change", (e) => {
      const t = e.target as HTMLInputElement;
      if (!this.builds.input(t) && !this.runs.input(t)) this.loot.input(t);
    });
    root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-a]");
      if (b && !(b as HTMLButtonElement).disabled) this.act(b.dataset.a!, b.dataset.v ?? "");
    });
    // Abilities answer on touch-down, not on release.
    this.el.abilities.addEventListener("pointerdown", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-ability]");
      if (b) game.useAbility(b.dataset.ability as AbilityId);
    });
    root.addEventListener("input", (e) => this.input(e.target as HTMLInputElement));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!this.el.promo.hidden) this.act("promoted", "");
        else if (this.loot.sheetOpen) this.loot.closeSheet();
        else if (this.loot.opening.open)
          if (this.loot.opening.showingAll) this.loot.opening.finish();
          else this.loot.opening.all();
        else if (this.panelOpen) this.close();
      }
      if (e.key === "Tab" && this.top) this.trap(e, this.top);
      const n = Number(e.key) - 1;
      const id = game.progress.data.loadout[n];
      if (game.phase === "flight" && id && !ABILITY[id].auto) game.useAbility(id);
    });
    if (!game.progress.saves.available)
      this.toast("Progress can't be saved in this browser window", "bad");
    if (game.progress.saves.recovered)
      this.toast("Your save was damaged, so the last backup was restored");
    this.welcome();
  }

  /** The dialog in front, if any. */
  private get top(): HTMLElement | null {
    if (this.loot.sheetOpen) return this.el.inspect;
    if (this.loot.opening.open) return this.el.opening;
    if (!this.el.promo.hidden) return this.el.promo;
    return this.panelOpen ? this.el.panel : null;
  }
  /** Which arrangement of the soundtrack suits what is open. Null leaves it to the game. */
  get theme(): Theme | null {
    if (this.loot.opening.open) return "packs";
    if (!this.panelOpen) return null;
    return this.panelOpen === "packs" || this.panelOpen === "hall" ? this.panelOpen : "clubhouse";
  }
  get busy(): boolean {
    return !!this.top;
  }
  /** Rewards a loaded save was owed, and any pack whose cards were still being turned over. */
  private welcome(): void {
    const late = this.game.progress.late;
    const n = late.reduce((t, r) => t + r.packs, 0);
    if (n) this.toast(`Dugout Packs are here. You've already earned ${n}`);
    this.game.progress.late = [];
    if (this.game.progress.data.loot.reveal) this.loot.opening.start();
  }

  private text(e: HTMLElement, t: string): void {
    if (this.shownText.get(e) === t) return;
    this.shownText.set(e, t);
    e.textContent = t;
  }
  private show(...names: string[]): void {
    for (const n of ["home", "hud", "landed", "results"]) this.el[n].hidden = !names.includes(n);
    // A run can be left between pitches too. In Classic there is nothing to leave.
    this.el.pause.hidden = !names.includes("hud") && !(this.game.run && !names.length);
    this.el.runbar.hidden = !this.game.run || names.length > 0;
  }

  // -------------------------------------------------------------------- intents

  private act(a: string, v: string): void {
    const { game } = this;
    const p = game.progress;
    const audio = game.audio;
    audio.unlock();
    if (a === "view" || a === "open" || a === "close" || a === "play") this.builds.stop();
    if (this.builds.act(a, v) || this.loot.act(a, v) || this.runs.act(a, v)) return;
    switch (a) {
      case "play":
        audio.tap();
        this.close(true);
        this.show();
        game.play();
        break;
      case "where":
        audio.tap();
        this.touring = v === "places";
        this.draw();
        break;
      case "world":
        if (p.travelTo(v as WorldId)) {
          game.dress();
          audio.chime([67, 74, 79, 86], 0.08, 0.14);
          game.buzz(15);
        } else audio.deny();
        this.draw();
        break;
      case "finish":
        if (p.engrave({ finish: v as FinishId })) audio.tap();
        else audio.deny();
        this.draw();
        break;
      case "emblem":
        p.engrave({ emblem: v as Emblem });
        audio.tap();
        this.draw();
        break;
      case "park":
        if (p.moveTo(v as StadiumId)) {
          game.dress();
          audio.chime(STADIUM[p.data.park].tune, 0.09, 0.12);
          game.buzz(15);
        } else audio.deny();
        this.draw();
        break;
      case "powers":
        audio.tap();
        this.skilling = v === "skills";
        this.draw();
        break;
      case "tree":
        audio.tap();
        this.tree = v as TreeId;
        this.draw();
        break;
      case "skill":
        audio.tap();
        this.pickedSkill = v as SkillId;
        this.draw();
        break;
      case "learn":
        if (p.learn(v as SkillId)) {
          audio.buy();
          if (SKILL[v as SkillId].row === 3) audio.achievement();
          game.buzz(15);
        } else audio.deny();
        this.draw();
        break;
      case "forget":
        audio.tap();
        p.forget([v as SkillId]);
        this.draw();
        break;
      case "forget-tree":
        audio.tap();
        p.forget(SKILLS.filter((s) => s.tree === v).map((s) => s.id));
        this.draw();
        break;
      case "career":
        audio.tap();
        this.view = v as CareerView;
        this.draw();
        break;
      case "promoted":
        // A tap meant for what was underneath must not dismiss it.
        if (performance.now() - this.promotedAt < 500) break;
        audio.tap();
        this.el.promo.hidden = true;
        p.celebrated();
        if (this.lastFocus?.isConnected) this.lastFocus.focus({ preventScroll: true });
        break;
      case "home":
        audio.tap();
        game.home();
        break;
      case "open":
        audio.tap();
        this.open(v as Panel);
        break;
      case "close":
        audio.tap();
        this.close();
        break;
      case "pause":
        this.paused = true;
        game.setPaused(true);
        this.open("settings");
        break;
      case "amount":
        this.amount = v === "max" ? "max" : (Number(v) as 1 | 10);
        audio.tap();
        this.draw();
        break;
      case "upgrade":
        if (p.buyUpgrade(v as UpgradeId, this.amount)) {
          audio.buy();
          game.engine.batter.cheer = 0.5;
          this.celebrate();
          this.draw(v);
        } else audio.deny();
        break;
      case "spend": {
        const n = p.spendAll();
        if (n) {
          audio.buy();
          game.engine.batter.cheer = 0.5;
          this.toast(`${n} ${n === 1 ? "level" : "levels"} bought`);
        } else audio.deny();
        this.draw();
        break;
      }
      case "slot":
        this.slot = v as Slot;
        this.picked = "";
        audio.tap();
        this.draw();
        break;
      case "pick":
        this.picked = v;
        audio.tap();
        this.draw();
        break;
      case "buy":
        if (p.buyItem(v)) {
          audio.achievement();
          game.engine.dress(outfit(p.data));
          game.engine.batter.cheer = 0.8;
          this.toast(`${ITEM[v].name} is yours`);
          this.celebrate();
          this.draw();
        } else audio.deny();
        break;
      case "equip":
        if (p.equip(v)) {
          audio.buy();
          game.engine.dress(outfit(p.data));
          this.draw();
        }
        break;
      case "ability":
        if (p.toggleAbility(v as AbilityId)) audio.buy();
        else audio.deny();
        this.draw();
        break;
      case "confirm":
        this.confirming = v;
        audio.tap();
        this.draw();
        break;
      case "induct":
        if (p.induct()) {
          this.confirming = "";
          audio.induct();
          game.applySettings();
          this.close(true);
          game.home();
          this.flash("#f7c331");
          this.toast(
            `Welcome to the Hall. ${p.data.rings} rings, +${Math.round(ringWeight(p.data.rings) * PRESTIGE.earningsPerRing * 100)}% earnings`,
          );
        }
        break;
      case "reset":
        p.replace(p.saves.reset());
        this.confirming = "";
        game.applySettings();
        game.engine.setQuality(p.data.settings.quality);
        this.close(true);
        game.home();
        this.toast("Progress reset");
        break;
      case "quality":
        p.data.settings.quality = v as Settings["quality"];
        game.engine.setQuality(p.data.settings.quality);
        p.commit();
        this.draw();
        break;
      case "critical":
        game.previewCritical();
        break;
      case "export": {
        const box = this.el.panel.querySelector<HTMLTextAreaElement>("#save-code")!;
        box.value = exportSave(p.data);
        box.select();
        const ok = () => this.toast("Save code copied");
        navigator.clipboard
          ?.writeText(box.value)
          .then(ok, () => this.toast("Select the code and copy it"));
        break;
      }
      case "import": {
        const box = this.el.panel.querySelector<HTMLTextAreaElement>("#save-code")!;
        const s = importSave(box.value);
        if (!s) {
          audio.deny();
          this.toast("That isn't a Going Yard save code", "bad");
          break;
        }
        p.replace(s);
        game.applySettings();
        game.engine.setQuality(s.settings.quality);
        this.close(true);
        game.home();
        this.toast("Save loaded");
        this.welcome();
        break;
      }
    }
  }

  private input(t: HTMLInputElement): void {
    if (t.name === "find") return void this.loot.input(t);
    const s = this.game.progress.data.settings;
    if (t.name === "music" || t.name === "sfx") s[t.name] = Number(t.value) / 100;
    else if ((SWITCHES as readonly string[]).includes(t.name)) s[t.name as Switch] = t.checked;
    else return;
    this.game.applySettings();
    this.game.progress.commit();
  }

  private trap(e: KeyboardEvent, box: HTMLElement): void {
    const f = [...box.querySelectorAll<HTMLElement>("button:not(:disabled),input,textarea,select")];
    if (!f.length) return;
    const edge = e.shiftKey ? f[0] : f[f.length - 1];
    if (document.activeElement === edge || !box.contains(document.activeElement)) {
      e.preventDefault();
      (e.shiftKey ? f[f.length - 1] : f[0]).focus();
    }
  }

  // ----------------------------------------------------------------------- home

  home(): void {
    const p = this.game.progress;
    const d = p.data;
    this.show("home");
    this.clearPlay();
    const m = nextMilestone(d.bestFt, 0);
    const nav = (id: Panel, ic: string, label: string, badge: number | boolean = 0) =>
      `<button class="nav" data-a="open" data-v="${id}">${icon(ic)}<span>${label}</span>${badge ? `<em>${badge === true ? "!" : badge}</em>` : ""}</button>`;
    this.el.home.innerHTML = `
      <header class="bar"><div class="purse" aria-label="Coins">${coins(d.coins)}</div>
        ${d.rings ? `<div class="purse rings" style="--metal:${FINISHES[d.plaque.finish].metal[0]}" aria-label="Hall of Fame rings">${icon("hall")}<b>${num(d.rings)}</b></div>` : ""}
        <button class="rank-go" data-a="open" data-v="awards" aria-label="Career rank: ${RANKS[p.rank - 1].name}" style="--k:${rankProgress(d.xp).toFixed(3)}">${rankBadge(p.rank)}</button>
        <button class="round" data-a="open" data-v="settings" aria-label="Settings">${icon("settings")}</button></header>
      <h1 class="logo"><span>Going</span><span>Yard</span></h1>
      <div class="home-foot">
        <div class="record">${
          d.bestFt
            ? `<div><span>Record</span><b>${feet(d.bestFt)} ft</b></div><div class="goal"><i style="transform:scaleX(${m.progress})"></i></div><div class="goal-text"><span>Next: ${m.label}</span><span>${feet(m.ft)} ft</span></div>`
            : `<div><span>First swing</span><b>Clear the fence: 300 ft</b></div>`
        }</div>
        ${this.forecast("Next hit")}
        <div class="lineup"><button class="big play" data-a="play">Play ball</button>
        <button class="packs-go" data-a="open" data-v="packs" aria-label="Dugout Packs${this.loot.waiting ? `, ${this.loot.waiting} to open` : ""}">${packArt(this.bestPack())}<span>Packs</span>${this.loot.waiting ? `<em>${num(this.loot.waiting)}</em>` : ""}</button></div>
        ${this.runs.homeButton()}
        <nav>${nav("upgrades", "up", "Upgrades", p.affordableUpgrades)}${nav("gear", "gear", "Gear", this.loot.unseen || p.affordableItems)}${nav("powers", "powers", "Powers", p.canLearn ? p.skillPoints : 0)}${nav("awards", "trophy", "Career")}${nav("hall", "hall", "Hall", p.canInduct)}</nav>
      </div>`;
    this.promote();
  }

  /** The best pack waiting, or the plainest one if there are none. */
  private bestPack(): TierId {
    const packs = this.game.progress.data.loot.packs;
    return (Object.keys(packs) as TierId[]).filter((t) => packs[t] > 0).at(-1) ?? "rookie";
  }

  /** A pack was caught mid-flight. It joins the others beside the coin count. */
  pack(t: TierId, count: number): void {
    const f = this.el.found;
    f.hidden = false;
    f.innerHTML = `${packArt(t)}<b>${count > 1 ? `×${count}` : ""}</b>`;
    f.style.setProperty("--p", PACK_COLORS[t]);
    f.classList.remove("bump");
    void f.offsetWidth;
    f.classList.add("bump");
  }

  private clearPlay(): void {
    this.el.call.innerHTML = this.el.pops.innerHTML = "";
    this.el.place.className = "place";
    this.el.hint.className = "hint";
    this.el.ring.hidden = true;
    this.counters.length = 0;
  }

  // ------------------------------------------------------------------- gameplay

  pitch(p: Pitch): void {
    this.show();
    this.clearPlay();
    if (this.game.run) return this.runs.strip(null);
    if (this.game.progress.data.stats.attempts < 3)
      this.hint("Tap when the white ring meets the gold one", 3600);
    else if (p.kind !== "fastball") this.hint(p.name, 1300);
  }

  /** `lead` is seconds until the ideal tap. */
  timingRing(lead: number | null, flight: number, at: { x: number; y: number } | null): void {
    const r = this.el.ring;
    r.hidden = lead === null || lead < -0.14;
    if (lead === null || !at || r.hidden) return;
    r.style.transform = `translate(${at.x}px,${at.y}px)`;
    (r.firstElementChild as HTMLElement).style.transform =
      `scale(${1 + Math.max(-0.35, (lead / flight) * 2.6)})`;
    r.classList.toggle("now", Math.abs(lead) < 0.045);
  }

  timing(error: number, q: Quality): void {
    const ms = Math.round(Math.abs(error) * 1000);
    this.lastError = ms < 1 ? "Dead on" : `${ms} ms ${error < 0 ? "early" : "late"}`;
    this.el.ring.hidden = true;
    if (q !== "miss" && Math.abs(error) > 0.02 && !["perfect", "legendary"].includes(q))
      this.el.call.dataset.ms = `${Math.round(Math.abs(error) * 1000)} ms ${error < 0 ? "early" : "late"}`;
    else delete this.el.call.dataset.ms;
  }

  strike(why: string): void {
    this.el.call.innerHTML = `<div class="shout bad">Strike!<small>${why}</small></div>`;
  }

  contact(q: Quality, crit: boolean): void {
    const c = this.el.call;
    this.el.hint.className = "hint";
    const sub = crit ? "Critical hit" : (c.dataset.ms ?? "");
    c.innerHTML = `<div class="shout ${q}" style="--c:${QUALITY[q].color}">${QUALITY[q].label}${sub ? `<small>${sub}</small>` : ""}</div>`;
  }

  flash(color: string): void {
    if (this.game.progress.data.settings.reducedMotion) return;
    const f = this.el.flash;
    f.style.background = color;
    f.classList.remove("go");
    void f.offsetWidth;
    f.classList.add("go");
  }

  flight(f: Flight): void {
    this.show("hud");
    this.hudAbilities = "";
    this.el.found.hidden = true;
    const ev = f.event && EVENT[f.event];
    this.el.weather.hidden = !ev;
    if (ev) {
      this.el.weather.innerHTML = `${icon(ev.icon)}${ev.name}`;
      this.el.weather.style.setProperty("--ev", ev.color);
    }
    this.el.combo.hidden = f.combo < 2;
    this.live(f, 0);
  }

  live(f: Flight, mph: number): void {
    const { run } = this.game;
    const best = this.game.progress.data.bestFt;
    const ft = f.feet;
    this.text(this.el.mph, num(mph));
    this.text(this.el.picked, String(f.coins + f.gems * 8));
    this.text(this.el.where, ROUTE[f.furthestBiome].name);
    if (run) {
      const h = run.hud(f);
      this.text(this.el.feet, h.value);
      this.el.goalBar.style.transform = `scaleX(${h.bar.toFixed(3)})`;
      this.text(this.el.goalName, h.left);
      this.text(this.el.goalFt, h.right);
    } else {
      const m = nextMilestone(ft, best);
      this.text(this.el.feet, feet(ft));
      this.el.goalBar.style.transform = `scaleX(${m.progress.toFixed(3)})`;
      this.text(this.el.goalName, m.label);
      this.text(this.el.goalFt, `${feet(m.ft)} ft`);
    }
    this.el.feet.parentElement!.classList.toggle("best", !run && best > 0 && ft > best);
    this.runs.live(f, this.el.tricks);
    this.el.charges.hidden = this.runs.noBounces;
    const pips = String(f.charges);
    if (this.el.charges.dataset.n !== pips) {
      this.el.charges.dataset.n = pips;
      this.el.charges.setAttribute("aria-label", `${pips} Power Bounces left`);
      this.el.charges.innerHTML = Array.from(
        { length: Math.max(POWER_BOUNCE.baseCharges, f.charges) },
        (_, i) => `<i class="${i < f.charges ? "on" : ""}"></i>`,
      ).join("");
    }
    const key = [...f.uses].map(([id, n]) => id + n + ((f.cooldown.get(id) ?? 0) > 0)).join();
    if (key !== this.hudAbilities) {
      this.hudAbilities = key;
      this.el.abilities.innerHTML = [...f.uses]
        .map(([id, n]) => {
          const a = ABILITY[id];
          return `<button data-ability="${id}" class="power" style="--c:${a.color}" ${n <= 0 ? "disabled" : ""} aria-label="${a.name}">${icon(id)}<span>${a.auto ? "Auto" : a.name.split(" ")[0]}</span></button>`;
        })
        .join("");
    }
  }

  combo(n: number): void {
    const c = this.el.combo;
    c.hidden = n < 2;
    c.innerHTML = `<b>${n}</b><span>combo</span>`;
    c.style.setProperty("--heat", String(Math.min(1, n / 20)));
    c.classList.remove("bump");
    void c.offsetWidth;
    c.classList.add("bump");
  }

  pop(text: string, kind: "good" | "bad" | "gold" | "ability", color = ""): void {
    const p = document.createElement("div");
    p.className = "pop " + kind;
    p.textContent = text;
    if (color) p.style.setProperty("--c", color);
    p.style.setProperty("--r", `${(Math.random() - 0.5) * 8}deg`);
    const box = this.el.pops;
    box.append(p);
    while (box.children.length > 3) box.firstChild!.remove();
    setTimeout(() => p.remove(), 1000);
  }

  place(index: number, isNew: boolean): void {
    const b = ROUTE[index];
    const e = this.el.place;
    const rules = [b.rule, b.twist]
      .map((r) => (r ? `<i style="--ev:${RULES[r].color}">${RULES[r].name}</i>` : ""))
      .join("");
    e.innerHTML = `${isNew ? "<small>New place</small>" : ""}<b>${b.name}</b><span>${b.blurb}</span>${rules}`;
    e.className = "place";
    void e.offsetWidth;
    e.className = "place on";
    clearTimeout(this.place_);
    this.place_ = setTimeout(() => (e.className = "place"), isNew ? 2300 : 1300);
  }

  /** Announces the world event as the pitcher gets ready. */
  /** The ballpark's name, as the batter walks up. */
  arrive(name: string): void {
    this.hint(name, 1500);
  }
  event(d: EventDef): void {
    const e = this.el.place;
    e.innerHTML = `<small>World event</small><b>${d.name}</b><span>${d.text}</span>`;
    e.style.setProperty("--ev", d.color);
    e.className = "place event";
    void e.offsetWidth;
    e.className = "place event on";
    clearTimeout(this.place_);
    this.place_ = setTimeout(() => (e.className = "place event"), 2000);
  }
  /** Feet ahead of the ghost, or behind it. Null when there is none. */
  gap(ft: number | null): void {
    const g = this.el.gap;
    g.hidden = ft === null;
    if (ft === null) return;
    g.classList.toggle("ahead", ft >= 0);
    this.text(g, `Ghost ${ft >= 0 ? "+" : "−"}${feet(Math.abs(ft))} ft`);
  }

  hint(t: string, ms = 2600): void {
    const h = this.el.hint;
    h.textContent = t;
    h.className = "hint on";
    setTimeout(() => h.textContent === t && (h.className = "hint"), ms);
  }

  landed(r: AttemptResult): void {
    this.show("landed");
    this.el.hint.className = "hint";
    this.el.place.className = "place";
    const isRecord = r.record && r.previousBest > 0;
    this.el.landed.innerHTML = `<div class="final ${isRecord ? "rec" : ""}">${isRecord ? "<em>New record</em>" : r.homeRun ? "<em>Home run</em>" : ""}<b>${feet(r.ft)}</b><span>feet</span></div>`;
  }

  results(r: AttemptResult, f: Flight): void {
    this.show("results");
    this.clearPlay();
    const p = this.game.progress;
    const q = QUALITY[f.launch.quality];
    const m = nextMilestone(p.data.bestFt, 0);
    const n = p.affordableUpgrades + p.affordableItems;
    const soon = upcoming(p.data).find((u) => u.kind !== "New place");
    const waiting = this.loot.waiting;
    const extra = [
      ...r.found.map(
        (t) =>
          `<li class="pk">${packArt(t)}<span>Caught a <b>${PACK[t].name}</b> on the way</span></li>`,
      ),
      ...r.rewards.map(
        (g) =>
          `<li class="pk">${g.tier ? packArt(g.tier) : icon("token")}<span><b>${this.loot.prize(g)}</b> ${g.label}</span></li>`,
      ),
      ...r.discovered
        .slice(-2)
        .map((d) => `<li>${icon("up")}<span>Discovered <b>${d}</b></span></li>`),
      ...r.abilities.map(
        (a) => `<li>${icon(a)}<span>New power: <b>${ABILITY[a].name}</b></span></li>`,
      ),
      ...r.achievements.map(
        (a) =>
          `<li>${icon("trophy")}<span><b>${a.name}</b> ${a.goal}${a.item ? `. Won: ${ITEM[a.item].name}` : ""}</span><strong>+${num(a.coins)}</strong></li>`,
      ),
    ].join("");
    this.el.results.innerHTML = `
      <div class="res-head"><span class="chip" style="--c:${q.color}">${q.label.replace(/!/g, "")}${f.launch.crit ? " · Critical" : ""}</span>
        <h2><b data-c="ft">0</b> ft</h2>
        <p>${r.record ? (r.previousBest ? `New record! Old best ${feet(r.previousBest)} ft` : "Your first record") : `Record ${feet(r.previousBest)} ft`}</p></div>
      <div class="scroll">
        ${xpRow(r)}${this.tip()}${extra ? `<ul class="news">${extra}</ul>` : ""}
        <table class="pay"><tbody>${r.pay.lines.map((l) => `<tr><td>${l.label}</td><td>${num(l.amount)}</td></tr>`).join("")}
          <tr class="mult"><td>Combo × earnings${r.pay.doubled ? " × double" : ""}</td><td>×${(r.pay.comboMultiplier * r.pay.earnMultiplier * (r.pay.doubled ? 2 : 1)).toFixed(2)}</td></tr></tbody></table>
        ${this.game.path ? flightPath(this.game.path.mine, this.game.path.rival) : ""}${this.travel(f)}<dl class="facts"><div><dt>Top speed</dt><dd>${num(r.topMph)} mph</dd></div><div><dt>Peak height</dt><dd>${num(r.topAltitude * 3.28)} ft</dd></div><div><dt>Stunts</dt><dd>${f.interactions}</dd></div><div><dt>Best combo</dt><dd>${f.maxCombo}</dd></div>${p.data.settings.details ? this.details(f) : ""}</dl>
      </div>
      <div class="earned">${icon("coin")}<b data-c="coins">0</b><span>earned</span></div>
      <div class="next"><div class="goal"><i style="transform:scaleX(${m.progress})"></i></div><div class="goal-text"><span>Next: ${m.label}</span><span>${feet(m.ft)} ft</span></div>${soon ? `<div class="goal-text soft"><span>${soon.kind}: ${soon.name}</span><span>${feet(soon.ft)} ft</span></div>` : ""}</div>
      ${this.forecast("Up next")}<div class="two"><button class="big alt" data-a="open" data-v="upgrades">Upgrade${n ? `<em>${n}</em>` : ""}</button><button class="big" data-a="play">Again</button></div>
      <div class="links"><button class="link" data-a="home">Clubhouse</button>${waiting ? `<button class="link" data-a="open" data-v="packs">Open ${waiting === 1 ? "your pack" : `${num(waiting)} packs`}</button>` : ""}</div>`;
    const c = (k: string) => this.el.results.querySelector<HTMLElement>(`[data-c=${k}]`)!;
    this.counters = [
      { el: c("ft"), from: 0, to: r.ft, t: 0, d: 0.5, f: feet, tick: 0 },
      { el: c("coins"), from: 0, to: r.pay.total, t: -0.25, d: 0.8, f: num, tick: 0 },
    ];
    if (r.achievements.length) setTimeout(() => this.game.audio.achievement(), 500);
    this.promoteSoon();
  }

  /** After the numbers have counted up, if the player is still looking at them. */
  promoteSoon(): void {
    clearTimeout(this.promoting);
    this.promoting = setTimeout(() => {
      if (this.game.phase === "results" && !this.panelOpen) this.promote();
    }, 1500);
  }
  private forecast(when: string): string {
    const id = eventFor(this.game.progress.data);
    if (!id) return "";
    const e = EVENT[id];
    return `<p class="forecast" style="--ev:${e.color}">${icon(e.icon)}<span><b>${when}: ${e.name}</b>${e.text}</span></p>`;
  }
  /** At most one new tip per hit, and each only ever once. */
  private tip(): string {
    const p = this.game.progress;
    const t = TIPS.find((x) => !p.data.tips.includes(x.id) && x.when(p.data));
    if (!t) return "";
    p.data.tips.push(t.id);
    p.commit();
    return `<p class="coach">${icon(t.icon)}<span>${t.text}</span></p>`;
  }
  /** Where the distance came from, as shares of the ground covered. */
  private travel(f: Flight): string {
    const all = Object.values(f.reach).reduce((a, b) => a + b, 0) || 1;
    const parts = (Object.keys(CARRIES) as Carry[])
      .map((k) => ({ ...CARRIES[k], share: f.reach[k] / all }))
      .filter((x) => x.share >= 0.01);
    return `<h3 class="sub">What carried it</h3><div class="travel" aria-hidden="true">${parts.map((x) => `<i style="flex:${x.share.toFixed(3)};background:${x.color}"></i>`).join("")}</div><ul class="travel-key">${parts.map((x) => `<li><i style="background:${x.color}"></i>${x.name} <b>${Math.round(x.share * 100)}%</b></li>`).join("")}</ul>`;
  }
  private details(f: Flight): string {
    const l = f.launch;
    const facts: [string, string][] = [
      ["Launch", `${num(l.speed * 2.24)} mph`],
      ["Angle", `${Math.round((l.angle * 180) / Math.PI)}°`],
      ["Timing", this.lastError],
      ["In play", `${f.time.toFixed(1)} s`],
      ["Bounces", String(f.bounces)],
      ["Power Bounces", `${f.powerBounces}${f.sweetBounces ? `, ${f.sweetBounces} sweet` : ""}`],
      ["Off the bat", `${feet(feetAt(f.carryX))} ft`],
      ["Smashed", String(f.smashes)],
    ];
    return facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
  }

  frame(dt: number): void {
    for (const c of this.counters) {
      if (c.t >= c.d) continue;
      c.t = Math.min(c.d, c.t + dt);
      const k = Math.max(0, c.t / c.d);
      this.text(c.el, c.f(c.from + (c.to - c.from) * (1 - (1 - k) ** 3)));
      const step = Math.floor(k * 12);
      if (step > c.tick) {
        c.tick = step;
        this.game.audio.tick(step);
      }
    }
  }

  toast(t: string, kind = ""): void {
    const e = document.createElement("div");
    e.className = "toast " + kind;
    e.textContent = t;
    this.el.toasts.append(e);
    setTimeout(() => e.remove(), 3400);
  }

  // --------------------------------------------------------------------- panels

  open(p: Panel): void {
    if (!this.panelOpen) this.lastFocus = document.activeElement as HTMLElement;
    this.panelOpen = p;
    this.confirming = "";
    this.el.panel.hidden = false;
    this.el.panel.setAttribute("aria-label", TITLES[p]);
    this.el.panel.dataset.p = p;
    this.draw();
    this.el.panel.querySelector<HTMLElement>("[data-a=close]")?.focus({ preventScroll: true });
  }

  close(silent = false): void {
    if (!this.panelOpen) return;
    this.panelOpen = null;
    this.el.panel.hidden = true;
    if (this.paused) {
      this.paused = false;
      this.game.setPaused(false);
      return;
    }
    if (silent) return;
    if (this.game.phase === "home") this.home();
    if (this.game.phase === "results") {
      this.refreshLinks();
      this.promote();
    }
    if (this.lastFocus?.isConnected) this.lastFocus.focus({ preventScroll: true });
  }

  /** The results stay on screen behind a panel, so their pack link has to keep up. */
  private refreshLinks(): void {
    const b = this.el.results.querySelector<HTMLElement>("[data-v=packs]");
    const n = this.loot.waiting;
    if (b && n) b.textContent = `Open ${n === 1 ? "your pack" : `${num(n)} packs`}`;
    else b?.remove();
  }

  private celebrate(): void {
    const c = this.el.panel.querySelector(".purse");
    c?.classList.add("spend");
  }

  private get drawn(): string {
    return `${this.panelOpen} ${this.slot} ${this.loot.view} ${this.view} ${this.skilling} ${this.tree} ${this.touring}`;
  }
  private draw(bought = ""): void {
    if (!this.panelOpen) return;
    const scroll = this.el.panel.querySelector(".scroll")?.scrollTop ?? 0;
    const same = this.el.panel.dataset.drawn === this.drawn;
    const active = document.activeElement as HTMLElement | null;
    const focus =
      active && this.el.panel.contains(active) && active.dataset.a
        ? `[data-a="${active.dataset.a}"][data-v="${active.dataset.v ?? ""}"]`
        : "";
    const p = this.panelOpen;
    const body = {
      modes: () =>
        `<div class="seg" role="group" aria-label="Play section"><button data-a="where" data-v="" aria-pressed="${!this.touring}">Modes</button><button data-a="where" data-v="places" aria-pressed="${this.touring}">Places</button></div>` +
        (this.touring
          ? `<div class="scroll">${worldsPanel(this.game.progress.data)}${parksPanel(this.game.progress.data)}</div>`
          : this.runs.panel()),
      upgrades: () => this.upgrades(bought),
      packs: () => this.loot.packs(),
      gear: () =>
        this.loot.tabs() +
        {
          locker: () => this.loot.locker(),
          shop: () => this.gear(),
          builds: () => this.builds.render(),
          book: () => this.loot.book(),
        }[this.loot.view](),
      powers: () =>
        `<div class="seg" role="group" aria-label="Powers section"><button data-a="powers" data-v="" aria-pressed="${!this.skilling}">Powers</button><button data-a="powers" data-v="skills" aria-pressed="${this.skilling}">Skills${this.game.progress.canLearn ? `<em>${this.game.progress.skillPoints}</em>` : ""}</button></div>` +
        (this.skilling
          ? skillsPanel(this.game.progress.data, this.tree, this.pickedSkill)
          : this.powers()),
      awards: () => this.career(),
      hall: () => this.hall(),
      settings: () => this.settings(),
    }[p]();
    const canPlay =
      p !== "settings" &&
      p !== "modes" &&
      !(p === "powers" && this.skilling) &&
      this.game.phase !== "flight";
    this.el.panel.innerHTML = `<header class="bar"><h2>${TITLES[p]}</h2>${p === "packs" || p === "gear" ? `<div class="purse tk" aria-label="Clubhouse Tokens">${tokens(this.game.progress.data.loot.tokens)}</div>` : ""}<div class="purse" aria-label="Coins">${coins(this.game.progress.data.coins)}</div><button class="round" data-a="close" data-v="" aria-label="Close">${icon("close")}</button></header>${body}${canPlay ? `<footer><button class="big" data-a="play" data-v="">Play ball</button></footer>` : ""}`;
    this.el.panel.dataset.drawn = this.drawn;
    if (same) this.el.panel.querySelector(".scroll")!.scrollTop = scroll;
    this.loot.photos(this.el.panel);
    if (focus) this.el.panel.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  private upgrades(bought: string): string {
    const p = this.game.progress;
    const rows = UPGRADES.map((u) => {
      const level = p.data.upgrades[u.id];
      const full = level >= u.max;
      const q = p.quote(u.id, this.amount);
      const gain = Math.max(1, q.levels);
      return `<li class="up ${bought === u.id ? "bought" : ""}"><div class="up-ic">${icon(u.id)}</div>
        <div class="up-text"><h3>${u.name} <span>Lv ${level}</span></h3><p>${u.blurb}</p>
        <p class="delta">${u.show(u.value(level))}${full ? "" : ` <i>→</i> <b>${u.show(u.value(Math.min(u.max, level + gain)))}</b>`}</p></div>
        <button class="price" data-a="upgrade" data-v="${u.id}" ${full || !q.affordable ? "disabled" : ""} aria-label="${full ? `${u.name} is at max level` : `Buy ${gain} ${u.name} for ${num(q.cost)} coins`}">${full ? "Max" : `${coins(q.cost)}<small>+${gain}</small>`}</button></li>`;
    }).join("");
    const opts = ([1, 10, "max"] as BuyAmount[])
      .map(
        (a) =>
          `<button data-a="amount" data-v="${a}" aria-pressed="${this.amount === a}">${a === "max" ? "Max" : "×" + a}</button>`,
      )
      .join("");
    return `<div class="seg" role="group" aria-label="How many levels to buy">${opts}</div><div class="scroll"><button class="big alt small spend-all" data-a="spend" data-v="" ${p.affordableUpgrades ? "" : "disabled"}>Spread my coins</button><ul class="ups">${rows}</ul></div>`;
  }

  private gear(): string {
    const p = this.game.progress;
    const list = ITEMS.filter((i) => i.slot === this.slot);
    const worn = wornMods(p.data, this.slot);
    const sel = ITEM[this.picked] ?? ITEM[p.data.equipped[this.slot]] ?? list[0];
    const same = sel === worn.def;
    const tabs = SLOTS.filter((s) => !s.cosmetic)
      .map(
        (s) =>
          `<button data-a="slot" data-v="${s.id}" aria-pressed="${s.id === this.slot}">${s.name}</button>`,
      )
      .join("");
    const cards = list
      .map((i) => {
        const st = p.itemState(i);
        return `<button class="item ${st} ${i === sel ? "sel" : ""}" style="--r:${RARITY[i.rarity].color}" data-a="pick" data-v="${i.id}" aria-label="${i.name}, ${RARITY[i.rarity].name}, ${st === "poor" ? "not affordable yet" : st}">
          <span class="thumb" data-thumb="${i.id}"></span><span class="item-name">${i.name}</span>${st === "equipped" ? `<em class="on">${icon("check")}</em>` : st === "locked" ? `<em>${icon("lock")}</em>` : st === "buyable" ? `<em class="can">!</em>` : ""}</button>`;
      })
      .join("");
    const st = p.itemState(sel);
    const keys = [
      ...new Set([...Object.keys(sel.mods), ...(same ? [] : Object.keys(worn.mods))]),
    ] as StatKey[];
    const stats = keys
      .map((k) => {
        const a = sel.mods[k] ?? 0;
        const d = a - (worn.mods[k] ?? 0);
        return `<li><span>${STAT_NAMES[k]}</span><b>${a ? statText(k, a) : "0%"}</b>${!same && Math.abs(d) > 0.0005 ? `<i class="${d > 0 ? "plus" : "minus"}">${d > 0 ? "▲" : "▼"} ${statText(k, Math.abs(d)).slice(1)}</i>` : ""}</li>`;
      })
      .join("");
    const action =
      st === "equipped"
        ? `<button class="big alt" disabled>Equipped</button>`
        : st === "owned"
          ? `<button class="big" data-a="equip" data-v="${sel.id}">Equip</button>`
          : st === "locked"
            ? `<p class="need">${icon("lock")} ${sel.rings ? `Hall of Fame induction ${sel.rings}` : sel.feat ? `${sel.feat.startsWith("tour") ? "See" : "Infinite Yard:"} ${FEAT[sel.feat].name.replace(/^A/, "a")}` : sel.rank ? `Career rank: ${RANKS[sel.rank - 1].name}` : `Hit one ${feet(sel.unlockFt)} ft`}</p>`
            : `<button class="big" data-a="buy" data-v="${sel.id}" ${st === "poor" ? "disabled" : ""}>${coins(itemPrice(sel))}</button>`;
    return `<div class="tabs" role="group" aria-label="Gear type">${tabs}</div><div class="scroll"><div class="items">${cards}</div></div>
      <div class="detail" style="--r:${RARITY[sel.rarity].color}"><div class="thumb" data-thumb="${sel.id}"></div><div><span class="rar">${RARITY[sel.rarity].name}</span><h3>${sel.name}</h3><p>${sel.blurb}</p>
      <ul>${stats || "<li><span>No bonuses</span></li>"}</ul></div>${action}</div>`;
  }

  private powers(): string {
    const p = this.game.progress;
    const rows = ABILITIES.map((a) => {
      const open = p.abilityUnlocked(a.id);
      const on = p.data.loadout.includes(a.id);
      return `<li class="up ${on ? "on" : ""} ${open ? "" : "shut"}" style="--c:${a.color}"><div class="up-ic">${icon(open ? a.id : "lock")}</div><div class="up-text"><h3>${a.name}</h3><p>${a.blurb}</p></div>
        ${open ? `<button class="price ${on ? "alt" : ""}" data-a="ability" data-v="${a.id}" aria-pressed="${on}">${on ? "Equipped" : "Equip"}</button>` : `<span class="need">Hit ${feet(a.unlockFt)} ft</span>`}</li>`;
    }).join("");
    return `<p class="lead">Take ${MAX_LOADOUT} into every at-bat. Each one works once per hit.</p><div class="scroll"><ul class="ups">${rows}</ul></div>`;
  }

  private career(): string {
    const d = this.game.progress.data;
    return (
      careerTabs(this.view) +
      { rank: rankPanel, awards: awardsPanel, stats: statsPanel }[this.view](d)
    );
  }
  /** Shows a promotion that hasn't been seen yet, whatever earned it. */
  private promote(): void {
    const p = this.game.progress;
    if (p.rank <= p.data.rankSeen || this.busy) return;
    this.lastFocus = document.activeElement as HTMLElement;
    this.el.promo.innerHTML = promotion(p.data.rankSeen, p.rank);
    this.el.promo.hidden = false;
    this.promotedAt = performance.now();
    this.el.promo.querySelector("button")!.focus({ preventScroll: true });
    this.game.audio.record();
  }

  private hall(): string {
    const p = this.game.progress;
    const d = p.data;
    const rings = ringsFor(d.bestFt);
    const prize = ITEMS.find((i) => i.rings === d.inductions + 1);
    const now = ringWeight(d.rings) * PRESTIGE.earningsPerRing;
    const then = ringWeight(d.rings + rings) * PRESTIGE.earningsPerRing;
    const act = !p.canInduct
      ? `<p class="need">${icon("lock")} Hit one ${feet(p.hallBar)} ft this career. Best so far: ${feet(d.bestFt)} ft</p>`
      : this.confirming === "induct"
        ? `<p class="lead"><b>Start a new career now?</b> Coins, upgrades and shop gear go back to zero.</p><div class="two"><button class="big alt" data-a="confirm" data-v="">Not yet</button><button class="big" data-a="induct" data-v="">Induct me</button></div>`
        : `<button class="big" data-a="confirm" data-v="induct">Retire for ${rings} rings</button>`;
    return `<div class="scroll hall"><p class="lead">Retire a great career and start the next one stronger. It's optional, and your rings never go away.</p>
      ${plaque(d)}
      <table class="pay"><tbody><tr><td>Earnings bonus</td><td>${pct(now)}${rings ? ` → <b>${pct(then)}</b>` : ""}</td></tr><tr><td>Power bonus</td><td>${pct(ringWeight(d.rings) * PRESTIGE.powerPerRing)}${rings ? ` → <b>${pct(ringWeight(d.rings + rings) * PRESTIGE.powerPerRing)}</b>` : ""}</td></tr>${prize ? `<tr><td>Next induction gift</td><td><b>${prize.name}</b></td></tr>` : ""}</tbody></table>
      <div class="split"><div><h3>Resets</h3><ul><li>Coins</li><li>Upgrade levels</li><li>Shop gear</li><li>Career record and place bonuses</li></ul></div><div><h3>Stays</h3><ul><li>Rings and Hall gear</li><li>Unlocked powers</li><li>Career rank, skills, awards and prizes</li><li>Packs, cards and tokens</li><li>All-time best and gear unlocks</li></ul></div></div>${act}${hallTiers(d)}</div>`;
  }

  private settings(): string {
    const s = this.game.progress.data.settings;
    const slide = (n: "music" | "sfx", l: string) =>
      `<div class="set"><span>${l}</span><input type="range" name="${n}" min="0" max="100" aria-label="${l} volume" value="${Math.round(s[n] * 100)}"><input type="checkbox" name="${n}On" aria-label="${l} on" ${s[`${n}On`] ? "checked" : ""}></div>`;
    const tick = (n: Switch, l: string) =>
      `<label class="set"><span>${l}</span><input type="checkbox" name="${n}" ${s[n] ? "checked" : ""}></label>`;
    const q = (["auto", "low", "medium", "high"] as const)
      .map(
        (v) =>
          `<button data-a="quality" data-v="${v}" aria-pressed="${s.quality === v}">${v[0].toUpperCase() + v.slice(1)}</button>`,
      )
      .join("");
    return `<div class="scroll">${this.paused ? `<button class="big" data-a="close" data-v="">Resume</button>${this.runs.leaveButtons()}` : ""}${slide("music", "Music")}${slide("sfx", "Effects")}${tick("adaptiveMusic", "Music follows the game")}${tick("ghost", "Fly against your record")}${tick("haptics", "Vibration")}${tick("impactFrames", "Critical hit flashes")}${tick("reducedMotion", "Less motion, no flashes")}${tick("details", "Extra stats on results")}${this.paused || this.game.phase !== "home" ? "" : `<button class="big alt small preview" data-a="critical" data-v="">Preview a critical hit</button>`}
      <h3 class="sub">Graphics</h3><div class="seg" role="group" aria-label="Graphics quality">${q}</div>
      ${
        this.paused
          ? ""
          : `<h3 class="sub">Move your save</h3><p class="lead">Your progress saves by itself on this device. Use a code to move it to another one.</p>
      <textarea id="save-code" rows="3" spellcheck="false" aria-label="Save code" placeholder="Paste a save code here"></textarea>
      <div class="two"><button class="big alt small" data-a="export" data-v="">Copy my code</button><button class="big alt small" data-a="import" data-v="">Load code</button></div>
      <h3 class="sub">Start over</h3>${this.confirming === "reset" ? `<p class="lead"><b>Erase everything?</b> This removes all progress, including rings, and can't be undone.</p><div class="two"><button class="big alt small" data-a="confirm" data-v="">Keep playing</button><button class="big danger small" data-a="reset" data-v="">Erase it all</button></div>` : `<button class="big alt small" data-a="confirm" data-v="reset">Reset progress</button>`}`
      }</div>`;
  }
}
