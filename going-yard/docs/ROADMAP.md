# Going Yard roadmap

The working record of the expansion: what exists, what is next, why the numbers are what they are,
and what has and has not been tested. Update it in the same commit as the work.

| Phase            | Contents                                                                   | State     |
| ---------------- | -------------------------------------------------------------------------- | --------- |
| 1. Refinement    | Audit, economy, sets, performance, responsiveness, builds, quality of life | Done      |
| 2. Replayability | Daily, Derby, Target, Trick Shot, Survival, Sandbox, world events, ghosts  | Done      |
| 3. Career        | XP, ranks, rewards, four skill trees, stadiums, lifetime statistics        | Done      |
| 4. Endgame       | Hall of Fame rewards, exclusive places, evolution, Infinite Yard           | Done      |
| 5. Polish        | Visual and audio pass, accessibility, optimization, regression, deployment | Pending   |

## Audit

**1. Architecture.** `src/config` holds every tunable table. `src/sim` holds the rules and runs
without a browser. `src/state` owns the save and every change to it. `src/render`, `src/audio` and
`src/ui` only listen to `FlightEvent`s. `src/game.ts` conducts. The live game, the bots, the tests and
the advisor all fly the same `Flight` class.

**2. Ready to reuse.**

- `Flight` takes a seed, stats and powers, so modes, daily challenges and ghosts need no new physics.
- `Progress.change()` applies, rewards and saves in one step. New rewards should go through it.
- `BIOMES` and `OBJECTS` are data. New places need a row, scenery and object models.
- Packs, tokens and coins cover every reward the brief asks for. No new currency is needed.
- `photo()` draws any gear for menus. `Opening` can stage other reveals.

**3. Gameplay and economy problems found.**

| Problem                                                   | Cause                                                 | Status |
| --------------------------------------------------------- | ----------------------------------------------------- | ------ |
| Upgrades alone stalled near 50K to 90K ft                 | Costs outgrew income                                  | Fixed  |
| Careers after induction 10 lasted 3 or 4 swings           | Upgrades, gear, rings and binder pages all multiplied | Fixed  |
| Cosmic was best at nearly everything late                 | Its gravity worked everywhere                         | Fixed  |
| Golden Glove lost its earnings lead late                  | Pay follows distance, and it flew a quarter as far    | Fixed  |
| Pack prices rose in step with records                     | Priced from the record payout                         | Fixed  |
| Hits in space lasted up to 94 s                           | Low gravity beats the friction ramp                   | Fixed  |
| A slightly early Power Bounce tap locked out the retry    | 0.3 s lockout, longer than the time left              | Fixed  |
| A Power Bounce caught just after landing gave no feedback | That path never announced itself                      | Fixed  |

**4. Performance.** Measured on the high tier: 55 to 81 draw calls and 153K to 243K triangles in every
place except the home field (247 calls, 344K). Three laps of all 16 places left memory flat at 30 MB
with no growth in geometries, textures or programs. The main cost was collision checks, which created
objects 120 times a second. They no longer do, and late hits simulate about 30% faster in Node.

**5. Save risks.** A build references copies that may later be merged or lost, so putting one on
skips missing pieces. The Hall bar now rises, so a career that had already qualified keeps its
induction once (`hallReady`). A save the game cannot
read, damaged or from a newer version, is set aside under its own key and never overwritten by play.

**6. Architecture changes.** Save version 3. `state/builds.ts`, `sim/advisor.ts`, `ui/builds.ts` and
`config/tips.ts` are new. Phase 2 should add a `Mode` object that `Game` consults for the pitch count,
seed, stats and settlement, in place of mode checks through `game.ts`. Phase 3's skills should enter
through `computeStats` and the `uniques` pattern in `Flight`.

**7. Order.** As in the table above. Ghosts come early in Phase 2, because daily challenges and Derby
reuse the recorder.

**8. Baseline.** The "before" columns below.

## Balance results

Bots at three skill levels: timing error of 75, 50 and 28 ms, and 25%, 50% and 80% of Power Bounces hit.
Repeat with the commands in the README. Bots don't use sweet bounces, builds or free choice of powers.

### Swings to reach 1,000,000 ft

Median of five careers.

| Player  | Strategy        | Before                   | After |
| ------- | --------------- | ------------------------ | ----- |
| Casual  | Upgrades only   | Never (50K ft after 200) | 210   |
| Casual  | Upgrades + shop | 131                      | 68    |
| Casual  | + free packs    | 63                       | 42    |
| Casual  | + bought packs  | 60                       | 38    |
| Regular | Upgrades only   | Never (74K ft after 200) | 164   |
| Regular | Upgrades + shop | 95                       | 41    |
| Regular | + free packs    | 58                       | 32    |
| Regular | + bought packs  | 38                       | 28    |
| Expert  | Upgrades only   | Never (87K ft after 200) | 110   |
| Expert  | Upgrades + shop | 87                       | 34    |
| Expert  | + free packs    | 35                       | 28    |
| Expert  | + bought packs  | 31                       | 24    |

The first career is quicker for everyone as a side effect of making upgrades viable. Packs still help,
and buying them now saves a few swings rather than being the answer. Phase 3 adds more to do before and
after 1M ft, so this was left alone.

### Swings per career across 25 inductions

Retiring at the first chance every time.

| Induction             | 1   | 2   | 3   | 5   | 8   | 10  | 15  | 20  | 25  |
| --------------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Regular, free, before | 42  | 12  | 9   | 5   | 5   | 5   | 4   | 3   | 3   |
| Regular, free, after  | 31  | 17  | 18  | 13  | 19  | 16  | 11  | 33  | 28  |
| Regular, shop, before | 78  | 60  | 28  | 14  | 8   | 7   | 5   | 4   | 4   |
| Regular, shop, after  | 50  | 29  | 29  | 17  | 14  | 18  | 18  | 14  | 50  |
| Casual, free, before  | 63  | 13  | 11  | 7   | 5   | 4   | 3   | 4   | 3   |
| Casual, free, after   | 57  | 17  | 32  | 21  | 35  | 17  | 9   | 42  | 60  |
| Expert, packs, before | 45  | 10  | 11  | 5   | 5   | 4   | 4   | 3   | 3   |
| Expert, packs, after  | 24  | 6   | 16  | 11  | 15  | 7   | 10  | 14  | 10  |

For a regular player with free packs at induction 25, the earnings multiplier fell from ×168 to ×26.
Every ring still adds to it.

### Sets

Full set against no set for a regular player with equal upgrades, as distance / coins.

| Stage        | Power      | Precision  | Bounce     | Distance    | Golden Glove | Cosmic      |
| ------------ | ---------- | ---------- | ---------- | ----------- | ------------ | ----------- |
| Early        | 3.8 / 4.2  | 3.4 / 4.3  | 2.7 / 3.9  | 3.4 / 5.1   | 1.9 / 8.0+   | 3.9 / 5.1   |
| Middle       | 4.7 / 2.6  | 4.7 / 2.9  | 4.0 / 3.3  | 4.9 / 3.9   | 2.3 / 8.2+   | 5.2 / 3.3   |
| Late, before | 9.2 / 4.1  | 5.6 / 2.9  | 4.9 / 3.5  | 7.7 / 4.7   | 3.1 / 5.5    | 12.4 / 5.6  |
| Late, after  | 9.4 / 5.1  | 12.3 / 6.7 | 7.8 / 5.5  | 14.3 / 8.9  | 3.7 / 13.9+  | 16.8 / 8.5  |
| Space        | 24.0 / 6.7 | 16.0 / 5.7 | 20.9 / 7.7 | 41.8 / 11.4 | 4.8 / 14.1   | 51.8 / 10.8 |

A plus marks figures taken just before Golden Glove's last bonus went from 150% to 175%.
Golden Glove earns the most at all 12 combinations of stage and skill. For experts late on, Power
Hitter flies furthest. Cosmic flies furthest in space for everyone, which is its purpose.

## Balancing decisions

- **Taper, don't cap.** `soften` lets power and aerodynamics count in full up to a knee, then adds
  the same amount per doubling. Every level is still worth buying.
- **Lasting bonuses add.** Upgrades, rings and binder pages add up, then gear multiplies the sum.
- **The Hall bar rises** as 1M × (inductions + 1)². It rises quickly at first, when saved gear is the
  biggest advantage, and lines up with new regions of space.
- **Pack prices rise at three quarters of the pace of income,** so a new record makes packs easier to
  afford.
- **Friction still starts at 32 s.** From 46 s the ball also grows heavy, because friction alone could
  not end hits in low gravity. The longest typical hit fell from 94 s to 76 s.
- **Shop gear costs more** (4 typical payouts, was 1.6), since it now matters less to have all of it.

## Phase 1 checklist

- [x] Audit, repeatable progression and prestige tools, before and after figures
- [x] Economy and set balance
- [x] Sweet bounces, fairer early taps, faster return to the plate, shorter wait for results
- [x] Five builds with rename, stat comparison and simulated recommendations
- [x] Locker rules: always protect a rarity, and how far bulk dismantling may go
- [x] Results: what carried the ball, nearest unlock, optional extra stats
- [x] Coming up list in Awards, one-time tips, "Spread my coins"
- [x] Save version 3 with migrations from versions 1 and 2, tested
- [x] Debug tools: rings, inductions, Hall bar, best build, strategies, migrations, performance

## Phase 2

- [x] Daily challenge: five formats in rotation, seven twists, powers and goals from the date
- [x] Home Run Derby, Target Practice, Survival, Trick Shot, Sandbox
- [x] Save version 4, with mode results kept through inductions
- [x] World events: eight, worked out from the save, shown on the home and results screens
- [x] Ghost of the record hit, with the gap in feet and a flight path chart on the results

### Decisions

- **Club gear.** The brief left gear open for most modes. With your own, upgrades would make every
  target trivial and an induction would put records out of reach. Club gear keeps scores about skill.
- **Derby ends at the first bounce**, so ten swings take about a minute.
- **Target Practice adds one control:** tap to drop. A gold ring shows where the ball would land.
- **Trick Shot has no "catch a pack" trick.** It would have made packs farmable.
- **Letting a pitch go by is free,** but the same pitch comes back, so there is nothing to fish for.
- **Pay.** Three stars pay 0.6 to 2 typical Classic hits, less than Classic pays for the same time.
  First-time stars add tokens and one pack per mode. A daily is worth 40 tokens, a pack and 3 hits.

### World events

One Classic hit in eight, starting with the ninth or later, never within two hits of another. The
choice is a hash of the world seed and the number of finished hits, so no dice are stored and
nothing can reroll it. Kinds are dealt in shuffled rounds. Event objects use their own dice, and a
hit without an event is identical to before. Numbers are in `config/events.ts`; measure them with
`npx tsx tools/events.ts 70 30`. Ground covered and pay, against the same hits in plain weather:

| Event          | Early career | Record 640K ft | Late career |
| -------------- | ------------ | -------------- | ----------- |
| Golden Hour    | 1.00 / 1.28  | 1.00 / 1.41    | 1.00 / 1.41 |
| Hurricane      | 1.12 / 1.22  | 1.16 / 1.81    | 1.18 / 2.42 |
| Supercharged   | 1.15 / 1.31  | 1.03 / 1.05    | 1.02 / 1.15 |
| Jackpot Run    | 1.02 / 1.25  | 1.05 / 1.28    | 1.03 / 1.38 |
| Meteor Shower  | 1.38 / 1.72  | 1.15 / 1.53    | 1.10 / 1.63 |
| UFO Invasion   | 1.24 / 1.47  | 1.10 / 1.42    | 1.05 / 1.39 |
| Gravity Storm  | not open     | 1.00 / 0.75    | 1.02 / 0.97 |
| Portal Anomaly | not open     | 1.19 / 1.87    | 1.06 / 1.31 |

A regular player reaches 1,000,000 ft in a median of 38 hits with events and 44 without (7 careers
each). Gravity Storm is the least rewarding and the first to look at if events feel uneven.

### Ghost

Eight samples a second, stored as text at four characters each: about 2 KB, at most 6 KB. It keeps
the best hit of the current career, and an induction clears it along with the record. Saves from
before ghosts get one from their next hit. Every Classic hit has its own obstacles, so the ghost
shows pace, not a line to copy. The results say so when it flew in an event. Modes have none.

### Bot results

Median of 60 runs. Stars are averages out of 3.

| Mode            | Casual       | Regular      | Expert       | Length      |
| --------------- | ------------ | ------------ | ------------ | ----------- |
| Derby           | 4,701 / 0.7  | 5,663 / 1.3  | 7,329 / 2.4  | about 70 s  |
| Target Practice | 765 / 1.4    | 990 / 2.4    | 1,190 / 2.9  | about 50 s  |
| Survival        | 5 / 1.2      | 6 / 1.7      | 6 / 1.9      | 3 to 4 min  |
| Trick Shot 1    | 3 / 2.6      | 3 / 2.8      | 3 / 2.8      | about 95 s  |
| Long Ball       | 15,104 / 0.9 | 22,331 / 1.6 | 31,282 / 2.1 | about 110 s |

Bots aim drops as well as they time swings, which flatters them in Target Practice. Its goals are the
ones most worth checking by hand.

## Phase 3

- [x] Career XP and ten ranks, kept through inductions, with packs, tokens and three exclusive items
- [x] Promotion screen, rank on the home screen, XP on every results screen
- [x] Lifetime statistics: 38 figures in five groups
- [x] Save version 5. Older saves start at a rank estimated from what they had already done
- [x] Debug: grant XP, set a rank. `npx tsx tools/ranks.ts regular 120` for pacing
- [x] Four skill trees, with points from career rank
- [x] Nine ballparks, looks and sound only
- [x] Fourteen career challenges, two for each rank from Minor League

### Ranks

Numbers are in `config/ranks.ts`. Everything that repeats inside a hit has a limit, so a perfect swing
with good bounces earns over 2.5 times what a weak, untouched one does. Ranks don't depend on records,
so they climb at the same pace after an induction. Hits needed, and hours including menus, for bots
that retire at every chance:

| Player  | High School | College | Minor | Major | All-Star   | MVP         |
| ------- | ----------- | ------- | ----- | ----- | ---------- | ----------- |
| Casual  | 4           | 13      | 25    | 45    | 76 (1.2 h) | 115 (1.9 h) |
| Regular | 4           | 12      | 24    | 40    | 67 (0.9 h) | 111 (1.8 h) |
| Expert  | 2           | 7       | 13    | 29    | 51 (0.8 h) | 93 (1.5 h)  |

The top three ranks were not simulated. The ladder lists only rewards that exist.

### Skill trees

36 skills in four trees of nine. Career XP gives 27 points in all: two for each promotion and one halfway
to the next. Everything costs 44, so nobody has the lot. Points are worked out from XP and never stored,
and skills can be swapped for free between hits, so there is nothing to regret or to farm.

Every skill is a rule and not a second copy of an upgrade, and those that push the ball have a limit per
hit. Measured with `npx tsx tools/skills.ts 36 <career length> trees`, against the same hits without:

| Swings into a career | Points by then | Ground, two strongest trees | Ground, Precision and Fortune |
| -------------------- | -------------- | --------------------------- | ----------------------------- |
| 12                   | 4              | x1.16 to x1.28              | x1.08                         |
| 35                   | 9              | x1.16 to x1.19              | x1.07                         |
| 100                  | 15             | x1.23                       | x1.03                         |

Precision looks weak here because bots tap with fixed skill. Its best skills (Absolute Focus, Second
Chance, Sweet Eye) help a person's timing, which a bot can't show. Skills are not used in the modes that
lend everyone the same gear. The balance bots play without skills, so careers in the tables above are the
slow case.

### Ballparks

Neighborhood Field, then Eastside High (rank 2), Ivy College Yard (3), Bottlecap Park (4), Skyline Stadium
(5), Championship Arena (7), Hall of Fame Grounds (first induction), Tranquility Park (hit a ball to the
Moon) and Cosmic Arena (rank 9). Each has its own buildings, crowd, grass, light, sky, pitcher's uniform,
crowd volume and walk-up tune. None changes the ball's flight, and there is nothing to upgrade.

One ballpark exists at a time and the last one is thrown away. The biggest, Championship Arena, draws 245,000
triangles against 169,000 at the first field, in the same number of draw calls. Upper decks use simple
people. Night follows the ball for the first 600 units and then fades into the day.

### Career challenges

Fixed set pieces in `config/challenges.ts`, played with club gear in the big ballparks. They reuse the
mode rules, so there is one scoring system. Stars pay tokens, a pack for the third, and XP, once each.
Goals come from `npx tsx tools/challenges.ts 40`: one star for most people, two for a regular player
and three for about one expert run in three.

## Phase 4

- [x] Hall of Fame tiers at 1, 3, 5, 10 and 25 inductions
- [x] Fifteen new places in three worlds, and the Infinite Yard
- [x] Advanced interactions: 23 new objects and 15 place rules
- [x] Equipment evolution: 11 cards, two later forms each

### Evolution

- Only cards with an ability evolve, so each form changes a rule and not only a number. The copy keeps
  its id, level and rolls, and old saves need no migration: the new fields are optional.
- Costs reuse what exists: level, spare copies, tokens, career rank, inductions, and one mission per
  card counted in Classic hits. Copies can be crafted, so luck is never required.
- Forms are a trade. They keep 86% and 72% of the slot's fixed bonus, so the plain form stays useful.
- Specialized gear for the Infinite Yard: each piece worn in its last form starts a hit there with one
  more Power Bounce, up to two.
- Evolved cards can't be dismantled or merged away.
- `npx tsx tools/evolution.ts 80 <middle|late|space> [abilities]`, same swings, against the plain form:
  late in a career and in space, ground is x0.98 to x1.05 for the first form and x0.99 to x1.11 for
  the last. Coins are x0.9 to x1.3 and x0.9 to x1.7. With 80 hits a cell, coins are noisy. The
  strongest last forms are Solar Windbreaker, and Universal Slugger in space. An early version of
  Universal Slugger reached x1.24 ground and was cut back.

### Worlds

- A world is another list of sixteen places over **the same feet**. Distances, payouts, unlocks and
  achievements don't move, so nothing already earned changes meaning (`src/config/places.ts`).
- Each place has its own scenery, landmark, light, things to hit and **one rule**. Every rule has a
  limit per hit, and pushes scale with the launch, so timing stays the biggest part of a hit.
- Modes, dailies and challenges always use the ordinary way out, so scores can be compared.
- **The Infinite Yard** makes a new route for every hit from the save, so a reload changes nothing.
  Any place can fill any stretch, which keeps that stretch's gravity and air. Places can borrow a
  second rule, more often at each depth milestone. One hit in ten has the Perfect Diamond somewhere.
- Seeing all of a world, and going deeper into the Yard, pays tokens, packs and six looks. No stats.
- `npx tsx tools/places.ts world 40 90` measures whole hits. `place 60` measures each place alone.

| Career length  | Parallel Earth, ground / coins | Multiverse    | Beyond Reality |
| -------------- | ------------------------------ | ------------- | -------------- |
| 60 swings, bot | ×0.99 / ×0.97                  | ×0.98 / ×0.93 | ×1.07 / ×1.66  |
| 90 swings, bot | ×1.01 / ×1.16                  | ×1.01 / ×1.31 | ×1.11 / ×2.30  |

Coins rise faster than ground because each stretch is worth many times the one before. Beyond
Reality is richer than Earth on purpose. It takes ten inductions to open.

## Soundtrack: "Out of the Park"

One piece, 112 BPM, 7/4 as 3+2+2, D Dorian, 16 measures (60 s). It starts at the first touch and
never restarts: the measure always comes from the audio clock. Screens and places only fade players
in and out, and new patterns enter on a downbeat.

- **Variation.** Four loops differ in who carries each phrase, piano inversion, passing notes, fills
  and arpeggio shape, so about four minutes pass before anything repeats. Chance is seeded.
- **Instruments** are synthesized once into short buffers (about 6 MB, 70 ms on a desktop, spread
  between frames). Bass and lead are two always-on synths, for slides. A note is two audio nodes.
- **Accents** are built from the sounding chord and follow the effects volume, so card reveals and
  big hits still ring with the music off. The old fixed chimes for those moments are gone.
- **Levels** were set by measurement above 250 Hz, which is about what a phone speaker plays.
  Arrangements sit between -14 and -19 dB RMS before the volume setting and peak under 0.92.
- A critical hit drops the band by about 30 dB. It is back within half a second.
- **Music lab:** `npm run dev`, DBG, Music lab. Force any mix and place, solo and trim instruments,
  fire accents, watch voices and scheduler time, save a WAV.

Judged by measurement only. The balance needs a pair of ears, and a phone.

## Known issues

- Not tested on a physical phone. Everything below is unchecked.
- One lucky critical hit with legendary gear can jump two or three places at once. This is partly the
  point of legendary gear, but watch it once skills arrive.
- The home field draws about three times as many calls as anywhere else. Phase 3's stadiums should
  share one instanced crowd.
- `game.ts` and `ui.ts` are each over 900 lines. Split them when modes arrive.

## Physical phone checklist

None of this has been done. Use one recent iPhone (Safari) and one mid-range Android (Chrome).

- [ ] Steady frame rate over ten hits, including the home field, Downtown and Space
- [ ] Auto quality settles and does not flip back and forth
- [ ] A tap lands when it feels like it should, with sound on and through Bluetooth
- [ ] Sweet bounces are possible but not easy
- [ ] Sound starts after the first tap, and returns after a call or a switch of apps
- [ ] The bass line can be heard on the phone's own speaker, and nothing sounds harsh for ten minutes
- [ ] Music carries on without a stumble through a long flight, and does not drain or heat the phone
- [ ] The ghost is easy to tell from the ball, and event banners don't distract from the pitch
- [ ] The promotion screen appears at a good moment and doesn't interrupt a quick "Again"
- [ ] Absolute Focus slows time gently and does not feel like a stutter
- [ ] Championship Arena keeps a steady frame rate on an older phone
- [ ] The Inverted Forest and the Dyson Sphere keep a steady frame rate, and nothing blocks the view
- [ ] Vibration on Android. iPhones have none in Safari
- [ ] Finding a build finishes within about ten seconds and the screen keeps moving
- [ ] Target Practice: the drop feels fair, and the ring is easy to follow
- [ ] Install to the home screen, then play in flight mode
- [ ] Close the app in mid-flight and mid-pack. Nothing is lost
- [ ] The notch and home bar cover nothing, and the page does not zoom or scroll
- [ ] Ten minutes of play without the phone getting hot, and note the battery used
- [ ] "Less motion" removes all flashes and shakes
