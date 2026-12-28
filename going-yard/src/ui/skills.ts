import {
  SIGNATURE_AT,
  SKILL,
  SKILLS,
  type SkillId,
  TREE,
  TREES,
  type TreeId,
  blocked,
  skillPoints,
  spent,
} from "../config/skills";
import type { SaveData } from "../state/save";
import { icon } from "./icons";

const COL = [18, 50, 82];
const ROW = [12, 37, 63, 88];

/** One tree, drawn root first, with the chosen skill explained underneath. */
export function skillsPanel(d: SaveData, tree: TreeId, picked: SkillId | ""): string {
  const t = TREE[tree];
  const list = SKILLS.filter((s) => s.tree === tree);
  const points = skillPoints(d.xp);
  const left = points - spent(d.skills);
  const has = (id: SkillId) => d.skills.includes(id);
  const inTree = (id: TreeId) => d.skills.filter((s) => SKILL[s].tree === id);
  const tabs = TREES.map(
    (x) =>
      `<button data-a="tree" data-v="${x.id}" aria-pressed="${x.id === tree}" style="--t:${x.color}">${icon(x.icon)}<span>${x.name}</span><b>${spent(inTree(x.id))}</b></button>`,
  ).join("");
  const lines = list
    .flatMap((s) =>
      s.needs.map((n) => {
        const a = SKILL[n];
        return `<path class="${has(n) ? (has(s.id) ? "on" : "open") : ""}" d="M${COL[a.col]} ${ROW[a.row]}L${COL[s.col]} ${ROW[s.row]}"/>`;
      }),
    )
    .join("");
  const sel = SKILL[picked as SkillId]?.tree === tree ? SKILL[picked as SkillId] : list[0];
  const nodes = list
    .map((s) => {
      const state = has(s.id) ? "on" : blocked(d.skills, s.id, points) ? "shut" : "open";
      return `<button class="node ${state} ${s.row === 3 ? "sig" : ""}" data-a="skill" data-v="${s.id}" aria-pressed="${s === sel}" style="left:${COL[s.col]}%;top:${ROW[s.row]}%" aria-label="${s.name}, ${state === "on" ? "learned" : state === "open" ? "can be learned" : "locked"}">${icon(s.icon)}</button>`;
    })
    .join("");
  const why = blocked(d.skills, sel.id, points);
  const act = has(sel.id)
    ? `<button class="big alt small" data-a="forget" data-v="${sel.id}">Unlearn</button>`
    : `<button class="big small" data-a="learn" data-v="${sel.id}" ${why ? "disabled" : ""}>${why ?? `Learn for ${sel.cost} ${sel.cost === 1 ? "point" : "points"}`}</button>`;
  return `<div class="trees" role="group" aria-label="Skill tree">${tabs}</div>
    <div class="scroll" style="--t:${t.color}"><p class="points"><b>${left}</b> ${left === 1 ? "point" : "points"} to spend <span>${t.text}</span></p>
    <div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}</div>
    <p class="lead">Career rank earns points: two for each promotion and one on the way. Unlearning is free, whenever you like. Signatures open at ${SIGNATURE_AT} points in their tree. Skills work in Classic, and stay through the Hall of Fame.</p>
    ${inTree(tree).length ? `<button class="link" data-a="forget-tree" data-v="${tree}">Clear this tree</button>` : ""}</div>
    <section class="skill" style="--t:${t.color}"><h3>${sel.name}${sel.row === 3 ? "<small>Signature</small>" : ""}</h3><p>${sel.text}</p>${act}</section>`;
}
