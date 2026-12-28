import { EVENTS, type EventId } from "../config/events";
import { eventFor } from "../sim/events";
import { mountMusicLab } from "./music";
import { dailyPlan, dayKey } from "../sim/modes";
import { ABILITIES } from "../config/abilities";
import { BIOMES, ROUTE } from "../config/biomes";
import { WORLD, WORLDS, type WorldId } from "../config/places";
import { routeFor } from "../sim/yard";
import { ITEMS } from "../config/equipment";
import { UPGRADES } from "../config/upgrades";
import { abbreviate, feet } from "../core/format";
import type { Game } from "../game";
import { simulateCareer } from "../sim/career";
import type { Quality } from "../sim/hitting";
import { CARD, CARDS, SETS } from "../config/cards";
import { RARITIES, type Rarity, STAT_NAMES, type StatKey } from "../config/equipment";
import {
  LOCKER_SIZE,
  MOD_COUNT,
  MOD_KEYS,
  PACK,
  PACKS,
  type TierId,
  configProblems,
} from "../config/packs";
import { Rng } from "../core/rng";
import { itemMods, modValue, outfit, rollPack } from "../sim/gear";
import { RANKS } from "../config/ranks";
import { STADIUMS, type StadiumId } from "../config/stadiums";
import { SKILLS } from "../config/skills";
import { computeStats } from "../sim/stats";
import * as loot from "../state/loot";
import { exportSave, validate } from "../state/save";
import { advise } from "../sim/advisor";
import { type GoalId, GOALS } from "../config/builds";
import type { Style } from "../sim/career";

const dayFrom = (n: number) => dayKey(new Date(Date.now() + n * 86_400_000));

/** Development only. main.ts imports this behind import.meta.env.DEV, so production never contains it. */
export function mountDebug(game: Game): void {
  (window as unknown as { game: Game }).game = game;
  const el = document.createElement("div");
  el.className = "debug";
  el.innerHTML = `<button data-d="toggle">DBG</button><div hidden><pre></pre>
    <p><button data-d="coins">+1M coins</button><button data-d="coins2">x1000 coins</button><button data-d="ups">+10 all upgrades</button><button data-d="ups0">Zero upgrades</button></p>
    <p><button data-d="gear">Unlock gear</button><button data-d="reset">Reset save</button><button data-d="freeze">Freeze ball</button><button data-d="crit">Always crit</button><button data-d="sim">Simulate 60</button></p>
    <p><select data-s="force"><option value="">Real timing</option>${["poor", "early", "late", "good", "great", "perfect", "legendary"].map((q) => `<option>${q}</option>`).join("")}</select>
    <label>Launch x<input data-s="scale" type="number" min="0.1" step="0.5" value="1"></label></p>
    <p><select data-s="tp"><option value="">Teleport to</option>${BIOMES.map((b) => `<option value="${b.ft}">${b.name}</option>`).join("")}</select>
    <select data-s="ab"><option value="">Trigger ability</option>${ABILITIES.map((a) => `<option value="${a.id}">${a.name}</option>`).join("")}</select></p>
    <p><b>Packs</b> <select data-s="tier">${PACKS.map((x) => `<option value="${x.id}">${x.name}</option>`).join("")}</select>
    <select data-s="rarity"><option value="">Real odds</option>${RARITIES.map((r) => `<option>${r}</option>`).join("")}</select></p>
    <p><button data-l="grant">Grant 1</button><button data-l="grant10">Grant 10</button><button data-l="open">Open now</button><button data-l="pity">Fill guarantee</button></p>
    <p><button data-l="rates">Rates, 20K packs</button><button data-l="check">Check save</button><button data-l="save">Loot save</button><button data-l="tokens">+1K tokens</button></p>
    <p><select data-s="card">${CARDS.map((c) => `<option value="${c.id}">${c.name} (${c.rarity})</option>`).join("")}</select><button data-l="make">Make</button><button data-l="stats">Stats</button></p>
    <p><select data-s="mod">${MOD_KEYS.map((k) => `<option value="${k}">${STAT_NAMES[k]}</option>`).join("")}</select><button data-l="mod">Best roll on worn bat</button></p>
    <p><select data-s="set">${SETS.map((s) => `<option value="${s.id}">${s.name}</option>`).join("")}</select><button data-l="set">Wear 4+ of set</button></p>
    <p><b>Career</b> <input data-s="rings" type="number" min="0" value="10"><button data-l="rings">Set rings</button><button data-l="inducted">Set inductions</button><button data-l="ready">Reach the Hall bar</button></p>
    <p><select data-s="goal">${GOALS.map((g) => `<option value="${g.id}">${g.name}</option>`).join("")}</select><button data-l="advise">Best build</button><button data-l="styles">Compare strategies</button></p>
    <p><b>Rank</b> <input data-s="xp" type="number" value="1000"><button data-l="xp">+ XP</button><select data-s="rank">${RANKS.map((r, i) => `<option value="${i}">${r.name}</option>`).join("")}</select><button data-l="rank">Set, and celebrate</button><select data-s="park">${STADIUMS.map((s) => `<option value="${s.id}">${s.name}</option>`).join("")}</select><button data-l="park">Visit</button><button data-l="allskills">All skills (this session)</button><button data-l="noskills">Clear skills</button></p>
    <p><b>Worlds</b> <select data-s="world">${WORLDS.map((w) => `<option value="${w.id}">${w.name}</option>`).join("")}</select><button data-l="world">Go</button><button data-l="yard">+25 deep</button><button data-l="route">Next route</button></p>
    <p><button data-l="migrate">Test migrations</button><button data-l="perf">Performance</button><button data-l="tips">Reset tips</button></p>
    <p><button data-l="music">Music lab</button></p>
    <p><b>Evolution</b> <select data-s="evo">${CARDS.filter((c) => c.unique)
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join(
        "",
      )}</select><button data-l="ready1">Give, ready to evolve</button><button data-l="evolved">Give and wear, fully evolved</button></p>
    <p><b>Events</b> <select data-s="event"><option value="">Real schedule</option>${EVENTS.map((e) => `<option value="${e.id}">${e.name}</option>`).join("")}</select><button data-l="event">Force</button><button data-l="events">Next 40 hits</button><button data-l="noghost">Forget ghost</button></p>
    <p><b>Modes</b> <input data-s="day" type="number" value="1" title="days from today"><button data-l="daily">Play that day</button><button data-l="days">List 14 dailies</button><button data-l="nodaily">Forget dailies</button><button data-l="score">+ score</button></p><pre data-o></pre></div>`;
  document.body.append(el);
  const css = document.createElement("style");
  css.textContent = `.debug{position:fixed;left:4px;top:40%;z-index:99;font:11px/1.35 monospace;color:#fff}.debug>div{background:#000c;padding:6px;width:290px;max-height:56vh;overflow:auto}.debug button,.debug select,.debug input{font:inherit;margin:1px;color:#000;background:#fff;border:0;padding:3px 5px}.debug input{width:46px}.debug p{margin:3px 0}.debug pre{margin:0;white-space:pre-wrap}`;
  document.head.append(css);
  const body = el.querySelector("div")!;
  const out = el.querySelector<HTMLElement>("[data-o]")!;
  const p = game.progress;
  const done = () => {
    p.commit();
    game.dress();
    if (game.phase === "home") game.home();
  };
  const pick = (name: string) =>
    el.querySelector<HTMLSelectElement | HTMLInputElement>(`[data-s=${name}]`)!.value;
  const give = (id: string): string => {
    p.data.loot.tokens += loot.craftCost(CARD[id]);
    p.data.allTimeFt = Math.max(p.data.allTimeFt, PACK[CARD[id].from].unlockFt);
    return loot.craft(p.data, id) ?? "";
  };
  /** A copy with everything its next form asks for. */
  const ripe = (card: string, id = give(card)): string => {
    give(card);
    const g = loot.find(p.data, id)!;
    g.level = 5;
    g.feat = 1e4;
    p.data.xp = Math.max(p.data.xp, RANKS[6].xp);
    p.data.rankSeen = Math.max(p.data.rankSeen, 7);
    p.data.inductions = Math.max(p.data.inductions, 3);
    p.data.loot.tokens += 2000;
    return id;
  };
  const tools: Record<string, () => string | void> = {
    world: () => {
      p.data.inductions = Math.max(p.data.inductions, WORLD[pick("world") as WorldId].inductions);
      p.data.world = pick("world") as WorldId;
      return ROUTE.map((b) => b.name).join(", ");
    },
    yard: () => void (p.data.yard += 25),
    route: () => {
      const r = routeFor(p.data);
      return r
        .map((b) => `${b.name}: ${[b.rule, b.twist].filter(Boolean).join(" + ") || "no rule"}`)
        .join("\n");
    },
    ready1: () => {
      const id = ripe(pick("evo"));
      return `${loot.find(p.data, id)!.card} is in the locker and has all it needs`;
    },
    evolved: () => {
      const id = ripe(pick("evo"));
      while (loot.evolve(p.data, id)) ripe(pick("evo"), id);
      p.change((s) => loot.wear(s, id));
    },
    xp: () => void p.change((s) => (s.xp += Number(pick("xp")))),
    rank: () => {
      const n = Number(pick("rank"));
      p.data.rankSeen = Math.max(1, n);
      p.change((s) => ((s.xp = RANKS[n].xp), true));
    },
    park: () => {
      p.data.park = pick("park") as StadiumId;
    },
    allskills: () => {
      p.data.skills = SKILLS.map((s) => s.id);
    },
    noskills: () => {
      p.data.skills = [];
    },
    event: () => {
      game.debug.event = (pick("event") || undefined) as EventId | undefined;
    },
    events: () =>
      Array.from({ length: 40 }, (_, i) => i + p.data.stats.attempts)
        .map((n) => [n + 1, eventFor(p.data, n)] as const)
        .filter(([, e]) => e)
        .map(([n, e]) => `hit ${n}: ${e}`)
        .join("\n"),
    noghost: () => {
      p.data.ghost = null;
    },
    music: () => {
      body.hidden = true;
      mountMusicLab(game.audio);
    },
    grant: () => void (p.data.loot.packs[pick("tier") as TierId] += 1),
    grant10: () => void (p.data.loot.packs[pick("tier") as TierId] += 10),
    open: () => {
      const t = pick("tier") as TierId;
      if (p.data.loot.reveal) return "Finish the open pack first";
      p.data.loot.packs[t]++;
      if (
        !p.change((s) => loot.openPacks(s, t, 1, (pick("rarity") || undefined) as Rarity)).result
      ) {
        p.data.loot.packs[t]--;
        return "Locker full";
      }
      game.ui.loot.opening.start();
    },
    pity: () => {
      const t = pick("tier") as TierId;
      p.data.loot.dry[t] = PACK[t].pity.within - 1;
      return `The next ${PACK[t].name} must hold ${PACK[t].pity.rarity} or better`;
    },
    tokens: () => void (p.data.loot.tokens += 1000),
    rates: () => {
      const pack = PACK[pick("tier") as TierId];
      const rng = new Rng(Date.now() % 1e9);
      const n = Object.fromEntries(RARITIES.map((r) => [r, 0]));
      let dry = 0;
      let longest = 0;
      let forced = 0;
      for (let i = 0; i < 20_000; i++) {
        if (dry >= pack.pity.within - 1) forced++;
        const r = rollPack(pack.id, dry, rng);
        dry = r.dry;
        longest = Math.max(longest, dry);
        for (const c of r.pulls) n["tokens" in c ? c.rarity : CARD[c.card].rarity]++;
      }
      return `${pack.name}: measured / set\n${RARITIES.map((r) => `${r} ${((n[r] / 20_000 / pack.cards) * 100).toFixed(2)} / ${pack.odds[r]}`).join("\n")}\nlongest dry run ${longest}, limit ${pack.pity.within - 1}\nguarantee used ${((forced / 20_000) * 100).toFixed(1)}% of packs`;
    },
    check: () =>
      [...configProblems(), ...loot.lootProblems(p.data)].join("\n") ||
      `Config and save are fine. ${p.data.loot.items.length}/${LOCKER_SIZE} cards`,
    save: () => {
      const { items, seen, ...rest } = p.data.loot;
      return JSON.stringify(
        { ...rest, seen: Object.keys(seen).length, items: items.slice(-6) },
        null,
        1,
      );
    },
    make: () => {
      const id = give(pick("card"));
      const g = loot.find(p.data, id);
      return g
        ? `${id} ${CARD[g.card].name}\n${Object.entries(itemMods(g))
            .map(([k, v]) => `${k} ${v.toFixed(3)}`)
            .join("\n")}`
        : "Locker full";
    },
    mod: () => {
      const g = loot.find(p.data, p.data.equipped.bat);
      if (!g) return "Equip a bat from a pack first";
      const k = pick("mod") as StatKey;
      const i = g.mods.findIndex((m) => m[0] === k);
      g.mods[i < 0 ? 0 : i] = [k, 1];
      return `${STAT_NAMES[k]} +${(modValue(CARD[g.card].rarity, k, 1, g.level) * 100).toFixed(1)}%, ${MOD_COUNT[CARD[g.card].rarity]} modifiers`;
    },
    set: () => {
      for (const c of CARDS.filter((x) => x.set === pick("set"))) loot.wear(p.data, give(c.id));
      return tools.stats() as string;
    },
    rings: () => void (p.data.rings = Math.max(0, Number(pick("rings")) || 0)),
    inducted: () => void (p.data.inductions = Math.max(0, Number(pick("rings")) || 0)),
    ready: () => {
      p.data.bestFt = Math.max(p.data.bestFt, p.hallBar);
      p.data.allTimeFt = Math.max(p.data.allTimeFt, p.data.bestFt);
    },
    tips: () => void (p.data.tips = []),
    daily: () => game.startRun(dailyPlan(dayFrom(Number(pick("day"))))),
    days: () =>
      Array.from({ length: 14 }, (_, i) => dailyPlan(dayFrom(i)))
        .map((d) => `${d.daily} ${d.mode} ${d.twist} ${d.powers.join("+")} ${d.goals.join("/")}`)
        .join("\n"),
    nodaily: () => void (p.data.modes.daily = {}),
    score: () => {
      if (game.run) game.run.score += Math.ceil(game.run.plan.goals[0] / 2);
    },
    advise: () => {
      const job = advise(p.data, pick("goal") as GoalId);
      let r = job.next();
      while (!r.done) r = job.next();
      const { before, after, gear, powers } = r.value;
      return `${feet(before.feet)} -> ${feet(after.feet)} ft\n${abbreviate(before.coins)} -> ${abbreviate(after.coins)} coins\n${JSON.stringify(gear)}\n${powers.join(", ")}`;
    },
    styles: () =>
      (["upgrades", "shop", "free", "packs"] as Style[])
        .map((style) => {
          const { log } = simulateCareer({
            attempts: 40,
            skill: 0.05,
            bounceSkill: 0.5,
            seed: 9,
            style,
          });
          return `${style}: #10 ${feet(log[9].best)}, #20 ${feet(log[19].best)}, #40 ${feet(log[39].best)}`;
        })
        .join("\n"),
    /** Runs a copy of this save through every older format. The real save is never touched. */
    migrate: () =>
      [1, 2, 3]
        .map((version) => {
          const old = JSON.parse(JSON.stringify(p.data)) as Record<string, unknown>;
          old.version = version;
          if (version < 3) for (const k of ["builds", "tips", "hallReady"]) delete old[k];
          if (version < 2) delete old.loot;
          const v = validate(old);
          const same =
            !!v &&
            v.coins === p.data.coins &&
            v.rings === p.data.rings &&
            JSON.stringify(v.upgrades) === JSON.stringify(p.data.upgrades) &&
            (version < 2 || v.loot.items.length === p.data.loot.items.length);
          return `v${version}: ${same ? "ok" : "LOST DATA"}`;
        })
        .join("\n") + `\ncode length ${exportSave(p.data).length}`,
    perf: () => {
      const { render, memory, programs } = game.engine.renderer.info;
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return `${game.engine.fps.toFixed(0)} fps, tier ${game.engine.tier}\n${render.calls} calls, ${render.triangles} triangles\n${memory.geometries} geometries, ${memory.textures} textures, ${programs?.length} programs${heap ? `\n${(heap.usedJSHeapSize / 1e6).toFixed(0)} MB heap` : ""}`;
    },
    stats: () =>
      Object.entries(computeStats(p.data))
        .filter(([, v]) => typeof v === "number")
        .map(([k, v]) => `${k} ${(v as number).toFixed(3)}`)
        .join("\n"),
  };
  el.addEventListener("click", (e) => {
    const { d, l } = (e.target as HTMLElement).dataset;
    if (l) {
      out.textContent = tools[l]() ?? "Done";
      done();
    }
    if (d === "toggle") body.hidden = !body.hidden;
    if (d === "coins") p.data.coins += 1e6;
    if (d === "coins2") p.data.coins = (p.data.coins + 1) * 1000;
    if (d === "ups")
      for (const u of UPGRADES) p.data.upgrades[u.id] = Math.min(u.max, p.data.upgrades[u.id] + 10);
    if (d === "ups0") for (const u of UPGRADES) p.data.upgrades[u.id] = 0;
    if (d === "gear") {
      p.data.owned = ITEMS.map((i) => i.id);
      p.data.allTimeFt = Math.max(p.data.allTimeFt, 3e8);
    }
    if (d === "reset") p.replace(p.saves.reset());
    if (d === "freeze") game.debug.freeze = !game.debug.freeze;
    if (d === "crit") game.debug.crit = !game.debug.crit;
    if (d === "sim") {
      const { log } = simulateCareer({
        attempts: 60,
        skill: 0.05,
        bounceSkill: 0.5,
        seed: Date.now() % 1e6,
      });
      out.textContent = [1, 5, 10, 20, 40, 60]
        .map((n) => `#${n} best ${feet(log[n - 1].best)} +${abbreviate(log[n - 1].earned)}`)
        .join("\n");
    }
    if (d && d !== "toggle" && d !== "sim" && d !== "freeze" && d !== "crit") done();
  });
  el.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.dataset.s === "force") game.debug.force = (t.value || undefined) as Quality | undefined;
    if (t.dataset.s === "scale") game.debug.launchScale = Number(t.value) || 1;
    if (t.dataset.s === "tp" && t.value) game.flight?.teleport(Number(t.value));
    if (t.dataset.s === "ab" && t.value) game.flight?.trigger(t.value as never, true);
    if (t.dataset.s === "tp" || t.dataset.s === "ab") t.value = "";
  });
  setInterval(() => {
    if (body.hidden) return;
    const s = game.snapshot();
    const f = game.flight;
    el.querySelector("pre")!.textContent =
      `${s.fps.toFixed(0)}fps tier${s.tier} ${s.calls} calls ${(s.triangles / 1000).toFixed(0)}k tris\n${s.phase} ${s.quality}` +
      (f
        ? `\nx${f.x.toFixed(0)} y${f.y.toFixed(1)} vx${f.vx.toFixed(0)} vy${f.vy.toFixed(0)}\nboosts ${f.boosts} objs ${f.objects.length} t${f.time.toFixed(1)}`
        : "");
  }, 200);
}
