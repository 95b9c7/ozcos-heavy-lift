import { ABILITIES } from "../config/abilities";
import { BIOMES } from "../config/biomes";
import { ITEMS } from "../config/equipment";
import { UPGRADES } from "../config/upgrades";
import { abbreviate, feet } from "../core/format";
import type { Game } from "../game";
import { simulateCareer } from "../sim/career";
import type { Quality } from "../sim/hitting";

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
    <select data-s="ab"><option value="">Trigger ability</option>${ABILITIES.map((a) => `<option value="${a.id}">${a.name}</option>`).join("")}</select></p><pre data-o></pre></div>`;
  document.body.append(el);
  const css = document.createElement("style");
  css.textContent = `.debug{position:fixed;left:4px;top:40%;z-index:99;font:11px/1.35 monospace;color:#fff}.debug>div{background:#000c;padding:6px;width:270px}.debug button,.debug select,.debug input{font:inherit;margin:1px;color:#000;background:#fff;border:0;padding:3px 5px}.debug input{width:46px}.debug p{margin:3px 0}.debug pre{margin:0;white-space:pre-wrap}`;
  document.head.append(css);
  const body = el.querySelector("div")!;
  const out = el.querySelector<HTMLElement>("[data-o]")!;
  const p = game.progress;
  const done = () => {
    p.commit();
    if (game.phase === "home") game.home();
  };
  el.addEventListener("click", (e) => {
    const d = (e.target as HTMLElement).dataset.d;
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
    if (d === "reset") p.data = p.saves.reset();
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
