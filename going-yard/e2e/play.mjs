/**
 * Plays the production build in a real browser, by touch, like a person would.
 * Usage: npm run build && npm run test:e2e [-- play|packs|offline|sizes]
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
  await tap(".sealed");
  await page.waitForSelector(".flipper.turned", { timeout: 8000 });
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
  check((await page.locator(".pocket:not(.unseen)").count()) > 0, "the binder shows found cards");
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

async function sizes() {
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [430, 932],
    [820, 1180],
  ]) {
    const { ctx, page } = await open(w, h);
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
  for (const [name, run] of Object.entries({ play, packs, offline, sizes })) {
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
