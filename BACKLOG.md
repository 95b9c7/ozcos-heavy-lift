# Backlog

Deferred items from the December 2026 site audit. Phases 1–4 are done;
Phase 5 added the Spanish version; live Google reviews are built but
wait on the client.

## Ask the client

One message or a short call covers all of these.

- **Live Google reviews (built, switched off):** the code is in place and
  the site shows the saved reviews until it's turned on. Ask the client:
  OK to put a credit card on a Google Cloud account (expected cost $0)?
  OK that Google, not us, picks which reviews show (a bad one could
  appear), or show only 4★ and up? To turn it on: enable "Places API
  (New)", create an API key restricted to it, find the Place ID (Google's
  "Place ID Finder"), and set `GOOGLE_PLACES_API_KEY` and
  `GOOGLE_PLACE_ID` in Railway on the main service only. Also set a daily
  quota (~30/day) and a $1 budget alert in Google Cloud so it can never
  cost anything. Details in `src/lib/google-reviews.ts`.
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
- **Email SPF record:** the domain's SPF TXT record only allows GoDaddy
  (`include:secureserver.net`) but email runs on Microsoft 365, so sent
  mail may land in spam. Whoever manages their email should confirm and
  add `include:spf.protection.outlook.com`.
- **Old Website Builder site:** once www.orozcosinc.com is confirmed on
  the new site, the client can decide whether to cancel the GoDaddy
  Website Builder plan.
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
- **Chat assistant** (English/Spanish) that answers common questions and
  sends anyone with an emergency straight to the phone. Needs from the
  client: answers to the FAQ questions (pricing policy, payment methods,
  motor clubs/insurance, service radius, vehicle sizes, impound/storage
  release), where chat leads should go, and an AI provider account with a
  monthly spending limit. Build the FAQ section first; the bot uses the
  same answers.

## Owner tasks

- **Domain follow-up:** the site lives at https://www.orozcosinc.com
  (GoDaddy forwards orozcosinc.com to it; the old Railway address
  redirects). Update the Google Business Profile website link, then add
  the domain in Google Search Console and submit
  `https://www.orozcosinc.com/sitemap.xml`.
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
