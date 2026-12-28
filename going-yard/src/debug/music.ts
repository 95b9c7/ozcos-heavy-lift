import type { GameAudio } from "../audio/audio";
import { LAYERS, type Layer, type Sting } from "../audio/score";
import { PLACES, type PlaceId, THEMES, type Theme } from "../audio/themes";
import { renderMusic, toWav } from "./render";

const STINGS: Sting[] = [
  ...(["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const),
  ...(["perfect", "legendaryHit", "critical", "power", "combo"] as const),
  ...(["record", "place", "pack", "induct"] as const),
];
const KNOBS = ["swing", "bass", "lead", "echo", "hall"] as const;

/** Development only: play with the soundtrack without playing the game. */
export function mountMusicLab(audio: GameAudio): void {
  document.querySelector(".lab")?.remove();
  audio.unlock();
  const band = audio.band;
  if (!band) return;
  const { lab } = band;
  const el = document.createElement("div");
  el.className = "lab";
  const options = (xs: string[]) => xs.map((x) => `<option>${x}</option>`).join("");
  el.innerHTML = `<style>.lab{position:fixed;inset:auto 0 0;z-index:120;max-height:70vh;overflow:auto;background:#111e;color:#fff;font:12px/1.4 monospace;padding:8px}.lab button,.lab select{font:inherit;color:#000;background:#fff;border:0;padding:4px 7px;margin:1px}.lab button[aria-pressed=true]{background:#ffd24a}.lab p{margin:5px 0}.lab .row{display:grid;grid-template-columns:64px 44px 1fr;gap:6px;align-items:center}.lab input{width:100%}</style>
    <p><button data-m="play">Pause</button> <button data-m="wav">Save this mix as WAV</button> <button data-m="close">Close</button></p>
    <p>Mix <select data-m="theme"><option value="">Game decides</option>${options(Object.keys(THEMES))}</select>
    Place <select data-m="place">${Object.entries(PLACES)
      .map(([id, p]) => `<option value="${id}">${p.name}</option>`)
      .join("")}</select></p>
    <label class="row">Energy<span></span><input type="range" data-m="energy" min="0" max="1" step="0.05" value="0.5"></label>
    <p><button data-m="tour">Tour every place</button> <button data-m="crit">Critical duck</button></p>
    <p>${STINGS.map((s) => `<button data-sting="${s}">${s}</button>`).join("")}</p>
    ${LAYERS.map((l) => `<div class="row"><span>${l}</span><button data-solo="${l}" aria-pressed="false">solo</button><input type="range" data-trim="${l}" min="0" max="2" step="0.05" value="${lab.trim[l]}" aria-label="${l} gain"></div>`).join("")}
    ${KNOBS.map((k) => `<label class="row">${k}<span></span><input type="range" data-knob="${k}" min="0" max="2" step="0.05" value="${lab[k]}"></label>`).join("")}
    <pre></pre>`;
  document.body.append(el);
  const get = (n: string) => el.querySelector<HTMLSelectElement>(`[data-m=${n}]`)!;
  const force = () => {
    const theme = get("theme").value as Theme | "";
    lab.force = theme
      ? { theme, place: get("place").value as PlaceId, energy: Number(get("energy").value) }
      : null;
  };
  let tour = 0;
  const out = el.querySelector("pre")!;
  const timer = setInterval(() => {
    const w = band.where();
    const s = band.stats;
    out.textContent = `measure ${w.measure + 1}/16  loop ${w.loop + 1}  beat ${w.at.toFixed(1)}  ${w.chord}
playing ${band.scene.theme} / ${band.scene.place}${lab.force ? ` (forced ${lab.force.theme} / ${lab.force.place})` : ""}
voices ${s.voices}  peak ${s.peak}  dropped ${s.dropped}
scheduler ${s.tickMs.toFixed(2)} ms a tick  ahead ${(s.ahead * 1000).toFixed(0)} ms  late ${s.late}`;
  }, 100);
  el.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.trim) lab.trim[t.dataset.trim as Layer] = Number(t.value);
    else if (t.dataset.knob) lab[t.dataset.knob as (typeof KNOBS)[number]] = Number(t.value);
    else force();
  });
  el.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    const { sting, solo, m } = b.dataset;
    if (sting) band.accent(sting as Sting);
    if (solo) {
      const on = lab.solo.has(solo as Layer);
      if (on) lab.solo.delete(solo as Layer);
      else lab.solo.add(solo as Layer);
      b.setAttribute("aria-pressed", String(!on));
    }
    if (m === "play") {
      lab.paused = !lab.paused;
      b.textContent = lab.paused ? "Play" : "Pause";
    } else if (m === "crit") {
      audio.criticalCrack(false);
      band.hush(true);
      setTimeout(() => {
        band.hush(false);
        band.accent("critical");
      }, 700);
    } else if (m === "tour") {
      clearInterval(tour);
      const places = Object.keys(PLACES) as PlaceId[];
      get("theme").value = "flight";
      let i = 0;
      const step = () => {
        get("place").value = places[i++];
        force();
        if (i === places.length) clearInterval(tour);
      };
      step();
      tour = window.setInterval(step, 7500);
    } else if (m === "wav") {
      const scene = lab.force ?? { ...band.scene };
      void renderMusic(60, [
        {
          at: 0,
          do: (x) => {
            x.scene = scene;
            Object.assign(x.lab, lab, { paused: false, force: null });
          },
        },
      ]).then(({ audio: a }) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(toWav(a));
        link.download = `out-of-the-park-${scene.theme}.wav`;
        link.click();
      });
    } else if (m === "close") {
      clearInterval(timer);
      clearInterval(tour);
      lab.solo.clear();
      lab.force = null;
      lab.paused = false;
      el.remove();
    }
  });
}
