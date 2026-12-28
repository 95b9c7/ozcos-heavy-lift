import { CARD, CARDS, type CardDef, PAGES, SET, UNIQUES } from "../config/cards";
import {
  ITEMS,
  RARITIES,
  RARITY,
  type Rarity,
  SLOT,
  SLOTS,
  STAT_NAMES,
  type Slot,
  rankOf,
} from "../config/equipment";
import {
  LOCKER_SIZE,
  MAX_LEVEL,
  MOD_COUNT,
  MOD_KEYS,
  PACK,
  PACKS,
  PACK_COLORS,
  PAGE_EARN,
  type TierId,
  kindsFor,
  pageDone,
  pagesDone,
} from "../config/packs";
import { EVOLVE, FORM, TOP_FORM, formId } from "../config/evolve";
import { abbreviate as num, feet } from "../core/format";
import type { Game } from "../game";
import {
  type GearItem,
  itemMods,
  modValue,
  outfit,
  formOf,
  modsInUse,
  rating,
  shapeOf,
  wornGear,
} from "../sim/gear";
import * as loot from "../state/loot";
import type { SaveData } from "../state/save";
import { drawLook, packArt } from "./art";
import { bigCard, coins, compare, mini, modRow, statText, tokens, wornMods } from "./cards";
import { icon } from "./icons";
import { Opening } from "./opening";

export type GearView = "locker" | "shop" | "builds" | "book";
type Sort = "new" | "rarity" | "rating" | "name" | "level";
type Show = "all" | "fav" | "new" | "worn" | "spare";
const SORTS: Record<Sort, string> = {
  new: "Newest",
  rarity: "Rarity",
  rating: "Rating",
  name: "Name",
  level: "Level",
};
const SHOWS: Record<Show, string> = {
  all: "All cards",
  fav: "Favorites",
  new: "New",
  worn: "Equipped",
  spare: "Spares",
};
const PER_VIEW = 60;
/** Short names that fit seven tabs across a phone, in page order. */
const TAB = ["Power", "Aim", "Bounce", "Range", "Gold", "Cosmic", "Looks"];
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const option = (v: string, label: string, now: string) =>
  `<option value="${v}" ${v === now ? "selected" : ""}>${label}</option>`;

/** Packs, the locker, the binder and the card sheet. Reads the save; changes go through Progress. */
export class LootUI {
  view: GearView = "locker";
  readonly opening: Opening;
  private slot: Slot | "all" = "all";
  private sort: Sort = "new";
  private rarity: Rarity | "all" = "all";
  private shown: Show = "all";
  private query = "";
  private limit = PER_VIEW;
  private page = 0;
  /** What the card sheet shows: a copy's id, or a card's id. */
  private sheet = "";
  private mod = 0;
  private sure = "";
  private odds = "";
  private back: HTMLElement | null = null;
  private readonly seer: IntersectionObserver;

  constructor(
    private readonly game: Game,
    private readonly sheetEl: HTMLElement,
    openingEl: HTMLElement,
    private readonly hooks: {
      draw: () => void;
      toast: (t: string, kind?: string) => void;
      closed: () => void;
      locker: () => void;
    },
  ) {
    this.opening = new Opening(openingEl, game, {
      photos: (r) => this.photos(r),
      closed: () => {
        hooks.closed();
        for (const t of this.held.splice(0).slice(-4)) hooks.toast(t);
      },
    });
    // With no cards yet, the shop is the useful half of the gear screen.
    if (!game.progress.data.loot.items.length) this.view = "shop";
    this.seer = new IntersectionObserver(
      (list) => {
        for (const e of list)
          if (e.isIntersecting) {
            this.seer.unobserve(e.target);
            this.paint(e.target as HTMLElement);
          }
      },
      { rootMargin: "200px" },
    );
  }
  private get save(): SaveData {
    return this.game.progress.data;
  }

  // ------------------------------------------------------------------- photos

  /** Fills every picture frame under `root`, once each comes near the screen. */
  photos(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>("[data-thumb]").forEach((e) => this.seer.observe(e));
  }
  private paint(e: HTMLElement): void {
    if (e.firstChild) return;
    const cv = document.createElement("canvas");
    e.append(cv);
    if (!drawLook(e.dataset.thumb!, cv)) this.game.engine.photo(e.dataset.thumb!, cv);
  }

  // ------------------------------------------------------------------ changes

  /** Applies a change, saves it, and announces anything it earned. */
  private change<T>(fn: (s: SaveData) => T): T {
    const { result, rewards, achievements } = this.game.progress.change(fn);
    this.announce(rewards);
    for (const a of achievements) this.say(`Award: ${a.name}, +${num(a.coins)} coins`);
    return result;
  }
  /** News that would cover the cards waits until the opening is over. */
  private say(t: string): void {
    if (this.save.loot.reveal) this.held.push(t);
    else this.hooks.toast(t);
  }
  private readonly held: string[] = [];
  announce(list: readonly loot.Granted[]): void {
    for (const r of list.slice(0, 3)) this.say(`${r.label}: ${this.prize(r)}`);
    if (list.length > 3) this.say(`${list.length - 3} more rewards are in Packs`);
  }
  prize(r: loot.Granted): string {
    const parts = [];
    if (r.tier) parts.push(`${r.packs > 1 ? `${r.packs} × ` : ""}${PACK[r.tier].name}`);
    if (r.tokens) parts.push(`${r.tokens} tokens`);
    return parts.join(" and ");
  }
  private redraw(): void {
    this.hooks.draw();
    if (this.sheet) this.drawSheet();
    this.opening.refresh();
    if (this.game.phase === "home") this.game.engine.dress(outfit(this.save));
  }

  /** Returns false when the action is not one of ours. */
  act(a: string, v: string): boolean {
    const { audio } = this.game;
    const s = this.save;
    const ok = (done: unknown, sound = () => audio.buy()) => {
      if (done) sound();
      else audio.deny();
      this.redraw();
    };
    switch (a) {
      case "pack-buy":
        ok(this.change((d) => loot.buyPack(d, v as TierId)));
        break;
      case "pack-open":
      case "pack-many":
      case "open-again": {
        if (a === "open-again") this.opening.finish();
        const want = a === "pack-many" ? 10 : 1;
        if (loot.openable(s, v as TierId, 1) < 1 && s.loot.packs[v as TierId] > 0)
          this.hooks.toast("Your locker is full. Dismantle a few cards first", "bad");
        if (this.change((d) => loot.openPacks(d, v as TierId, want))) this.opening.start();
        else audio.deny();
        break;
      }
      case "odds":
        this.odds = this.odds === v ? "" : v;
        audio.tap();
        this.hooks.draw();
        break;
      case "reveal-next":
        this.opening.next();
        break;
      case "reveal-all":
        audio.flip(1);
        this.opening.all();
        break;
      case "reveal-equip":
        this.opening.equip(v);
        this.game.engine.dress(outfit(this.save));
        break;
      case "reveal-done":
      case "reveal-locker":
        audio.tap();
        this.view = "locker";
        this.opening.finish();
        if (a === "reveal-locker") this.hooks.locker();
        break;
      case "view":
        this.view = v as GearView;
        audio.tap();
        this.hooks.draw();
        break;
      case "locker-slot":
        this.slot = v as Slot | "all";
        this.limit = PER_VIEW;
        audio.tap();
        this.hooks.draw();
        break;
      case "more":
        this.limit += PER_VIEW;
        this.hooks.draw();
        break;
      case "page":
        this.page = Number(v);
        audio.tap();
        this.hooks.draw();
        break;
      case "inspect":
        this.back ??= document.activeElement as HTMLElement;
        this.sheet = v;
        this.mod = 0;
        this.sure = "";
        audio.tap();
        if (loot.find(s, v)?.fresh) this.game.progress.change((d) => delete loot.find(d, v)!.fresh);
        this.sheetEl.scrollTop = 0;
        this.drawSheet();
        this.sheetEl
          .querySelector<HTMLElement>("[data-a=sheet-close]")
          ?.focus({ preventScroll: true });
        break;
      case "sheet-close":
        audio.tap();
        this.closeSheet();
        break;
      case "wear":
        ok(this.change((d) => loot.wear(d, v)));
        break;
      case "take-off":
        ok(
          this.change((d) => loot.takeOff(d, v)),
          () => audio.tap(),
        );
        break;
      case "fav":
      case "lock":
        this.change((d) => {
          const g = loot.find(d, v)!;
          if (g[a]) delete g[a];
          else g[a] = true;
          return true;
        });
        audio.tap();
        this.redraw();
        break;
      case "mod":
        this.mod = Number(v);
        audio.tap();
        this.drawSheet();
        break;
      case "level":
        ok(
          this.change((d) => loot.levelUp(d, v)),
          () => audio.achievement(),
        );
        break;
      case "evolve": {
        const done = this.change((d) => loot.evolve(d, v));
        if (done) {
          this.sheetEl.scrollTop = 0;
          this.hooks.toast(`${shapeOf(loot.find(s, v)!).name}!`);
          this.sheetEl.classList.remove("evolved");
          void this.sheetEl.offsetWidth;
          this.sheetEl.classList.add("evolved");
          this.game.buzz([20, 40, 80]);
        }
        ok(done, () => audio.induct());
        break;
      }
      case "form":
        ok(
          this.change((d) => loot.setForm(d, this.sheet, Number(v))),
          () => audio.flip(2),
        );
        break;
      case "merge":
        ok(
          this.change((d) => loot.merge(d, v)),
          () => audio.achievement(),
        );
        break;
      case "polish":
        ok(
          this.change((d) => loot.polish(d, v, this.mod)),
          () => audio.chime([79, 84, 91], 0.05),
        );
        break;
      case "reroll":
        ok(
          this.change((d) => loot.reroll(d, v, this.mod)),
          () => audio.flip(1),
        );
        break;
      case "ask":
        this.sure = v;
        audio.tap();
        this.redraw();
        break;
      case "scrap": {
        const got = this.change((d) => loot.scrap(d, [v]));
        if (got) {
          audio.scrap();
          this.hooks.toast(`+${got} Clubhouse Tokens`);
          this.closeSheet();
          this.redraw();
        } else audio.deny();
        break;
      }
      case "scrap-spares": {
        const got = this.change((d) =>
          loot.scrap(
            d,
            loot.spares(d).map((g) => g.id),
          ),
        );
        this.sure = "";
        if (got) this.hooks.toast(`+${got} Clubhouse Tokens`);
        ok(got, () => audio.scrap());
        break;
      }
      case "seen-all":
        this.game.progress.change((d) => {
          for (const g of d.loot.items) delete g.fresh;
          return true;
        });
        audio.tap();
        this.hooks.draw();
        break;
      case "craft": {
        const id = this.change((d) => loot.craft(d, v));
        if (id) {
          audio.flip(rankOf(CARD[v].rarity));
          this.sheet = id;
          this.mod = 0;
          this.hooks.toast(`${CARD[v].name} is yours`);
          this.redraw();
        } else {
          if (s.loot.items.length >= LOCKER_SIZE) this.hooks.toast("Your locker is full", "bad");
          audio.deny();
        }
        break;
      }
      default:
        return false;
    }
    return true;
  }

  input(t: HTMLInputElement | HTMLSelectElement): boolean {
    if (t.name === "find") {
      this.query = t.value;
      this.limit = PER_VIEW;
      // Only the grid is replaced, so typing keeps the keyboard up.
      const grid = t.closest(".panel")!.querySelector<HTMLElement>("[data-grid]")!;
      grid.innerHTML = this.grid();
      this.photos(grid);
      return true;
    }
    if (t.name === "sort") this.sort = t.value as Sort;
    else if (t.name === "rarity") this.rarity = t.value as Rarity | "all";
    else if (t.name === "show") this.shown = t.value as Show;
    else if (t.name === "guard" || t.name === "bulk") {
      const to = t.value === "none" ? null : (t.value as Rarity);
      this.sure = "";
      this.change((d) => {
        if (t.name === "guard") d.loot.guard = to;
        else d.loot.bulk = to!;
        return true;
      });
    } else return false;
    this.limit = PER_VIEW;
    this.hooks.draw();
    return true;
  }

  // -------------------------------------------------------------------- packs

  get waiting(): number {
    return loot.packCount(this.save);
  }
  get unseen(): number {
    return this.save.loot.items.filter((i) => i.fresh).length;
  }

  packs(): string {
    const s = this.save;
    const open = PACKS.filter((p) => loot.packUnlocked(s, p.id)).reverse();
    const shut = PACKS.filter((p) => !loot.packUnlocked(s, p.id));
    const next = 10 - (s.stats.attempts % 10);
    return `<div class="scroll"><p class="lead">Bought with coins you earn by hitting. Never real money.</p>
      <ul class="shelf">${[...open, ...shut].map((p) => this.packRow(p.id)).join("")}</ul>
      <h3 class="sub">Free packs</h3><ul class="ways"><li>${icon("strength")}<span>Every 10 hits</span><b>${next} to go</b></li><li>${icon("up")}<span>Reaching new places for the first time</span></li><li>${icon("trophy")}<span>Awards, and finished binder pages</span></li><li>${icon("pack")}<span>Packs drifting in the ball's path</span></li><li>${icon("hall")}<span>Each Hall of Fame induction</span></li></ul></div>`;
  }
  private packRow(t: TierId): string {
    const s = this.save;
    const p = PACK[t];
    const have = s.loot.packs[t];
    const can = loot.packUnlocked(s, t);
    const price = loot.packPrice(s, t);
    const real = RARITIES.filter((r) => p.odds[r] > 0);
    const left = p.pity.within - s.loot.dry[t];
    const list = real
      .map((r) => {
        const k = kindsFor(t, r);
        return `<tr><td><i class="pip r-${r}"></i>${RARITY[r].name}</td><td><b>${p.odds[r]}%</b></td><td>${k.gear}%</td><td>${k.looks}%</td><td>${k.tokens}%</td></tr>`;
      })
      .join("");
    return `<li class="pack ${can ? "" : "shut"}" style="--p:${PACK_COLORS[t]}"><div class="pack-pic">${packArt(t)}${have ? `<em>${have}</em>` : ""}</div>
      <div class="pack-text"><h3>${p.name}</h3><p>${p.blurb}</p>
      <div class="oddsbar" aria-hidden="true">${real.map((r) => `<i class="r-${r}" style="flex:${p.odds[r]}"></i>`).join("")}</div>
      <p class="odds-line">${real.map((r) => `<span class="r-${r}">${RARITY[r].name} ${p.odds[r]}%</span>`).join(" ")}</p>
      <p class="pity"><b>${RARITY[p.pity.rarity].name}${p.pity.rarity === "mythic" ? "" : " or better"}</b> guaranteed ${left <= 1 ? "in the next pack" : `within ${left} packs`}<span class="dots" aria-hidden="true">${Array.from({ length: p.pity.within }, (_, i) => `<i class="${i < s.loot.dry[t] ? "on" : ""}"></i>`).join("")}</span></p></div>
      <div class="pack-do">${have ? `<button class="big small" data-a="pack-open" data-v="${t}">Open</button>${have > 1 ? `<button class="big small" data-a="pack-many" data-v="${t}">Open ${Math.min(10, have)}</button>` : ""}` : ""}
      ${can ? `<button class="price" data-a="pack-buy" data-v="${t}" ${s.coins < price ? "disabled" : ""} aria-label="Buy a ${p.name} for ${num(price)} coins">${coins(price)}<small>Buy 1</small></button>` : `<span class="need">${icon("lock")} Buy after ${feet(p.unlockFt)} ft</span>`}
      <button class="link" data-a="odds" data-v="${t}" aria-expanded="${this.odds === t}">${this.odds === t ? "Hide details" : "Details"}</button></div>
      ${
        this.odds === t
          ? `<div class="odds"><table><thead><tr><th>Each card</th><th>Chance</th><th>Gear</th><th>Looks</th><th>Tokens</th></tr></thead><tbody>${list}</tbody></table>
        <p>${p.cards} cards and ${p.tokens} Clubhouse Tokens in every pack. Each card is drawn on its own with these chances. Gear, Looks and Tokens split each rarity further.</p>
        <p>If ${p.pity.within - 1} packs in a row have nothing ${RARITY[p.pity.rarity].name.toLowerCase()}${p.pity.rarity === "mythic" ? "" : " or better"}, the last card of the next one is ${p.pity.rarity === "mythic" ? "always mythic" : "drawn from those rarities only"}. The count never expires.</p>
        <p>The price rises more slowly than what a record hit earns, so packs get easier to afford as you improve.${s.loot.opened[t] ? ` You have opened ${s.loot.opened[t]}.` : ""}</p></div>`
          : ""
      }</li>`;
  }

  // ------------------------------------------------------------------- locker

  tabs(): string {
    const n = this.unseen;
    const tab = (v: GearView, label: string, badge = "") =>
      `<button data-a="view" data-v="${v}" aria-pressed="${this.view === v}">${label}${badge}</button>`;
    return `<div class="seg" role="group" aria-label="Gear section">${tab("locker", "Locker", n ? `<em>${n}</em>` : "")}${tab("shop", "Shop")}${tab("builds", "Builds")}${tab("book", "Binder")}</div>`;
  }

  private filtered(): GearItem[] {
    const s = this.save;
    const spare = this.shown === "spare" ? new Set(loot.spares(s, "mythic")) : null;
    const q = this.query.trim().toLowerCase();
    const list = s.loot.items.filter((g) => {
      const c = CARD[g.card];
      if (this.slot !== "all" && c.slot !== this.slot) return false;
      if (this.rarity !== "all" && c.rarity !== this.rarity) return false;
      if (this.shown === "fav" && !g.fav) return false;
      if (this.shown === "new" && !g.fresh) return false;
      if (this.shown === "worn" && !loot.isWorn(s, g)) return false;
      if (spare && !spare.has(g)) return false;
      if (!q) return true;
      const words = [
        c.name,
        shapeOf(g).name,
        RARITY[c.rarity].name,
        SLOT[c.slot].one,
        c.set ? SET[c.set].name : "",
        c.unique ? UNIQUES[c.unique].name : "",
        ...g.mods.map((m) => STAT_NAMES[m[0]]),
      ];
      return q.split(/\s+/).every((w) => words.join(" ").toLowerCase().includes(w));
    });
    const rank = (g: GearItem) => rankOf(CARD[g.card].rarity);
    const score = (g: GearItem) => rating(itemMods(g));
    const newest = (a: GearItem, b: GearItem) => Number(b.id.slice(1)) - Number(a.id.slice(1));
    const by: Record<Sort, (a: GearItem, b: GearItem) => number> = {
      new: newest,
      rarity: (a, b) => rank(b) - rank(a),
      rating: (a, b) => score(b) - score(a),
      name: (a, b) => CARD[a.card].name.localeCompare(CARD[b.card].name),
      level: (a, b) => b.level - a.level,
    };
    return list.sort((a, b) => by[this.sort](a, b) || newest(a, b));
  }
  private grid(): string {
    const s = this.save;
    const list = this.filtered();
    // Shop gear belongs in the locker too, wherever no card filter rules it out.
    const plain =
      this.shown === "all" && this.rarity === "all" && !this.query
        ? ITEMS.filter(
            (i) => s.owned.includes(i.id) && (this.slot === "all" ? false : i.slot === this.slot),
          )
        : [];
    const shop = plain
      .map((i) => {
        const on = s.equipped[i.slot] === i.id;
        return `<button class="mini plain r-${i.rarity}" data-a="${on ? "noop" : "equip"}" data-v="${i.id}" aria-label="${i.name}, ${on ? "equipped" : "equip"}"><span class="thumb" data-thumb="${i.id}"></span><span class="mini-name">${i.name}</span>${on ? `<em class="on">${icon("check")}</em>` : ""}</button>`;
      })
      .join("");
    if (!list.length && !shop)
      return s.loot.items.length
        ? `<p class="empty">No cards match. Try a different filter.</p>`
        : `<p class="empty">Cards from Dugout Packs live here. ${this.waiting ? "You have one waiting." : "Your first pack comes with your first hit."}</p><button class="big alt small" data-a="open" data-v="packs">See packs</button>`;
    return `<div class="items">${list
      .slice(0, this.limit)
      .map((g) => mini(s, g))
      .join(
        "",
      )}</div>${list.length > this.limit ? `<button class="big alt small" data-a="more" data-v="">Show ${Math.min(PER_VIEW, list.length - this.limit)} more</button>` : ""}${shop ? `<h3 class="sub">From the shop. Tap to equip</h3><div class="items">${shop}</div>` : ""}`;
  }
  locker(): string {
    const s = this.save;
    const slots = [{ id: "all" as const, name: "All" }, ...SLOTS]
      .map(
        (x) =>
          `<button data-a="locker-slot" data-v="${x.id}" aria-pressed="${x.id === this.slot}">${x.name}</button>`,
      )
      .join("");
    const { sets } = wornGear(s.equipped, s.loot.items);
    const strip = sets
      .filter((x) => x.count > 1)
      .sort((a, b) => b.count - a.count)
      .map(({ set, count }) => {
        const on = set.bonuses.filter((b) => count >= b.need);
        const next = set.bonuses.find((b) => count < b.need);
        return `<li style="--s:${set.color}"><b>${set.name} ${count}</b><span>${on.map((b) => b.text).join(", ")}${on.length && next ? ". " : ""}${next ? `${next.need} for ${next.text}` : ""}</span></li>`;
      })
      .join("");
    const extra = loot.spares(s);
    const worth = extra.reduce((n, g) => n + loot.scrapValue(g), 0);
    const clear = !extra.length
      ? ""
      : this.sure === "spares"
        ? `<div class="clear"><p>Dismantle ${extra.length} weaker ${extra.length === 1 ? "copy" : "copies"}, ${s.loot.bulk} and below, for ${worth} tokens? Your best copy of each card stays.</p><div class="two"><button class="big alt small" data-a="ask" data-v="">Keep them</button><button class="big danger small" data-a="scrap-spares" data-v="">Dismantle</button></div></div>`
        : `<button class="link" data-a="ask" data-v="spares">Dismantle ${extra.length} spare ${extra.length === 1 ? "copy" : "copies"} for ${worth} tokens</button>`;
    return `<div class="tabs" role="group" aria-label="Gear type">${slots}</div>
      <div class="scroll"><div class="filters"><input name="find" type="search" value="${esc(this.query)}" placeholder="Search" aria-label="Search your cards" autocomplete="off">
      <select name="show" aria-label="Show">${Object.entries(SHOWS)
        .map(([v, l]) => option(v, l, this.shown))
        .join("")}</select>
      <select name="rarity" aria-label="Rarity">${option("all", "Any rarity", this.rarity)}${RARITIES.map((r) => option(r, RARITY[r].name, this.rarity)).join("")}</select>
      <select name="sort" aria-label="Sort by">${Object.entries(SORTS)
        .map(([v, l]) => option(v, l, this.sort))
        .join("")}</select></div>
      ${strip ? `<ul class="setstrip">${strip}</ul>` : ""}<div data-grid>${this.grid()}</div>
      <p class="count">${s.loot.items.length} of ${LOCKER_SIZE} spaces used</p>${clear}${s.loot.items.length ? this.rules() : ""}${this.unseen ? `<button class="link" data-a="seen-all" data-v="">Mark all as seen</button>` : ""}</div>`;
  }

  /** What dismantling may never touch. */
  private rules(): string {
    const { guard, bulk } = this.save.loot;
    const top = (r: Rarity) => `${RARITY[r].name}${r === "mythic" ? "" : " and better"}`;
    return `<div class="rules"><label>Always protect<select name="guard">${(["rare", "epic", "legendary", "mythic"] as Rarity[]).map((r) => option(r, top(r), guard ?? "none")).join("")}${option("none", "Nothing extra", guard ?? "none")}</select></label>
      <label>Clear spares up to<select name="bulk">${(["common", "uncommon", "rare", "epic", "legendary"] as Rarity[]).map((r) => option(r, RARITY[r].name, bulk)).join("")}</select></label>
      <p>Favorites, locked cards, saved builds and anything you're wearing are always safe.</p></div>`;
  }

  // ------------------------------------------------------------------- binder

  book(): string {
    const s = this.save;
    const seen = s.loot.seen;
    const found = Object.keys(seen).length;
    const page = PAGES[this.page];
    const got = page.cards.filter((c) => seen[c.id] !== undefined).length;
    const set = this.page < PAGES.length - 1 ? SET[page.id as keyof typeof SET] : null;
    const tabs = PAGES.map((p, i) => {
      const n = p.cards.filter((c) => seen[c.id] !== undefined).length;
      return `<button data-a="page" data-v="${i}" aria-pressed="${i === this.page}" style="--s:${p.color}" aria-label="${p.name}, ${n} of ${p.cards.length}"><b>${TAB[i]}</b><span>${n === p.cards.length ? "Done" : `${n}/${p.cards.length}`}</span></button>`;
    }).join("");
    const pockets = page.cards
      .map((c) => {
        const has = seen[c.id] !== undefined;
        const copies = s.loot.items.filter((i) => i.card === c.id).length;
        return `<button class="pocket r-${c.rarity} ${has ? "" : "unseen"}" data-a="inspect" data-v="card:${c.id}" aria-label="${has ? c.name : `Not found yet: ${RARITY[c.rarity].name} ${SLOT[c.slot].one}`}"><span class="thumb" data-thumb="${c.id}"></span><span class="mini-name">${has ? c.name : "???"}</span>${copies > 1 ? `<i class="lv">×${copies}</i>` : ""}</button>`;
      })
      .join("");
    const pulls = RARITIES.map(
      (r) =>
        `<li class="r-${r}"><b>${num(s.loot.pulled[r])}</b><span>${RARITY[r].name}</span><small>${CARDS.filter((c) => c.rarity === r && seen[c.id] !== undefined).length}/${CARDS.filter((c) => c.rarity === r).length} found</small></li>`,
    ).join("");
    const goal = [10, 20, 30, 40, CARDS.length].find((n) => n > found);
    return `<div class="scroll book"><div class="record"><div><span>Collection</span><b>${Math.floor((found / CARDS.length) * 100)}%</b></div><div class="goal"><i style="transform:scaleX(${found / CARDS.length})"></i></div><div class="goal-text"><span>${found} of ${CARDS.length} cards</span><span>${goal ? `Next reward at ${goal}` : "Complete"}</span></div></div>
      <div class="pages" role="group" aria-label="Binder pages">${tabs}</div>
      <section class="binder" style="--s:${page.color}"><header><h3>${page.name}</h3><span>${got}/${page.cards.length}</span></header>
      ${set ? `<ul class="bonus">${set.bonuses.map((b) => `<li><b>${b.need} worn</b> ${b.text}</li>`).join("")}</ul>` : `<p class="bonus">Trails, hit effects and flair. Looks only.</p>`}
      <div class="pockets">${pockets}</div>
      <p class="bonus">${pageDone(seen, page) ? `Page complete: +${PAGE_EARN * 100}% earnings for good` : `Finish the page for +${PAGE_EARN * 100}% earnings for good, a Hall of Fame Pack and 250 tokens`}</p></section>
      ${pagesDone(seen) ? `<p class="lead">Finished pages add ${Math.round(pagesDone(seen) * PAGE_EARN * 100)}% to your earnings.</p>` : ""}
      <h3 class="sub">Cards pulled</h3><ul class="pulls">${pulls}</ul>
      <dl class="facts"><div><dt>Packs opened</dt><dd>${num(Object.values(s.loot.opened).reduce((a, b) => a + b, 0))}</dd></div><div><dt>Crafted</dt><dd>${num(s.loot.crafted)}</dd></div><div><dt>Dismantled</dt><dd>${num(s.loot.scrapped)}</dd></div><div><dt>Tokens earned</dt><dd>${num(s.loot.tokensEarned)}</dd></div></dl></div>`;
  }

  // -------------------------------------------------------------- card sheet

  get sheetOpen(): boolean {
    return !!this.sheet;
  }
  closeSheet(): void {
    this.sheet = this.sure = "";
    this.sheetEl.hidden = true;
    if (this.back?.isConnected) this.back.focus({ preventScroll: true });
    this.back = null;
    this.hooks.draw();
    this.opening.refresh();
  }
  private drawSheet(): void {
    const s = this.save;
    const y = this.sheetEl.scrollTop;
    const g = loot.find(s, this.sheet);
    const id = this.sheet.replace("card:", "");
    if (!g && !CARD[id]) return this.closeSheet();
    const body = g ? this.copySheet(g) : this.cardSheet(CARD[id]);
    this.sheetEl.hidden = false;
    this.sheetEl.innerHTML = `<header class="bar"><div class="purse" aria-label="Clubhouse Tokens">${tokens(s.loot.tokens)}</div><button class="round" data-a="sheet-close" data-v="" aria-label="Close">${icon("close")}</button></header>${body}`;
    this.sheetEl.scrollTop = y;
    this.photos(this.sheetEl);
  }

  private copySheet(g: GearItem): string {
    const s = this.save;
    const c = shapeOf(g);
    const worn = loot.isWorn(s, g);
    const now = wornMods(s, c.slot);
    const diff = worn || c.cosmetic ? "" : compare(now.mods, itemMods(g));
    const safe = loot.isSafe(s, g);
    const guarded = loot.isGuarded(s, g);
    const used = loot.buildWith(s, g);
    const value = loot.scrapValue(g);
    const have = s.loot.tokens;
    const fuel = loot.mergeable(s, g).length;
    const toggle = (k: "fav" | "lock", ic: string, on: string, off: string) =>
      `<button class="toggle" data-a="${k}" data-v="${g.id}" aria-pressed="${!!g[k]}">${icon(ic)}${g[k] ? on : off}</button>`;
    const act = (a: string, ic: string, label: string, cost: number, off = false) =>
      `<button class="price" data-a="${a}" data-v="${g.id}" ${off || have < cost ? "disabled" : ""}>${icon(ic)}${label}${cost ? `<small>${tokens(cost)}</small>` : ""}</button>`;
    const m = g.mods[this.mod];
    const tune = c.cosmetic
      ? ""
      : `<section class="work"><h3>Modifiers</h3><p>The bar shows how good each roll is. Pick one to change it.</p><ul class="mods">${modsInUse(
          g,
        )
          .map((_, i) => modRow(g, i, i === this.mod))
          .join("")}</ul>
        <div class="two">${act("polish", "spark", "Polish", loot.tuneCost(g), !m || m[1] > 0.99)}${act("reroll", "dice", "Reroll", loot.tuneCost(g))}</div><p>Polish moves the roll halfway to perfect. Reroll swaps it for a different random modifier.</p></section>
        <section class="work"><h3>Level ${g.level} of ${MAX_LEVEL}</h3><p>Each level strengthens every stat on the card by 4%.</p><div class="two">${act("level", "up", g.level >= MAX_LEVEL ? "Top level" : "Level up", g.level >= MAX_LEVEL ? 0 : loot.levelCost(g), !loot.canLevel(g))}
        <button class="price" data-a="merge" data-v="${g.id}" ${fuel && loot.canLevel(g) ? "" : "disabled"}>${icon("merge")}Merge<small>${fuel ? `${fuel} spare ${fuel === 1 ? "copy" : "copies"}` : "No spare copies"}</small></button></div><p>Merging uses up one spare copy of this card for a free level, and keeps the better roll of any modifier they share.</p></section>`;
    const big = rankOf(c.rarity) >= 4;
    const bin = safe
      ? `<p class="need">${worn ? "Equipped cards" : g.fav ? "Favorite cards" : g.lock ? "Locked cards" : g.stage ? "Evolved cards" : `Cards in a saved build (${esc(used!.name)})`} can't be dismantled</p>`
      : guarded
        ? `<p class="need">${icon("lock")} Protected. To dismantle it, change "Always protect" at the bottom of your locker.</p>`
        : this.sure === g.id
          ? `<p class="lead"><b>Dismantle this ${RARITY[c.rarity].name.toLowerCase()} card?</b> It can't be undone.</p><div class="two"><button class="big alt small" data-a="ask" data-v="">Keep it</button><button class="big danger small" data-a="scrap" data-v="${g.id}">Dismantle</button></div>`
          : `<button class="link" data-a="${big ? "ask" : "scrap"}" data-v="${g.id}">Dismantle for ${value} tokens</button>`;
    return `${bigCard(c, g)}
      <div class="two">${worn ? `<button class="big alt small" data-a="take-off" data-v="${g.id}">Take off</button>` : `<button class="big small" data-a="wear" data-v="${g.id}">Equip</button>`}<div class="toggles">${toggle("fav", "star", "Favorite", "Favorite")}${toggle("lock", "lock", "Locked", "Lock")}</div></div>
      ${worn || c.cosmetic ? "" : `<section class="work"><h3>Against your ${now.def.name}</h3>${diff ? `<ul class="diff">${diff}</ul>` : "<p>No difference in stats.</p>"}</section>`}
      ${this.setBox(c)}${tune}${this.evolution(g)}<section class="work end">${bin}</section>`;
  }
  /** The way to the next form, and the forms already reached. */
  private evolution(g: GearItem): string {
    const { unique } = CARD[g.card];
    if (!unique) return "";
    const e = EVOLVE[unique];
    const stage = g.stage ?? 0;
    const needs = loot.evolveNeeds(this.save, g);
    const names = [CARD[g.card].name, ...e.names];
    const forms = stage
      ? `<div class="forms" role="group" aria-label="Form">${names
          .slice(0, stage + 1)
          .map(
            (n, i) =>
              `<button data-a="form" data-v="${i}" aria-pressed="${formOf(g) === i}"><span class="thumb" data-thumb="${formId(g.card, i)}"></span>${n}</button>`,
          )
          .join(
            "",
          )}</div><p>Wear any form you've reached. Later ones trade fixed stats for a stronger ability and another modifier.${stage === TOP_FORM ? " In the Infinite Yard, each piece worn in its last form also starts you with an extra Power Bounce, up to two." : ""}</p>`
      : "";
    if (!needs) return `<section class="work evolve"><h3>Fully evolved</h3>${forms}</section>`;
    const ready = needs.every((n) => n.have >= n.goal);
    const drop = Math.round((1 - FORM.base[stage + 1] / FORM.base[stage]) * 100);
    return `<section class="work evolve"><h3>Evolution</h3>${forms}<div class="next"><span class="thumb" data-thumb="${formId(g.card, stage + 1)}"></span><div><b>${names[stage + 1]}</b><p>${e.texts[stage]}</p><p>One more modifier. ${drop}% less of its fixed stats.</p></div></div>
      <ul class="needs">${needs.map((n) => `<li class="${n.have >= n.goal ? "done" : ""}">${icon(n.have >= n.goal ? "check" : "lock")}<span>${n.text}</span><b>${num(Math.min(n.have, n.goal))}/${num(n.goal)}</b></li>`).join("")}</ul>
      <button class="big small" data-a="evolve" data-v="${g.id}" ${ready ? "" : "disabled"}>Evolve</button><p>Its level and modifiers stay. The spare copy is used up, and more can be crafted from the binder.</p></section>`;
  }
  private setBox(c: CardDef): string {
    if (!c.set) return "";
    const s = this.save;
    const set = SET[c.set];
    const n = wornGear(s.equipped, s.loot.items).sets.find((x) => x.set === set)?.count ?? 0;
    return `<section class="work" style="--s:${set.color}"><h3>${set.name} set</h3><p>${set.blurb} You're wearing ${n}.</p><ul class="bonus">${set.bonuses.map((b) => `<li class="${n >= b.need ? "on" : ""}"><b>${b.need} worn</b> ${b.text}</li>`).join("")}</ul></section>`;
  }
  /** The card in general, from the binder: found or not, kept or long dismantled. */
  private cardSheet(c: CardDef): string {
    const s = this.save;
    const at = s.loot.seen[c.id];
    const copies = s.loot.items
      .filter((i) => i.card === c.id)
      .sort((a, b) => rating(itemMods(b)) - rating(itemMods(a)));
    const cost = loot.craftCost(c);
    const can = loot.canCraft(s, c);
    const range = MOD_KEYS.map(
      (k) =>
        `<li><span>${STAT_NAMES[k]}</span><b>${statText(k, modValue(c.rarity, k, 0))} to ${statText(k, modValue(c.rarity, k, 1))}</b></li>`,
    ).join("");
    const from = PACK[c.from];
    return `${bigCard(c, undefined, at === undefined)}
      <section class="work"><h3>${at === undefined ? "Where to find it" : "Found"}</h3><p>${at === undefined ? "" : `First found ${new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}. `}In ${from.name}s${c.from === "cosmic" ? "" : " and better"}.</p>
      ${can ? `<button class="big small" data-a="craft" data-v="${c.id}" ${s.loot.tokens < cost ? "disabled" : ""}>Craft for ${tokens(cost)}</button>${s.loot.tokens < cost ? `<p class="need">You have ${num(s.loot.tokens)} tokens</p>` : ""}` : `<p class="need">${icon("lock")} Crafting unlocks at ${feet(from.unlockFt)} ft</p>`}</section>
      ${copies.length ? `<section class="work"><h3>Your ${copies.length === 1 ? "copy" : `${copies.length} copies`}</h3><div class="items">${copies.map((g) => mini(s, g)).join("")}</div></section>` : ""}
      ${this.setBox(c)}
      ${c.cosmetic || at === undefined ? "" : `<section class="work"><h3>Possible modifiers</h3><p>Every copy rolls ${MOD_COUNT[c.rarity]} of these.</p><ul class="stats">${range}</ul></section>`}`;
  }
}
