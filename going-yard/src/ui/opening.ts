import { CARD, type CardDef } from "../config/cards";
import { RARITY, SLOT, rankOf } from "../config/equipment";
import { PACK, type TierId } from "../config/packs";
import type { Game } from "../game";
import { itemMods } from "../sim/gear";
import { find, openable, wear } from "../state/loot";
import type { Reveal } from "../state/save";
import { packArt } from "./art";
import { bigCard, compare, mini, wornMods } from "./cards";
import { icon } from "./icons";

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  c: string;
  star: boolean;
}
const LIGHTS: string[][] = [
  ["#c3cad6", "#ffffff"],
  ["#7dea9a", "#ffffff"],
  ["#6ab4ff", "#ffffff"],
  ["#cf8aff", "#ffffff", "#8f5aff"],
  ["#ffd24a", "#fff2b8", "#ffa31a"],
  ["#ff4a5a", "#7df9ff", "#c77dff", "#ffffff"],
];
/**
 * Seconds of build-up before a card turns itself over. A tap always skips it. Epic and better share
 * one drum roll: it says something good is coming, and never what.
 */
const BUILD = 0.15;
const DRUM_ROLL = 0.9;

/**
 * The pack-opening scene. By the time it starts, every card it shows is already in the save, so it
 * can be skipped, closed or reloaded at any moment without changing what the player gets.
 */
export class Opening {
  open = false;
  private tier: TierId = "rookie";
  private cards: Reveal[] = [];
  private packs = 1;
  private at = -1;
  private stage: "sealed" | "tearing" | "back" | "turning" | "front" | "all" = "sealed";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private bits: Bit[] = [];
  private running = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly game: Game,
    private readonly hooks: { photos: (root: HTMLElement) => void; closed: () => void },
  ) {}
  private get calm(): boolean {
    return (
      this.game.progress.data.settings.reducedMotion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /** Shows whatever opened pack is waiting in the save. */
  start(): void {
    const r = this.game.progress.data.loot.reveal;
    if (!r) return;
    this.tier = r.tier;
    this.cards = r.cards;
    this.packs = r.packs;
    this.at = -1;
    this.stage = "sealed";
    this.open = true;
    this.el.hidden = false;
    const p = PACK[this.tier];
    this.el.className = `opening t-${this.tier}`;
    this.el.innerHTML = `<div class="rays"></div><canvas class="bits" aria-hidden="true"></canvas>
      <button class="skip" data-a="reveal-all" data-v="">Reveal all</button>
      <div class="table" data-a="reveal-next" data-v=""><button class="sealed" data-a="reveal-next" data-v="" aria-label="Open the ${p.name}">
        <span class="half top">${packArt(this.tier, "top")}</span><span class="half rest">${packArt(this.tier, "rest")}</span>${this.packs > 1 ? `<em>×${this.packs}</em>` : ""}</button></div>
      <p class="tip" role="status">Tap to open</p>`;
    this.el.querySelector<HTMLElement>(".sealed")!.focus({ preventScroll: true });
  }

  /** A tap anywhere on the table. */
  next(): void {
    if (this.stage === "turning") return;
    clearTimeout(this.timer);
    if (this.stage === "sealed") {
      this.stage = "tearing";
      this.game.audio.tear();
      this.el.querySelector(".sealed")!.classList.add("torn");
      this.burst(LIGHTS[Math.min(5, rankOf(PACK[this.tier].pity.rarity))], 26, 0.36);
      this.timer = setTimeout(() => this.next(), this.calm ? 60 : 620);
    } else if (this.stage === "tearing" || this.stage === "front") this.deal();
    else if (this.stage === "back") this.flip();
  }

  /** Several packs at once show only their best cards one by one. The rest are in the summary. */
  private worthShowing(c: Reveal): boolean {
    return this.packs === 1 || ("item" in c && (rankOf(this.card(c).rarity) >= 4 || c.first));
  }
  private card(c: { item: string }): CardDef {
    return CARD[find(this.game.progress.data, c.item)!.card];
  }

  private deal(): void {
    do this.at++;
    while (this.at < this.cards.length && !this.worthShowing(this.cards[this.at]));
    if (this.at >= this.cards.length) return this.all();
    const c = this.cards[this.at];
    const rarity = "item" in c ? this.card(c).rarity : c.rarity;
    const good = rankOf(rarity) >= 3;
    this.stage = "back";
    // Nothing on screen may depend on the card until it turns: no color, glow or label.
    delete this.el.dataset.rank;
    this.el.classList.remove("shown");
    const left = this.cards.length - this.at;
    const face =
      "item" in c
        ? bigCard(this.card(c), find(this.game.progress.data, c.item))
        : `<article class="card r-${c.rarity}"><div class="card-in"><header><b>Clubhouse Tokens</b></header><div class="art"><span class="coinage">${icon("token")}</span></div><div class="ribbon"><span>${RARITY[c.rarity].name}</span><span>Material</span></div><p class="haul">+${c.tokens}</p><p class="flavor">Level up, polish, reroll or craft any card.</p><footer><span></span><span>In your locker</span></footer></div></article>`;
    const table = this.el.querySelector<HTMLElement>(".table")!;
    table.innerHTML = `<div class="flipper"><div class="side back"><div class="card-back"><span>GY</span></div></div><div class="side face" aria-hidden="true">${face}</div></div>`;
    this.tip(this.packs === 1 ? `Card ${this.at + 1} of ${this.cards.length}` : `${left} left`);
    this.hooks.photos(table);
    const wait = this.calm ? 0.05 : (good ? DRUM_ROLL : BUILD) + 0.22;
    if (good && !this.calm) this.game.audio.swell(3, wait);
    this.timer = setTimeout(() => this.flip(), wait * 1000);
  }

  /** Starts the turn. Color, sparks, sound and stats all wait until the front comes into view. */
  private flip(): void {
    this.stage = "turning";
    const card = this.el.querySelector(".flipper")!;
    const back = card.querySelector(".back")!;
    card.classList.add("turned");
    // Follows the animation rather than a clock, so a slow phone can't show the answer early.
    const wait = () => {
      if (this.stage !== "turning" || !card.isConnected) return;
      if (getComputedStyle(back).visibility === "hidden") this.show();
      else requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  }

  private show(): void {
    const c = this.cards[this.at];
    const rank = rankOf("item" in c ? this.card(c).rarity : c.rarity);
    this.el.dataset.rank = String(rank);
    this.stage = "front";
    this.game.audio.flip(rank);
    if (this.game.progress.data.settings.haptics)
      navigator.vibrate?.(rank >= 4 ? [30, 40, 60, 40, 120] : rank >= 2 ? 30 : 10);
    this.el.classList.add("shown");
    this.el.querySelector(".face")!.removeAttribute("aria-hidden");
    this.burst(LIGHTS[rank], [6, 12, 24, 46, 90, 130][rank], 0.42);
    if ("item" in c) {
      const d = this.game.progress.data;
      const g = find(d, c.item)!;
      const def = this.card(c);
      const worn = wornMods(d, def.slot);
      const diff = def.cosmetic ? "" : compare(worn.mods, itemMods(g));
      const bar = document.createElement("div");
      bar.className = "verdict";
      bar.innerHTML = `<p><strong>${c.first ? "New card" : "Another copy"}</strong> ${def.cosmetic ? "Looks only" : `Against your ${worn.def.name}`}</p>${diff ? `<ul class="diff">${diff}</ul>` : ""}
        <div class="two"><button class="big alt small" data-a="reveal-equip" data-v="${g.id}">Equip</button><button class="big small" data-a="reveal-next" data-v="">Next</button></div>`;
      this.el.querySelector(".table")!.append(bar);
      this.tip("");
      this.el.dataset.said = `${RARITY[def.rarity].name} ${SLOT[def.slot].one}: ${def.name}`;
    } else this.tip("Tap for the next card");
  }

  equip(id: string): void {
    const p = this.game.progress;
    if (!p.change((s) => wear(s, id)).result) return;
    this.game.audio.buy();
    const b = this.el.querySelector<HTMLButtonElement>(`[data-a=reveal-equip][data-v="${id}"]`);
    if (b) {
      b.textContent = "Equipped";
      b.disabled = true;
    }
  }

  /** Everything from this opening on one screen. */
  all(quiet = false): void {
    clearTimeout(this.timer);
    const d = this.game.progress.data;
    this.stage = "all";
    this.el.classList.remove("shown");
    this.el.classList.add("done");
    let banked = PACK[this.tier].tokens * this.packs;
    const minis: string[] = [];
    let best = 0;
    // Best first, so the highlight is never below the fold.
    const order = this.cards
      .flatMap((c) => {
        if ("tokens" in c) {
          banked += c.tokens;
          return [];
        }
        const g = find(d, c.item);
        return g ? [{ g, first: c.first, rank: rankOf(CARD[g.card].rarity) }] : [];
      })
      .sort((a, b) => b.rank - a.rank);
    for (const { g, first, rank } of order) {
      best = Math.max(best, rank);
      const copies = d.loot.items.filter((i) => i.card === g.card).length;
      minis.push(
        mini(
          d,
          g,
          first
            ? `<strong class="tagline first">New card</strong>`
            : `<strong class="tagline">${copies > 1 ? `${copies} copies` : "Seen before"}</strong>`,
        ),
      );
    }
    this.el.dataset.rank = String(best);
    const more = openable(d, this.tier, 1);
    this.el.innerHTML = `<div class="rays"></div><canvas class="bits" aria-hidden="true"></canvas>
      <div class="haul-all"><h2>${this.packs > 1 ? `${this.packs} packs opened` : PACK[this.tier].name}</h2><div class="scroll"><div class="items">${minis.join("")}</div></div>
      <p class="got">${icon("token")} <b>+${banked}</b> Clubhouse Tokens</p>
      <div class="two">${more ? `<button class="big alt" data-a="open-again" data-v="${this.tier}">Open another<em>${d.loot.packs[this.tier]}</em></button>` : `<button class="big alt" data-a="reveal-locker" data-v="">Locker</button>`}<button class="big" data-a="reveal-done" data-v="">Done</button></div></div>`;
    this.hooks.photos(this.el);
    if (!quiet) this.burst(LIGHTS[best], 20 + best * 14, 0.2);
    this.el.querySelector<HTMLElement>("[data-a=reveal-done]")?.focus({ preventScroll: true });
  }
  get showingAll(): boolean {
    return this.stage === "all";
  }
  /** Redraws the summary after something in it changed. */
  refresh(): void {
    if (this.open && this.stage === "all") this.all(true);
  }

  /** Clears the reveal from the save. The cards stay in the locker, of course. */
  finish(): void {
    clearTimeout(this.timer);
    this.game.progress.change((s) => {
      s.loot.reveal = null;
      return true;
    });
    this.open = false;
    this.bits.length = 0;
    this.el.hidden = true;
    this.el.innerHTML = "";
    this.hooks.closed();
  }
  private tip(t: string): void {
    this.el.querySelector(".tip")!.textContent = t;
  }

  // ---------------------------------------------------------------- particles

  private burst(colors: string[], n: number, y: number): void {
    if (this.calm) return;
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * (180 + n * 2.4);
      const life = 0.6 + Math.random() * 1.1;
      this.bits.push({
        x: w / 2 + Math.cos(a) * 70,
        y: h * y + Math.sin(a) * 90,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        r: 2 + Math.random() * 5,
        life,
        max: life,
        c: colors[i % colors.length],
        star: n > 60 && i % 3 === 0,
      });
    }
    if (!this.running) {
      this.running = true;
      let last = performance.now();
      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (this.open && this.paint(dt)) requestAnimationFrame(frame);
        else this.running = false;
      };
      requestAnimationFrame(frame);
    }
  }
  private paint(dt: number): boolean {
    const cv = this.el.querySelector<HTMLCanvasElement>(".bits");
    if (!cv) return false;
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const g = cv.getContext("2d")!;
    g.clearRect(0, 0, w, h);
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      const drag = Math.exp(-1.6 * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + 130 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const t = b.life / b.max;
      g.globalAlpha = Math.min(1, t * 2);
      g.fillStyle = b.c;
      const r = b.r * (0.4 + t * 0.6);
      if (b.star) {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const k = i % 2 ? r * 0.7 : r * 2.4;
          g.lineTo(b.x + Math.cos(a) * k, b.y + Math.sin(a) * k);
        }
        g.fill();
      } else {
        g.beginPath();
        g.arc(b.x, b.y, r, 0, 7);
        g.fill();
      }
    }
    return this.bits.length > 0;
  }
}
