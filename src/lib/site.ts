/**
 * Public origin of the site, used for canonical URLs, Open Graph tags,
 * structured data, robots.txt and sitemap.xml.
 *
 * When the custom domain is live, set VITE_SITE_URL (e.g. in Railway's
 * service variables) to "https://www.example.com" and redeploy, or change
 * the fallback below.
 */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || "https://ozcos-heavy-lift-production.up.railway.app"
).replace(/\/+$/, "");

export const SITE_NAME = "Orozcos Inc";

export const OG_IMAGE = {
  url: `${SITE_URL}/og-image.jpg`,
  width: 1200,
  height: 630,
  alt: "Orozcos Inc heavy towing, recovery and crane services in Laredo, TX — (956) 724-3549",
};

export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Indexable pages, listed in sitemap.xml. */
export const SITEMAP_PATHS = ["/"];
