# Going Yard

A portrait, one-thumb browser game: time a swing, watch the ball travel from the ballpark to
interstellar space, spend the coins, hit it further. It is self-contained in this folder and shares
nothing with the website in the parent directory.

## Run it

```sh
npm install
npm run dev          # game plus the debug panel (tap DBG)
npm run build        # production PWA in dist/
npm run preview      # serve dist/
npm run build:single # one self-contained HTML file in dist-single/ (no offline install)
```

| Check                       | What it covers                                                    |
| --------------------------- | ----------------------------------------------------------------- |
| `npm run typecheck`         | Types                                                             |
| `npm test`                  | Physics, world generation, economy, saves, prestige, items, packs |
| `npm run test:e2e`          | A real attempt, purchase and reload in Chromium (build first)     |
| `node e2e/play.mjs offline` | Second launch with no network                                     |
| `node e2e/play.mjs sizes`   | Small phone to tablet layouts                                     |
| `node e2e/play.mjs modes`   | Sandbox, a full Target Practice run, leaving a daily              |
| `node e2e/play.mjs events`  | A Golden Hour, then a hit flown against its ghost                 |
| `node e2e/play.mjs career`  | An older save gets its rank once, tabs fit, a hit earns XP        |
| `node e2e/play.mjs packs`   | Opens a pack, reloads mid-reveal, equips a card                   |
| `npm run sim`               | Bot careers at three skill levels, for tuning the economy         |

## Stack

Three.js, TypeScript and Vite, with plain DOM and CSS for menus. Three.js gives real depth, lighting
and shadows at a small download (about 200 kB gzipped for the whole script). A 2D engine such as
Phaser would have had to fake the camera work; a full engine such as Unity or Babylon would load much
more on a phone. Menus are DOM so they get crisp text, scrolling and accessibility for free. All art
is built in code and all audio is synthesized, so there are no asset files to license or load.

## Structure

```
src/config   every number and content table: balance, upgrades, objects, abilities, gear, places
src/sim      the game rules, with no rendering or browser code: hitting, flight, terrain, economy
src/state    save format, validation, progression, Hall of Fame
src/render   Three.js: world, objects, characters, camera, particles
src/audio    synthesized effects, and the adaptive soundtrack: score.ts (the notes), samples.ts
             (instruments), themes.ts (who plays when), manager.ts (transport, buses, ducking)
src/ui       menus and HUD
src/debug    developer panel; loaded only in dev and absent from production builds
src/game.ts  connects them and owns the frame loop
```

## Decisions worth knowing

- **The simulation is separate from the picture.** `src/sim` runs in Node. The balance bots and tests
  play exactly the rules the player gets. Rendering, sound and UI react to events it emits.
- **Fixed 120 Hz physics.** Results do not depend on frame rate; drawing interpolates between steps.
  Collisions are swept, so a fast ball cannot pass through an object.
- **Distance is stretched, not simulated.** The world is a bounded number of units long. Position maps
  to feet linearly to 2,000 ft, then exponentially, so space is reachable without huge coordinates
  or ten-minute flights. Distances are arcade thresholds, not astronomy.
- **World events can't be rerolled.** One Classic hit in eight has one, worked out from the save's world
  seed and its count of finished hits. Reloading or missing changes nothing. See `config/events.ts`.
- **Ballparks are only for looks.** `config/stadiums.ts` holds colours, light and unlocks, and
  `render/venues.ts` builds each one. A `skin` replaces the scenery around the first field.
- **Career rank only goes up.** XP is separate from records and coins, and an induction leaves it alone.
  Every number is in `config/ranks.ts`.
- **Skills are rules, not numbers.** `config/skills.ts` has the four trees and every figure they use;
  `Flight` asks `knows(id)` or spends a limited `skill(id, most)`. Points come from Career XP and are never
  stored. `npx tsx tools/skills.ts 40 35` measures each one.
- **The ghost is a recording.** Eight positions a second, packed into a short string in the save. It is
  drawn beside the ball and never touches the simulation.
- **Encounters are placed ahead of the ball.** Objects are seeded around the predicted landing area so
  attempts stay eventful at any power. Repeated launchers weaken, and friction rises after 32 seconds,
  so every attempt ends.
- **Critical hits stop time.** `src/render/impact.ts` freezes the real batter at contact and redraws
  them as brush ink in two shader passes, from a run of camera angles. No pictures are involved, so
  new gear is inked automatically. Each shot's look is one row in `STYLE`. Full-screen flashing can
  trigger seizures, so light and dark shots are ordered to stay within three flashes a second. A test
  enforces it. "Critical hit flashes" and "Less motion, no flashes" in Settings both turn them off.
- **Only nearby terrain exists.** Chunks, objects and particles are recycled, and repeated props are
  instanced. In auto mode the quality tier follows measured frame time.
- **Saves are defensive.** Each is versioned and validated field by field, with a rolling backup used
  if the main copy is damaged. Add migrations in `src/state/save.ts` when bumping `SAVE_VERSION`.

## Tuning

Change `src/config` and never the logic. `balance.ts` holds physics, timing windows, payouts and
prestige. Run `npm run sim` afterwards. It prints distance and income by attempt, and when each
place is first reached. `npx tsx tools/progression.ts career regular` compares four ways to play, and
`npx tsx tools/progression.ts prestige regular free 25` plays 25 inductions in a row. Targets and
the latest results are in [docs/ROADMAP.md](docs/ROADMAP.md).

Launch power, aerodynamics and rings count in full to a knee and then taper (`soften`, `ringWeight`).
Lasting earnings bonuses add to each other before gear multiplies them. Without both rules, careers
after the tenth induction last three swings.

## Builds

Five saved outfits hold gear, looks, powers and skills. `src/sim/advisor.ts` recommends gear by flying the
same simulated swings with each candidate outfit. It never looks at rarity. It works in slices of a
few milliseconds, so the screen stays responsive. Cards used in a build cannot be dismantled.

## Dugout Packs

Packs hold collectible gear with random modifiers. They are earned by hitting (places, awards, every
ten hits, inductions, packs caught in flight) or bought with coins. There is no real-money purchase.

- **Tables:** `src/config/packs.ts` has the tiers, odds, guarantees, modifier ranges, caps, token costs,
  pickups and rewards. `src/config/cards.ts` has the 55 cards, six sets and special abilities.
  `configProblems()` checks them, including that each tier's odds total 100%.
- **Rolls:** `src/sim/gear.ts`. Contents are rolled and saved before the opening scene starts, so a
  reload cannot change or lose them. The dice are saved too, so importing an old save gives the same
  next pull.
- **Spending:** `src/state/loot.ts` buys, opens, dismantles, levels, merges, polishes, rerolls and
  crafts. Every card can be crafted directly for a fixed token price once its tier is unlocked.
- **Evolution:** the 11 legendary and mythic cards with an ability each have two later forms, in
  `src/config/evolve.ts`. A form needs level 5, a spare copy (found or crafted), tokens, a career rank
  and the card's own mission. The last one also needs three inductions. Each form makes the ability
  stronger and adds a modifier, for less of the fixed bonus. Any form reached can be worn at any time.
- **Ceilings:** pack stats taper towards `CAPS`, so no mix of cards breaks the physics.
- **Tuning:** `npx tsx tools/simulate-loot.ts` compares measured odds with the tables and plays four
  bot styles. `npx tsx tools/compare-builds.ts` compares the six sets, and
  `npx tsx tools/evolution.ts 80 late` the evolved forms. Golden
  Glove earns the most everywhere, Cosmic flies furthest beyond the clouds and the others lead in
  between. A test holds Golden Glove to that.

## Modes

Classic is the career. Everything else is a `Run` (`src/sim/modes.ts`): a fixed number of swings played
for a score, with no idea of rewards or the screen. `src/state/modes.ts` turns a finished run into coins,
tokens and packs. Numbers live in `src/config/modes.ts`.

- **Home Run Derby, Target Practice, Survival and Trick Shot** lend everyone the same club gear, so a
  score only measures hitting. They never touch Classic records, swing totals or awards. Their
  stars do earn Career XP.
- **The daily challenge** is made from the device's date: mode, twist, powers, goals, pitches and world.
  Each star pays once per date. There is no server, so scores aren't verified and nothing claims they
  are. Raise `DAILY_VERSION` if a physics change would alter a day.
- **Career challenges** are fixed plans in `config/challenges.ts`, two for each rank from Minor League.
  `npx tsx tools/challenges.ts 40` plays bots through them to set the goals.
- **Sandbox** uses your own gear and saves nothing. A test compares the save before and after.

`npx tsx tools/modes.ts <mode> 60` plays bots through a mode and prints scores, stars and length.

## Hall of Fame

Unlocks at 1,000,000 ft and is always optional. Each induction raises the distance the next one needs:
4M, 9M, 16M and so on (`hallBar`).

- **Resets:** coins, upgrades, shop gear and the career record.
- **Keeps:** packs, cards, tokens, rings, all-time record, achievements and their gear, lifetime stats, settings.
- **Gives:** rings (permanent earnings and power), exclusive gear, and a fresh world layout.

### Worlds

Inductions also open other worlds, chosen under Modes, then Places:

| Inductions | Opens                                                                         |
| ---------- | ----------------------------------------------------------------------------- |
| 1          | The Hall of Fame Grounds, The Immortal bat and a plaque to customize          |
| 3          | Parallel Earth: five familiar places gone differently                         |
| 5          | The Multiverse: five stranger ones on top                                     |
| 10         | Beyond Reality: everything after the clouds is replaced                       |
| 25         | The Infinite Yard: a new route on every hit, with rules that start to combine |

The feet are the same in all of them. Places, objects and one rule for each place are in
`src/config/places.ts`, tiers and rewards in `src/config/hall.ts`.

## Status

The expansion plan, balance results, known issues and the phone checklist live in
[docs/ROADMAP.md](docs/ROADMAP.md). Not yet verified: frame rate, haptics and sound on physical
phones. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
