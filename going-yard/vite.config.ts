import { createHash } from "node:crypto";
import { type Plugin, defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** Fills the service worker's precache list with the hashed files of this build. */
const precache = (): Plugin => ({
  name: "going-yard-precache",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const files = [
      "./",
      ...Object.keys(bundle)
        .filter((f) => !f.endsWith(".woff") && !f.endsWith(".map"))
        .map((f) => "./" + f),
      "./manifest.webmanifest",
      "./icon.svg",
      "./icon-192.png",
      "./icon-512.png",
    ];
    // Hash contents too: index.html keeps its name between builds.
    const h = createHash("sha256");
    for (const f of Object.values(bundle)) h.update(f.type === "chunk" ? f.code : f.source);
    const source = `const VERSION = "${h.digest("hex").slice(0, 12)}";\nconst FILES = ${JSON.stringify(files)};\n${SW}`;
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
});
const SW = `const CACHE = "going-yard-" + VERSION;
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("going-yard-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Pages: newest first, cached copy when offline. Hashed files: cache first.
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("./", { ignoreVary: true })));
  else e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)));
});
`;
/** The single-file build has no manifest, icons or service worker beside it. */
const inlineOnly = (): Plugin => ({
  name: "going-yard-inline",
  transformIndexHtml: {
    order: "pre",
    handler: (html) => html.replace(/<!--pwa-->[\s\S]*<!--\/pwa-->/, ""),
  },
});

export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    publicDir: single ? false : "public",
    plugins: single ? [inlineOnly(), viteSingleFile()] : [precache()],
    build: {
      target: "es2022",
      outDir: single ? "dist-single" : "dist",
      assetsInlineLimit: single ? 1e8 : 0,
      chunkSizeWarningLimit: 900,
    },
    define: single ? { "import.meta.env.DEV": "false" } : {},
  };
});
