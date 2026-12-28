# Going Yard roadmap

The working record of the expansion: what exists, what is next, why the numbers are what they are,
and what has and has not been tested. Update it in the same commit as the work.

| Phase            | Contents                                                                   | State   |
| ---------------- | -------------------------------------------------------------------------- | ------- |
| 1. Refinement    | Audit, economy, sets, performance, responsiveness, builds, quality of life | Done    |
| 2. Replayability | Daily, Derby, Target, Trick Shot, Survival, Sandbox, world events, ghosts  | Next    |
| 3. Career        | XP, ranks, rewards, four skill trees, stadiums, lifetime statistics        | Pending |
| 4. Endgame       | Hall of Fame rewards, exclusive places, evolution, Infinite Yard           | Pending |
| 5. Polish        | Visual and audio pass, accessibility, optimization, regression, deployment | Pending |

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

## Phase 2 notes

- `Mode` object: name, attempts, seed, stats override, powers, objective, settle and rewards.
- Daily: seed from the local date and the game version. Claim once per date, stored in the save. Never
  call a score verified.
- Sandbox must not call `Progress.settle`. Test that the save is byte-identical afterwards.
- World events: decided from the save's own dice before the pitch, so a restart cannot reroll them.
- Ghosts: sample x, y and time about 8 times a second, delta-encode, keep one per mode. Budget 6 KB.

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
- [ ] Vibration on Android. iPhones have none in Safari
- [ ] Finding a build finishes within about ten seconds and the screen keeps moving
- [ ] Install to the home screen, then play in flight mode
- [ ] Close the app in mid-flight and mid-pack. Nothing is lost
- [ ] The notch and home bar cover nothing, and the page does not zoom or scroll
- [ ] Ten minutes of play without the phone getting hot, and note the battery used
- [ ] "Less motion" removes all flashes and shakes
