/**
 * Google Analytics 4. Disabled unless VITE_GA_MEASUREMENT_ID is set at
 * build time (e.g. "G-XXXXXXXXXX" in Railway's service variables).
 *
 * Events sent:
 * - page_view (automatic)
 * - phone_call_click: any tap/click on a tel: link, with `link_location`
 *   (the page section it was in). Mark it as a key event in GA4 to
 *   count website calls.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const rawId = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;

// Strict format check: the ID is interpolated into an inline script.
export const GA_MEASUREMENT_ID = rawId && /^G-[A-Z0-9]{4,20}$/.test(rawId) ? rawId : undefined;

/** <head> scripts for TanStack's head(); empty when analytics is off. */
export function analyticsHeadScripts() {
  if (!GA_MEASUREMENT_ID) return [];
  return [
    {
      src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
      async: true,
    },
    {
      children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');`,
    },
  ];
}

export function trackEvent(name: string, params: Record<string, string> = {}) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

/** Section a clicked element sits in: nearest element with an id, or header/footer. */
function locationOf(el: Element): string {
  const region = el.closest("[id], header, footer, nav");
  if (!region) return "page";
  return region.id || region.tagName.toLowerCase();
}

/** Delegated listener for tel: links. Returns a cleanup function. */
export function installCallTracking(): () => void {
  if (!GA_MEASUREMENT_ID) return () => {};
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>('a[href^="tel:"]');
    if (!link) return;
    trackEvent("phone_call_click", {
      link_location: locationOf(link),
      link_text: (link.textContent ?? "").trim().slice(0, 100),
    });
  };
  document.addEventListener("click", onClick, { capture: true });
  return () => document.removeEventListener("click", onClick, { capture: true });
}
