import "@fontsource/lilita-one/400.css";
import "@fontsource/barlow-semi-condensed/500.css";
import "@fontsource/barlow-semi-condensed/700.css";
import "./ui/styles.css";
import "./ui/loot.css";
import { Game } from "./game";
import { Engine } from "./render/engine";
import { Progress } from "./state/progress";
import { SaveManager } from "./state/save";

async function boot(): Promise<void> {
  const splash = document.getElementById("splash")!;
  try {
    // Jersey lettering is painted to a texture, so the font has to be ready first.
    await Promise.race([
      Promise.all([
        document.fonts.load('40px "Lilita One"'),
        document.fonts.load('700 16px "Barlow Semi Condensed"'),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    const progress = new Progress(SaveManager.browser());
    const engine = new Engine(document.getElementById("stage")!, progress.data.worldSeed);
    const game = new Game(engine, progress, document.getElementById("ui")!);
    splash.classList.add("gone");
    setTimeout(() => splash.remove(), 500);
    if (import.meta.env.DEV) {
      const { mountDebug } = await import("./debug/panel");
      mountDebug(game);
    }
  } catch (e) {
    console.error(e);
    splash.querySelector("p")!.textContent =
      "This device could not start 3D graphics. Try another browser, or turn on hardware acceleration.";
  }
  if (import.meta.env.PROD && import.meta.env.MODE !== "single" && "serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
}
void boot();
