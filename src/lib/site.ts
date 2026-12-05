/**
 * Public origin of the site, used for canonical URLs, Open Graph tags,
 * structured data, robots.txt and sitemap.xml.
 *
 * When the custom domain is live, set VITE_SITE_URL (e.g. in Railway's
 * service variables) to "https://www.example.com" and redeploy, or change
 * the fallback below.
 */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://www.orozcosinc.com").replace(
  /\/+$/,
  "",
);

/**
 * Old addresses of the live site. Page requests to them get a permanent
 * redirect to SITE_URL (src/server.ts), so search engines see one site.
 * The bare orozcosinc.com is forwarded to www by GoDaddy.
 */
export const LEGACY_HOSTS = ["ozcos-heavy-lift-production.up.railway.app"];

/** Public business name; must match the Google Business Profile exactly. */
export const SITE_NAME = "Orozco's Crane Towing & Recovery";
/** Short form for running text. */
export const SHORT_NAME = "Orozco's";
/** Other names the business is known by (logo, legacy site copy). */
export const ALTERNATE_NAMES = ["Orozcos Inc", "Laredo Orozco's Crane & Towing"];

export const DEFAULT_TITLE = `${SITE_NAME} | 24/7 Towing in Laredo, TX`;
export const DEFAULT_DESCRIPTION =
  "24/7 heavy & light duty towing, recovery, crane and rigging in Laredo, Cotulla & Carrizo Springs, TX. 35+ years serving South Texas. Call (956) 724-3549.";

export const OG_IMAGE = {
  url: `${SITE_URL}/og-image.jpg`,
  width: 1200,
  height: 630,
  alt: `${SITE_NAME}: heavy towing, recovery and crane services in Laredo, TX. (956) 724-3549`,
};

export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Indexable pages, listed in sitemap.xml. */
export const SITEMAP_PATHS = ["/", "/es"];
