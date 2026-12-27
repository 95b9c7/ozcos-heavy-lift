# Deployment

## Web and PWA

`npm run build` writes a static site to `dist/`. Any static host works, at a domain root or in a
subfolder, because paths are relative. There is no server code and no configuration.

- Serve over **HTTPS**. Service workers and installation require it.
- Serve `sw.js` and `index.html` with `Cache-Control: no-cache`. Files in `assets/` have hashed
  names and can be cached for a year.
- Serve `manifest.webmanifest` as `application/manifest+json`.
- The game does not use cross-origin requests, so a strict content security policy is possible.

After the first visit the game starts with no network. A new release downloads on the next online
visit; its hashed cache replaces the old one. Saves are stored separately and are not touched.

Install: Android Chrome offers "Install app". On iPhone, use Share, then "Add to Home Screen".

## Check on real phones before launch

The automated checks run in desktop Chromium with software graphics, so these need hands:

1. Frame rate on a mid-range Android and an older iPhone, over several minutes, including heat.
2. Whether a tap feels in time with the swing. If not, adjust `TIMING` in `src/config/balance.ts`.
3. Sound after the first tap, with the iPhone mute switch on and off, and after a phone call.
4. Notch and home-bar spacing in the installed app.
5. Locking the phone mid-flight, then returning.
6. Installing, then playing in airplane mode.

## Native apps

**Assessment: suitable for [Capacitor](https://capacitorjs.com), with no engine rewrite.** It wraps
`dist/` in a system web view, and the rules, rendering and UI carry over unchanged. This has been
assessed from the code; no native build has been made.

| Area     | Web today                  | Change for native                                                |
| -------- | -------------------------- | ---------------------------------------------------------------- |
| Saves    | `localStorage`             | Use Capacitor Preferences. iOS may clear web view storage.       |
| Haptics  | `navigator.vibrate`        | Use Capacitor Haptics. iPhone browsers do not support vibration. |
| Offline  | Service worker             | Skip registering it; files ship inside the app.                  |
| Back key | Browser                    | Close the open menu on Android.                                  |
| Export   | Text the player copies     | Optionally add the share sheet.                                  |
| Rotation | Manifest asks for portrait | Lock portrait in both native projects.                           |

Preferences is asynchronous, while the save code reads synchronously. Load the save once before
creating `Progress`, then write through. Storage and haptics are each used in one place
(`src/state/save.ts` and `src/game.ts`).

```sh
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "Going Yard" <your.app.id> --web-dir dist
npx cap add ios && npx cap add android
npm run build && npx cap sync
```

iOS builds need a Mac with Xcode; Android builds need Android Studio. Both stores need developer
accounts, screenshots and a privacy form. The game collects no data and makes no network requests
beyond loading its own files.
