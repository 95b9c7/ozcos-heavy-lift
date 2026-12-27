import { ABILITIES } from "../config/abilities";
import { BIOMES } from "../config/biomes";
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
import { computeStats } from "../sim/stats";
import * as loot from "../state/loot";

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
    <p><select data-s="set">${SETS.map((s) => `<option value="${s.id}">${s.name}</option>`).join("")}</select><button data-l="set">Wear 4+ of set</button></p><pre data-o></pre></div>`;
  document.body.append(el);
  const css = document.createElement("style");
  css.textContent = `.debug{position:fixed;left:4px;top:40%;z-index:99;font:11px/1.35 monospace;color:#fff}.debug>div{background:#000c;padding:6px;width:290px;max-height:56vh;overflow:auto}.debug button,.debug select,.debug input{font:inherit;margin:1px;color:#000;background:#fff;border:0;padding:3px 5px}.debug input{width:46px}.debug p{margin:3px 0}.debug pre{margin:0;white-space:pre-wrap}`;
  document.head.append(css);
  const body = el.querySelector("div")!;
  const out = el.querySelector<HTMLElement>("[data-o]")!;
  const p = game.progress;
  const done = () => {
    p.commit();
    game.engine.dress(outfit(p.data));
    if (game.phase === "home") game.home();
  };
  const pick = (name: string) => el.querySelector<HTMLSelectElement>(`[data-s=${name}]`)!.value;
  const give = (id: string): string => {
    p.data.loot.tokens += loot.craftCost(CARD[id]);
    p.data.allTimeFt = Math.max(p.data.allTimeFt, PACK[CARD[id].from].unlockFt);
    return loot.craft(p.data, id) ?? "";
  };
  const tools: Record<string, () => string | void> = {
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
