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
- **Phase 4, UX and accessibility:** contrast, carousel target size,
  skip link, focus rings, mobile call bar, directions link, trust signals.
- **Phase 5, growth:** Spanish site, fleet/commercial accounts, live
  Google reviews, FAQ and project gallery. Service and city pages too, if
  wanted later.
