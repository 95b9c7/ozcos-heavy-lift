import { EVENT } from "../config/events";
import { feet } from "../core/format";
import { type Ghost, type MarkKind, readGhost } from "../sim/ghost";

const W = 340;
const H = 92;
const LOOK: Record<MarkKind, [name: string, color: string]> = {
  b: ["Bounce", "#1b2036"],
  p: ["Power Bounce", "#f7b52c"],
  a: ["Power", "#8f42d0"],
  s: ["Stunt", "#1f8f4f"],
  k: ["Knock", "#d8322f"],
};

/** This hit drawn from the side, over the record it was chasing. */
export function flightPath(mine: Ghost, rival: Ghost | null): string {
  const a = readGhost(mine);
  if (!a) return "";
  const b = rival && readGhost(rival);
  const wide = Math.max(a.x.at(-1)!, b?.x.at(-1) ?? 0, 1);
  const tall = Math.max(20, ...a.y, ...(b?.y ?? []));
  const px = (x: number) => (6 + (x / wide) * (W - 12)).toFixed(1);
  const py = (y: number) => (H - 8 - (Math.max(0, y) / tall) * (H - 18)).toFixed(1);
  const line = (t: NonNullable<typeof a>) => {
    const step = Math.max(1, Math.floor(t.x.length / 240));
    let d = "";
    for (let i = 0; i < t.x.length; i++)
      if (i % step === 0 || i === t.x.length - 1)
        d += `${d ? "L" : "M"}${px(t.x[i])} ${py(t.y[i])}`;
    return d;
  };
  const used = [...new Set(a.marks.map((m) => m.kind))];
  const dots = a.marks
    .map(
      (m) =>
        `<circle cx="${px(a.x[m.i])}" cy="${py(a.y[m.i])}" r="${m.kind === "b" ? 2 : 3.2}" fill="${LOOK[m.kind][1]}"/>`,
    )
    .join("");
  const gap = rival ? mine.ft - rival.ft : 0;
  const versus = rival
    ? `${feet(Math.abs(gap))} ft ${gap >= 0 ? "past" : "short of"} the ghost${rival.event ? `, which flew in a ${EVENT[rival.event].name}` : ""}`
    : "";
  return `<h3 class="sub">Flight path</h3>
    <svg class="path" viewBox="0 0 ${W} ${H}" role="img" aria-label="Side view of the hit: ${feet(mine.ft)} feet, ${a.marks.length} marks${versus ? `, ${versus}` : ""}"><path d="M0 ${H - 5}H${W}" class="ground"/>${b ? `<path d="${line(b)}" class="rival"/><circle cx="${px(b.x.at(-1)!)}" cy="${py(b.y.at(-1)!)}" r="4" class="rival-end"/>` : ""}<path d="${line(a)}" class="mine"/>${dots}</svg>
    <ul class="travel-key">${used.map((k) => `<li><i style="background:${LOOK[k][1]}"></i>${LOOK[k][0]}</li>`).join("")}${b ? `<li><i class="dash"></i>Ghost, ${feet(rival!.ft)} ft</li>` : ""}</ul>${versus ? `<p class="versus">${versus}</p>` : ""}`;
}
