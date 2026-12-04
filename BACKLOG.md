# Backlog

Deferred items from the December 2026 site audit. Phases 1–2 are done.

## Waiting on client / owner

- **Custom domain:** buy or connect the domain, add it in Railway, set
  `VITE_SITE_URL` to it, and update the Google Business Profile website link.
- **Contact form:** removed until the client decides where leads go
  (email, SMS or both). Rebuild it as a TanStack server function with
  validation, spam protection and real success/error states.
- **Google Analytics:** create a GA4 property, set `VITE_GA_MEASUREMENT_ID`
  in Railway, and mark `phone_call_click` as a key event.

## Back burner

- **Error monitoring (Sentry):** free plan. Set it up together with the
  contact form, since a broken form means lost leads. Needs a Sentry
  account and DSN. Until then, rely on Railway logs and deploy-failure
  alerts.
- **Stricter CSP:** replace `'unsafe-inline'` in `script-src` with
  per-request nonces (see `src/lib/security-headers.ts`).
- **Unused images** in `src/assets` (`o_1`, `o_2`, `fleet-*.jpg`,
  `hero-rotator.jpg`): use them or delete them.

## Next phases (see the audit report)

- **Phase 3, SEO and performance:** done, except the service and city
  pages, which are deferred for now. The source images for the hero, logo
  and favicon (`orozcos_fleet.png`, `simple_logo.png`, `globe-logo.png`)
  stay in `src/assets` as masters for re-exporting. The fleet photos are
  only 308 px wide; replace them with higher-resolution originals when
  available.
- **Phase 4, UX and accessibility:** done. Still open:
  - **Trust signals** (needs client info): TDLR tow company license number,
    USDOT/MC numbers, insurance coverage, equipment capacities (for
    example "75-ton rotator"), certifications (WreckMaster/TRAA), year
    founded.
  - **Email address and social links** (Facebook, Google profile) for the
    footer and the schema `sameAs`.
  - **Fleet photo captions:** the "Flatbeds" card shows a boom truck and
    trailer, not a flatbed. Swap the photo or rename the card.
  - **Manual testing:** a screen-reader pass (VoiceOver/NVDA) and real
    iOS Safari / Android Chrome devices.
- **Phase 5, growth:** Spanish site, fleet/commercial accounts, live
  Google reviews, FAQ and project gallery. Service and city pages too, if
  wanted later.
