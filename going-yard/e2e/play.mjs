/**
 * Plays the production build in a real browser, by touch, like a person would.
 * Usage: npm run build && npm run test:e2e [-- play|packs|builds|modes|events|career|worlds|offline|sizes]
 * Needs Playwright available globally or in the project.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const only = process.argv[2];
const port = 4300 + (process.pid % 500);
const url = `http://127.0.0.1:${port}/`;
const server = spawn(
  "npx",
  [
    "vite",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
    "--bypass-lock",
  ],
  { stdio: ["ignore", "ignore", "inherit"], detached: true },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => {
  if (!ok) throw new Error("FAILED: " + what);
  console.log("  ok  " + what);
};
mkdirSync("shots", { recursive: true });

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const open = async (w = 390, h = 844) => {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector(".play", { timeout: 25_000 });
  return { ctx, page, errors };
};
/** Tap when the ring says so. Re-tries after a strike, as a player would. */
const swing = (page) =>
  page.evaluate(async () => {
    const ring = document.querySelector(".ring");
    const hud = document.querySelector(".hud");
    const stage = document.querySelector("#stage canvas");
    const end = performance.now() + 40_000;
    while (hud.hidden && performance.now() < end) {
      if (!ring.hidden && ring.classList.contains("now"))
        stage.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
      await new Promise(requestAnimationFrame);
    }
    return !hud.hidden;
  });
const coins = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")).coins);

async function play() {
  const { page, errors } = await open();
  check(
    await page.evaluate(() => !window.game && !document.querySelector(".debug")),
    "debug tools are absent from production",
  );
  await page.tap(".play");
  check(await swing(page), "a timed tap hits the ball");
  await page.waitForSelector(".sheet:not([hidden])", { timeout: 60_000 });
  await sleep(1500);
  const ft = await page.textContent("[data-c=ft]");
  check(Number(ft.replace(/\D/g, "")) > 20, `results show a distance (${ft} ft)`);
  const before = await coins(page);
  check(before > 0, `coins are banked (${before})`);
  await page.tap(".sheet [data-v=upgrades]");
  await page.tap("[data-a=upgrade][data-v=strength]");
  check((await coins(page)) < before, "an upgrade can be bought");
  check((await page.textContent(".up:first-child .up-text")).includes("Lv 1"), "the level goes up");
  await page.reload();
  await page.waitForSelector(".play");
  const lv = await page.evaluate(
    () => JSON.parse(localStorage.getItem("going-yard/save")).upgrades.strength,
  );
  check(lv === 1, "progress survives a refresh");
  await page.tap("[data-v=gear]");
  await sleep(1200);
  const painted = await page.evaluate(() => {
    const c = document.querySelector(".item .thumb canvas");
    return c
      .getContext("2d")
      .getImageData(0, 0, c.width, c.height)
      .data.some((v) => v > 0);
  });
  check(painted, "gear thumbnails render");
  await page.tap("[data-a=close]");
  await page.tap("[data-v=settings]");
  await page.uncheck("[name=musicOn]");
  await page.uncheck("[name=adaptiveMusic]");
  await page.tap("[data-a=close]");
  await page.reload();
  await page.waitForSelector(".play");
  await page.tap("[data-v=settings]");
  check(
    !(await page.isChecked("[name=musicOn]")) &&
      !(await page.isChecked("[name=adaptiveMusic]")) &&
      (await page.isChecked("[name=sfxOn]")),
    "music switches are remembered",
  );
  await page.tap("[data-v=reset]");
  check((await page.textContent(".panel")).includes("can't be undone"), "reset asks first");
  check(errors.length === 0, "no errors" + (errors[0] ? ": " + errors[0] : ""));
}

/** Buys a pack, opens it, and reloads halfway through: the cards must be exactly the same. */
async function packs() {
  const { ctx, page, errors } = await open(393, 760);
  const saved = () =>
    page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("going-yard/save")).loot));
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  await tap(".play");
  await swing(page);
  await page.waitForSelector(".sheet:not([hidden]) [data-a=home]", { timeout: 60_000 });
  await tap(".sheet [data-a=home]");
  await tap(".packs-go");
  check((await page.locator(".pack").count()) === 6, "six packs on the shelf");
  await tap("[data-a=odds][data-v=rookie]");
  check((await page.locator(".odds tbody tr").count()) === 3, "odds are listed before opening");
  await tap("[data-a=pack-open]");
  await page.waitForSelector(".sealed");
  const before = await saved();
  check(before.includes('"reveal":{'), "cards are saved before the reveal");
  await page.reload();
  await page.waitForSelector(".sealed");
  check((await saved()) === before, "a reload mid-reveal changes nothing");
  // Watch every frame: nothing may give a card away before it is edge-on.
  await page.evaluate(() => {
    const seen = (window.leaks = { frames: 0, bad: [] });
    const look = () => {
      const f = document.querySelector(".flipper");
      if (f) {
        const face = getComputedStyle(f.querySelector(".face")).visibility === "visible";
        const back = getComputedStyle(f.querySelector(".back")).visibility === "visible";
        if (back) {
          seen.frames++;
          if (face) seen.bad.push("face");
          if (document.querySelector(".verdict")) seen.bad.push("stats");
          if (document.querySelector(".opening").dataset.rank) seen.bad.push("color");
          if (/r-(common|rare|epic|legendary|mythic)/.test(f.className)) seen.bad.push("class");
        }
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await tap(".sealed");
  await page.waitForSelector(".flipper.turned", { timeout: 8000 });
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector(".turned .face")).visibility === "visible",
  );
  const leaks = await page.evaluate(() => window.leaks);
  check(
    leaks.frames > 0 && !leaks.bad.length,
    `a card stays secret until it turns (${leaks.frames} frames) ${[...new Set(leaks.bad)].join()}`,
  );
  await tap("[data-a=reveal-all]");
  await page.waitForSelector(".haul-all");
  await page.screenshot({ path: "shots/packs.png" });
  await tap("[data-a=reveal-done]");
  check((await saved()).includes('"reveal":null'), "the pack is finished");
  await page.waitForSelector(".packs-go");
  await tap("[data-v=gear]");
  check((await page.locator(".mini[data-a=inspect]").count()) > 0, "the cards are in the locker");
  await tap(".mini[data-a=inspect]");
  await tap("[data-a=wear]");
  await page.waitForSelector("[data-a=take-off]");
  check(true, "a card can be equipped");
  await tap("[data-a=sheet-close]");
  await tap("[data-a=view][data-v=book]");
  // Which page they are on is luck, so look through all seven.
  let found = 0;
  for (let i = 0; i < 7; i++) {
    await tap(`[data-a=page][data-v="${i}"]`);
    found += await page.locator(".pocket:not(.unseen)").count();
  }
  const seen = Object.keys(JSON.parse(await saved()).seen).length;
  check(found === seen && seen > 0, `the binder shows the ${seen} cards found`);
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

async function builds() {
  const { ctx, page, errors } = await open(393, 760);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  // An older save, from before builds: it must open with everything still there.
  // Written from a page without the game on it, so the game cannot save over it on the way out.
  await page.goto(url + "manifest.webmanifest");
  await page.evaluate(() =>
    localStorage.setItem(
      "going-yard/save",
      JSON.stringify({
        version: 1,
        coins: 9000,
        bestFt: 6000,
        allTimeFt: 6000,
        upgrades: { strength: 12, batSpeed: 9, bounce: 6 },
        owned: ["bat-alu", "bat-ti", "ball-aero"],
      }),
    ),
  );
  await page.goto(url);
  await page.waitForSelector(".play");
  await tap("[data-a=open][data-v=upgrades]");
  check(
    (await page.textContent(".up:first-child .up-text")).includes("Lv 12"),
    "a version 1 save opens with its upgrades",
  );
  await tap("[data-a=spend]");
  check((await saved()).upgrades.strength >= 12, "coins can be spread over the upgrades");
  check((await saved()).version === 5, "and is stored in the new format");
  await tap("[data-a=close]");
  await tap("[data-a=open][data-v=gear]");
  await tap("[data-a=view][data-v=builds]");
  check((await page.locator(".build").count()) === 5, "five builds are listed");
  await tap("[data-a=build][data-v=distance]");
  await tap("[data-a=build-find][data-v=distance]");
  await page.waitForSelector("[data-job]", { state: "attached" });
  await page.waitForSelector("[data-a=build-take]", { timeout: 60_000 });
  check((await page.locator(".build-body .diff li").count()) > 2, "the best build shows its stats");
  await page.screenshot({ path: "shots/builds.png" });
  await tap("[data-a=build-take]");
  await page.waitForSelector(".build.on");
  const s = await saved();
  check(s.builds[0].gear.bat === s.equipped.bat, "it is saved and worn");
  await tap("[data-a=build-name]");
  await page.fill("[name=build-name]", "Moon shot");
  await page.locator("[name=build-name]").blur();
  await page.waitForFunction(() =>
    document.querySelector(".build-open b").textContent.includes("Moon shot"),
  );
  check(true, "a build can be renamed");
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

/** Evolves a card, wears an earlier form, and finds both again after a reload. */
async function evolve() {
  const { ctx, page, errors } = await open(320, 568);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  const mods = ["power", "aero", "crit", "bounce"].map((k) => [k, 0.7]);
  await load(page, {
    ...veteran,
    version: 5,
    xp: 9000,
    rankSeen: 9,
    tutorial: 9,
    equipped: { bat: "g1" },
    loot: {
      tokens: 5000,
      items: [
        { id: "g1", card: "p-thunder", mods, level: 5, at: 1, feat: 14 },
        { id: "g2", card: "p-thunder", mods, level: 0, at: 2 },
      ],
    },
  });
  await tap("[data-a=open][data-v=gear]");
  await tap("[data-a=view][data-v=locker]");
  await tap("[data-a=inspect][data-v=g1]");
  check(await page.locator("[data-a=evolve]").isDisabled(), "a card can't evolve early");
  await load(page, {
    ...(await saved()),
    loot: {
      ...(await saved()).loot,
      items: (await saved()).loot.items.map((i) => (i.id === "g1" ? { ...i, feat: 15 } : i)),
    },
  });
  await tap("[data-a=open][data-v=gear]");
  await tap("[data-a=view][data-v=locker]");
  await tap("[data-a=inspect][data-v=g1]");
  await tap("[data-a=evolve]");
  await page.waitForSelector(".card.form1");
  const copy = (await saved()).loot.items.find((i) => i.id === "g1");
  check(copy.stage === 1 && copy.mods.length === 5 && copy.level === 5, "a ready card evolves");
  check(
    (await saved()).loot.items.every((i) => i.id !== "g2"),
    "and uses up its spare copy",
  );
  await page.locator(".evolve").scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "shots/evolve.png" });
  const wide = await page.evaluate(() =>
    [...document.querySelectorAll(".evolve *")].some((e) => e.scrollWidth > e.clientWidth + 1),
  );
  check(!wide, "nothing is cut off on a small phone");
  await tap("[data-a=form][data-v='0']");
  await page.reload();
  await page.waitForSelector(".play");
  const back = (await saved()).loot.items.find((i) => i.id === "g1");
  check(back.stage === 1 && back.form === 0, "an earlier form can be worn, and is remembered");
  await tap("[data-a=play]");
  await page.waitForTimeout(1500);
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

async function offline() {
  const { ctx, page } = await open();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15_000 });
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector(".play", { timeout: 25_000 });
  check(true, "starts with no network after the first visit");
  check(
    await page.evaluate(() => document.fonts.check('20px "Lilita One"')),
    "fonts are available offline",
  );
}

/** Loads a save. Written from a page without the game on it, so the game cannot save over it. */
async function load(page, save) {
  await page.goto(url + "manifest.webmanifest");
  await page.evaluate((s) => localStorage.setItem("going-yard/save", JSON.stringify(s)), save);
  await page.goto(url);
  await page.waitForSelector(".play");
}
const veteran = {
  version: 3,
  coins: 9000,
  bestFt: 6000,
  allTimeFt: 6000,
  upgrades: { strength: 12, batSpeed: 9, bounce: 6 },
  settings: { quality: "low" },
};

/** A Golden Hour, and a second hit flown against the first. */
async function events() {
  const { ctx, page, errors } = await open(320, 568);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  // With this seed the fourteenth hit has an event.
  await load(page, {
    version: 4,
    worldSeed: 7,
    upgrades: { strength: 2 },
    bestFt: 90,
    allTimeFt: 900,
    tutorial: 9,
    stats: { attempts: 13 },
    settings: { quality: "low" },
  });
  check((await page.textContent(".forecast")).includes("Golden Hour"), "home says what is coming");
  const spill = await page.evaluate(() =>
    [...document.querySelectorAll(".home button, .logo, .record, .forecast")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
      })
      .map((e) => e.className),
  );
  await page.screenshot({ path: "shots/event-home.png" });
  check(spill.length === 0, `the banner fits the smallest phone ${spill.join()}`);
  await page.reload();
  await page.waitForSelector(".forecast");
  check(true, "a reload doesn't change it");
  await tap(".play");
  await page.waitForSelector(".place.event.on");
  check(await swing(page), "the event is announced and played");
  check(await page.isVisible(".weather"), "and named during the flight");
  await sleep(500);
  check(!(await page.isVisible(".gap")), "with no ghost yet");
  await page.waitForSelector(".sheet:not([hidden]) svg.path", { timeout: 60_000 });
  const s = await saved();
  check(s.events.golden === 1 && s.ghost.event === "golden", "the hit becomes the ghost");
  check((await page.locator(".sheet .forecast").count()) === 0, "the next hit is an ordinary one");
  await tap(".sheet [data-a=play]");
  check(await swing(page), "a second hit");
  await page.waitForSelector(".gap:not([hidden])", { timeout: 15_000 });
  check(/^Ghost [+−]/.test(await page.textContent(".gap")), "flies against the ghost");
  await page.waitForSelector(".sheet:not([hidden]) .versus", { timeout: 60_000 });
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

/** A save from before ranks: promoted once on opening, with everything it had still there. */
async function career() {
  const { ctx, page, errors } = await open(320, 568);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  await load(page, {
    version: 4,
    coins: 4321,
    bestFt: 60_000,
    allTimeFt: 60_000,
    upgrades: { strength: 9 },
    achievements: ["perfect", "homer", "ft1000", "mile"],
    stats: { attempts: 41, perfects: 12, powerBounces: 60 },
    settings: { quality: "low" },
  });
  await page.waitForSelector(".promo:not([hidden])");
  check((await page.textContent(".promo h2")) === "College Prospect", "an old save gets its rank");
  await sleep(700);
  await tap("[data-a=promoted]");
  await page.waitForSelector(".promo", { state: "hidden" });
  const s = await saved();
  check(
    s.coins === 4321 && s.upgrades.strength === 9 && s.bestFt === 60_000,
    "and keeps its progress",
  );
  check(s.owned.includes("uni-varsity"), "with the gear that rank brings");
  await page.reload();
  await page.waitForSelector(".play");
  await sleep(300);
  check(!(await page.isVisible(".promo")), "the promotion shows once");
  await tap(".rank-go");
  for (const v of ["rank", "awards", "stats"]) {
    await tap(`[data-a=career][data-v=${v}]`);
    const wide = await page.evaluate(() => {
      const p = document.querySelector(".panel .scroll");
      return p.scrollWidth > p.clientWidth + 1;
    });
    check(!wide, `the ${v} tab fits the smallest phone`);
  }
  await tap(".panel [data-a=close]");
  await tap("[data-a=open][data-v=powers]");
  await tap("[data-a=powers][data-v=skills]");
  await tap("[data-a=skill][data-v=heavyImpact]");
  await tap("[data-a=learn]");
  await tap("[data-a=skill][data-v=shockwave]");
  check(await page.isVisible("[data-a=learn]:not([disabled])"), "one skill opens the next");
  check((await saved()).skills.join() === "heavyImpact", "and is saved");
  await page.screenshot({ path: "shots/skills.png" });
  await tap(".panel [data-a=close]");
  await tap("[data-a=open][data-v=modes]");
  await tap("[data-a=where][data-v=places]");
  check((await page.locator(".park").count()) === 9, "nine ballparks are listed");
  check((await page.locator("[data-a=park][data-v=cosmic]").count()) === 0, "far ones are locked");
  await tap("[data-a=park][data-v=highschool]");
  check((await saved()).park === "highschool", "and an open one can be home");
  await page.screenshot({ path: "shots/parks.png" });
  await tap(".panel [data-a=close]");
  await tap(".home [data-a=play]");
  check(await swing(page), "a hit");
  await page.waitForSelector(".sheet:not([hidden]) .xp", { timeout: 90_000 });
  check((await saved()).xp > s.xp, "earns Career XP");
  const room = await page.evaluate(
    () => document.querySelector(".sheet:not([hidden]) .scroll").clientHeight,
  );
  await page.screenshot({ path: "shots/career-results.png" });
  check(room > 70, `and the details can be read on the smallest phone (${room}px)`);
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

async function worlds() {
  const { ctx, page, errors } = await open(320, 568);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  await load(page, {
    version: 5,
    xp: 2000,
    rankSeen: 5,
    coins: 50,
    bestFt: 90_000,
    allTimeFt: 9_000_000,
    inductions: 5,
    rings: 40,
    upgrades: { strength: 30, batSpeed: 25 },
    stats: { attempts: 60 },
    settings: { quality: "low", impactFrames: false },
  });
  await tap("[data-a=open][data-v=modes]");
  await tap("[data-a=where][data-v=places]");
  check((await page.locator("[data-a=world]").count()) === 3, "five inductions open two worlds");
  await tap("[data-a=world][data-v=multiverse]");
  check((await saved()).world === "multiverse", "and one can be chosen");
  const wide = () =>
    page.evaluate(() => {
      const p = document.querySelector(".panel .scroll");
      return p.scrollWidth > p.clientWidth + 1;
    });
  check(!(await wide()), "the list fits the smallest phone");
  await page.screenshot({ path: "shots/worlds.png" });
  await tap(".panel [data-a=close]");
  await tap("[data-a=open][data-v=hall]");
  await tap("[data-a=finish][data-v=prism]");
  await tap("[data-a=emblem][data-v=star]");
  const s = await saved();
  check(s.plaque.finish === "prism" && s.plaque.emblem === "star", "the plaque can be changed");
  check(!(await wide()), "and fits too");
  await tap(".panel [data-a=close]");
  await page.reload();
  await page.waitForSelector(".play");
  await tap(".home [data-a=play]");
  check(await swing(page), "a hit in the Multiverse");
  await page.waitForSelector(".sheet:not([hidden])", { timeout: 100_000 });
  check((await saved()).visited.includes("neonhood"), "records the places it saw");
  check(errors.length === 0, `no errors ${errors.join()}`);
  await ctx.close();
}

async function modes() {
  const { ctx, page, errors } = await open(393, 760);
  const tap = (sel) => page.locator(sel).first().dispatchEvent("click");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("going-yard/save")));
  check((await page.locator(".modes-go").count()) === 0, "a new player isn't shown modes yet");
  await load(page, veteran);
  await tap(".modes-go");
  check((await page.locator(".daily [data-a=daily]").count()) === 1, "today's challenge is listed");
  check((await page.locator(".mode").count()) === 4, "four modes can be played any time");

  // The sandbox changes nothing.
  const before = await saved();
  await tap("[data-a=box-power][data-v='5']");
  await tap("[data-a=sandbox]");
  check(await swing(page), "the sandbox plays");
  await tap("[data-a=pause]");
  await tap("[data-a=leave-run]");
  const after = await saved();
  // Showing the home screen may save, which only moves the clock.
  before.savedAt = after.savedAt = 0;
  check(
    after.coins === before.coins && after.bestFt === 6000 && !after.stats?.attempts,
    "and changes nothing in the save",
  );

  await tap("[data-a=run][data-v=target]");
  await page.waitForSelector(".runbar:not([hidden])");
  // Swing with the ring, then drop the ball a moment later, until the run is over.
  await page.evaluate(async () => {
    const ring = document.querySelector(".ring");
    const hud = document.querySelector(".hud");
    const results = document.querySelector("[data-e=results]");
    const tap = () =>
      document
        .querySelector("#stage canvas")
        .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    const end = performance.now() + 85_000;
    let up = 0;
    while (results.hidden && performance.now() < end) {
      if (!ring.hidden && ring.classList.contains("now")) tap();
      up = hud.hidden ? 0 : up + 1;
      if (up === 12) tap();
      await new Promise(requestAnimationFrame);
    }
  });
  check((await page.locator(".log tr").count()) === 8, "Target Practice runs for eight swings");
  await page.screenshot({ path: "shots/target.png" });
  const s = await saved();
  check(s.modes.runs.target === 1, "the run is recorded");
  check(s.bestFt === 6000 && s.stats.attempts === 0, "and the Classic record is untouched");

  await tap("[data-a=open][data-v=modes]");
  await tap("[data-a=daily]");
  await page.waitForSelector(".runbar:not([hidden])");
  await tap("[data-a=pause]");
  await tap("[data-a=leave-run]");
  check(
    Object.keys((await saved()).modes.daily).length === 0,
    "leaving a daily early doesn't use it up",
  );
  check(errors.length === 0, "no errors " + errors.join(" | "));
  await ctx.close();
}

async function sizes() {
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [430, 932],
    [820, 1180],
  ]) {
    const { ctx, page } = await open(w, h);
    await load(page, veteran);
    await sleep(700);
    const bad = await page.evaluate(() => {
      const out = [];
      for (const e of document.querySelectorAll(".home button, .logo, .record")) {
        const r = e.getBoundingClientRect();
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
          out.push(e.className);
        if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44))
          out.push("small " + e.className);
      }
      return out;
    });
    await page.screenshot({ path: `shots/${w}x${h}.png` });
    check(bad.length === 0, `${w}x${h} fits, with 44px targets ${bad.join()}`);
    await ctx.close();
  }
}

let code = 0;
try {
  for (let i = 0; i < 40 && !(await fetch(url).catch(() => null)); i++) await sleep(250);
  for (const [name, run] of Object.entries({
    play,
    packs,
    builds,
    modes,
    events,
    career,
    worlds,
    evolve,
    offline,
    sizes,
  })) {
    if (only && only !== name) continue;
    console.log(name);
    await run();
  }
} catch (e) {
  console.error(e.message);
  code = 1;
}
await browser.close();
if (server.exitCode === null) process.kill(-server.pid);
process.exit(code);
