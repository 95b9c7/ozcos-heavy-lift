/** Pack report: `npx tsx tools/simulate-loot.ts [openings] [careers] [styles]` */
import { CARD, CARDS } from "../src/config/cards";
import { RARITIES } from "../src/config/equipment";
import { PACKS, TOKENS, configProblems } from "../src/config/packs";
import { abbreviate, feet } from "../src/core/format";
import { Rng } from "../src/core/rng";
import { type Style, simulateCareer } from "../src/sim/career";
import { rollPack } from "../src/sim/gear";

const openings = Number(process.argv[2] ?? 40_000);
const careers = Number(process.argv[3] ?? 7);
console.log("config problems:", configProblems().join("; ") || "none");

console.log(
  `\nMeasured rarity per card (${openings} packs each). "set" is the table, before the guarantee`,
);
for (const p of PACKS) {
  const rng = new Rng(7);
  const n = Object.fromEntries(RARITIES.map((r) => [r, 0]));
  let dry = 0;
  let longest = 0;
  let tokens = 0;
  for (let i = 0; i < openings; i++) {
    const r = rollPack(p.id, dry, rng);
    dry = r.dry;
    longest = Math.max(longest, dry);
    tokens += p.tokens;
    for (const c of r.pulls) {
      if ("tokens" in c) tokens += c.tokens;
      n["tokens" in c ? c.rarity : CARD[c.card].rarity]++;
      if ("card" in c) tokens += TOKENS[CARD[c.card].rarity].scrap;
    }
  }
  console.log(
    `  ${p.short.padEnd(13)}` +
      RARITIES.map(
        (r) => `${r.slice(0, 4)} ${((n[r] / openings / p.cards) * 100).toFixed(2)}/${p.odds[r]}`,
      ).join("  ") +
      `  longest dry ${longest}/${p.pity.within - 1}  tokens if all scrapped ${(tokens / openings).toFixed(0)}`,
  );
}

const styles = (process.argv[4]?.split(",") ?? ["upgrades", "shop", "free", "packs"]) as Style[];
const marks = [5, 10, 20, 35, 50, 70, 100, 130];
console.log("\nBest distance by attempt, regular player");
for (const style of styles) {
  const runs = Array.from({ length: careers }, (_, i) =>
    simulateCareer({ attempts: 130, skill: 0.05, bounceSkill: 0.5, seed: 100 + i, style }),
  );
  const mid = (f: (r: (typeof runs)[0]) => number) =>
    runs.map(f).sort((a, b) => a - b)[careers >> 1];
  console.log(
    `  ${style.padEnd(9)}` +
      marks.map((m) => `#${m} ${feet(mid((r) => r.log[m - 1].best))}`).join("  "),
  );
  const at = (ft: number) => mid((r) => r.log.findIndex((l) => l.best >= ft) + 1 || 999);
  console.log(`            1,000,000 ft at attempt ${at(1e6)}`);
  if (style === "upgrades" || style === "shop") continue;
  console.log(
    `            packs opened ${marks.map((m) => mid((r) => r.log[m - 1].packs)).join(" ")}; price as hits ${marks.map((m) => mid((r) => r.log[m - 1].packPrice / r.log[m - 1].earned).toFixed(1)).join(" ")}`,
  );
  const l = (f: (r: (typeof runs)[0]["save"]) => number) => mid((r) => f(r.save));
  console.log(
    `            different cards ${l((s) => Object.keys(s.loot.seen).length)}/${CARDS.length}, pulled ${RARITIES.map((r) => l((s) => s.loot.pulled[r])).join("/")}, repeats ${l((s) => Math.round((1 - Object.keys(s.loot.seen).length / Object.values(s.loot.pulled).reduce((a, b) => a + b, 0)) * 100))}%, tokens earned ${abbreviate(l((s) => s.loot.tokensEarned))}`,
  );
}
