import globeLogoImg from "@/assets/globe-logo.webp";
import { CONTENT, type Content } from "./content";
import { ALTERNATE_NAMES, OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from "./site";

export const MAP_URL = "https://www.google.com/maps?q=8370+Mines+Rd,+Laredo,+TX+78045";

/**
 * Route head for a language version of the home page. Defaults in
 * __root.tsx are English; Spanish overrides them here.
 */
export function homeHead(c: Content) {
  const url = absoluteUrl(c.path);
  return {
    meta: [
      { title: c.meta.title },
      { name: "description", content: c.meta.description },
      { property: "og:title", content: c.meta.title },
      { property: "og:description", content: c.meta.description },
      { property: "og:url", content: url },
      { property: "og:locale", content: c.meta.ogLocale },
      {
        property: "og:locale:alternate",
        content: c.lang === "en" ? CONTENT.es.meta.ogLocale : CONTENT.en.meta.ogLocale,
      },
      { property: "og:image:alt", content: c.meta.ogImageAlt },
      { name: "twitter:title", content: c.meta.title },
      { name: "twitter:description", content: c.meta.description },
      { name: "twitter:image:alt", content: c.meta.ogImageAlt },
    ],
    links: [
      { rel: "canonical", href: url },
      { rel: "alternate", hrefLang: "en", href: absoluteUrl(CONTENT.en.path) },
      { rel: "alternate", hrefLang: "es", href: absoluteUrl(CONTENT.es.path) },
      { rel: "alternate", hrefLang: "x-default", href: absoluteUrl(CONTENT.en.path) },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(structuredData(c)) }],
  };
}

function structuredData(c: Content) {
  const businessId = `${SITE_URL}/#business`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AutomotiveBusiness",
        "@id": businessId,
        name: SITE_NAME,
        alternateName: ALTERNATE_NAMES,
        description: c.meta.description,
        url: absoluteUrl(c.path),
        logo: absoluteUrl(globeLogoImg),
        image: OG_IMAGE.url,
        telephone: "+19567243549",
        knowsLanguage: ["en", "es"],
        address: {
          "@type": "PostalAddress",
          streetAddress: "8370 Mines Rd",
          addressLocality: "Laredo",
          addressRegion: "TX",
          postalCode: "78045",
          addressCountry: "US",
        },
        hasMap: MAP_URL,
        areaServed: ["Laredo", "Cotulla", "Carrizo Springs"].map((city) => ({
          "@type": "City",
          name: city,
          containedInPlace: { "@type": "State", name: "Texas" },
        })),
        openingHoursSpecification: {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          opens: "00:00",
          closes: "23:59",
        },
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: c.services.catalogName,
          itemListElement: c.services.items.map((service) => ({
            "@type": "Offer",
            itemOffered: { "@type": "Service", name: service.title, description: service.desc },
          })),
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: absoluteUrl("/"),
        name: SITE_NAME,
        inLanguage: ["en", "es"],
        publisher: { "@id": businessId },
      },
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(c.path)}#webpage`,
        url: absoluteUrl(c.path),
        name: c.meta.title,
        inLanguage: c.locale,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": businessId },
      },
    ],
  };
}
