# Backlog

Deferred items from the December 2026 site audit. Phases 1–4 are done;
Phase 5 covers the Spanish version and live Google reviews.

## Ask the client

One message or a short call covers all of these.

- **Fleet & commercial accounts section:** do they offer business
  accounts (priority dispatch, monthly invoicing, volume pricing)? Main
  repeat customer types (trucking, oilfield, construction, insurance,
  dealerships, city/county)? Share of commercial work? A dedicated contact
  for businesses?
- **Trust signals:** TDLR tow company license number, USDOT/MC numbers,
  insurance coverage, equipment capacities (for example "75-ton rotator",
  crane capacity), certifications (WreckMaster/TRAA), year founded.
- **Email address and social links** (Facebook, other profiles) for the
  footer and the schema `sameAs`.
- **Custom domain:** do they own one? Then add it in Railway, set
  `VITE_SITE_URL` to it, and update the Google Business Profile website link.
- **Contact form:** where should requests go (email, SMS or both) and to
  whom? Rebuild it as a TanStack server function with validation, spam
  protection and real success/error states.
- **Photos:** higher-resolution fleet and job photos (the current ones are
  308 px wide). The "Flatbeds" card shows a boom truck and trailer, not a
  flatbed: swap the photo or rename the card.
- **Copyright line:** keep "Orozco's Crane Towing & Recovery" or use the
  legal name (for example "Orozcos Inc")?

## Later ideas

- **FAQ section** ("What to do after a breakdown", pricing questions,
  coverage area). Also helps search and AI answer engines.
- **Project gallery / case studies** of real recoveries.
- **Service and city pages** (one page per service and per city).

## Owner tasks

- **Live Google reviews:** in Google Cloud, enable "Places API (New)",
  create an API key restricted to that API, and find the business's Place
  ID (Google's "Place ID Finder"). Set `GOOGLE_PLACES_API_KEY` and
  `GOOGLE_PLACE_ID` as Railway service variables (server-only; no rebuild
  needed, just a redeploy). Until then the site shows the saved reviews.
  Set a billing budget alert; normal use stays in the free monthly
  allowance (see `src/lib/google-reviews.ts`).
- **Spanish copy review:** have a native speaker (ideally the client)
  read `/es`. All text is in `src/lib/content.ts`.

- **Google Analytics:** create a GA4 property, set `VITE_GA_MEASUREMENT_ID`
  in Railway, and mark `phone_call_click` as a key event.
- **Manual testing:** a screen-reader pass (VoiceOver/NVDA) and real
  iOS Safari / Android Chrome devices.

## Back burner (technical)

- **Error monitoring (Sentry):** free plan. Set it up together with the
  contact form, since a broken form means lost leads. Needs a Sentry
  account and DSN. Until then, rely on Railway logs and deploy-failure
  alerts.
- **Stricter CSP:** replace `'unsafe-inline'` in `script-src` with
  per-request nonces (see `src/lib/security-headers.ts`).
- **Unused images** in `src/assets` (`o_1`, `o_2`, `fleet-*.jpg`,
  `hero-rotator.jpg`): use them or delete them. The source images
  `orozcos_fleet.png`, `simple_logo.png` and `globe-logo.png` stay as
  masters for re-exporting the optimized versions.
