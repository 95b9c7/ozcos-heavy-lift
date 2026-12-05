/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public site origin, default https://www.orozcosinc.com (see src/lib/site.ts). */
  readonly VITE_SITE_URL?: string;
  /** GA4 measurement ID, e.g. G-XXXXXXXXXX (see src/lib/analytics.ts). */
  readonly VITE_GA_MEASUREMENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
