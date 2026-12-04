/**
 * HTTP security headers added to every SSR/HTML response in production
 * (see src/server.ts). Static assets are served by Nitro directly and
 * don't pass through here.
 *
 * When adding a third-party script, font, image host, iframe or API,
 * add its origin to the matching directive below.
 */

// Lovable's editor shows the site inside an iframe, so allow it (and only
// it) to frame the site; everything else is blocked (clickjacking).
const FRAME_ANCESTORS = [
  "'self'",
  "https://lovable.dev",
  "https://*.lovable.dev",
  "https://*.lovable.app",
  "https://*.lovableproject.com",
];

// Google Analytics 4 (src/lib/analytics.ts).
const GA_SCRIPT = ["https://www.googletagmanager.com"];
const GA_CONNECT = [
  "https://www.googletagmanager.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
];
const GA_IMG = ["https://www.googletagmanager.com", "https://*.google-analytics.com"];

const CSP_DIRECTIVES: Record<string, string[]> = {
  "default-src": ["'self'"],
  // 'unsafe-inline' is required by TanStack Start's inline hydration
  // scripts, the JSON-LD block and the GA4 bootstrap snippet.
  "script-src": ["'self'", "'unsafe-inline'", ...GA_SCRIPT],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "font-src": ["'self'", "https://fonts.gstatic.com"],
  "img-src": ["'self'", "data:", "blob:", ...GA_IMG],
  "connect-src": ["'self'", ...GA_CONNECT],
  // Google Maps embed in the Service Area section.
  "frame-src": ["https://www.google.com", "https://maps.google.com"],
  "frame-ancestors": FRAME_ANCESTORS,
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "upgrade-insecure-requests": [],
};

export const CONTENT_SECURITY_POLICY = Object.entries(CSP_DIRECTIVES)
  .map(([directive, sources]) => [directive, ...sources].join(" "))
  .join("; ");

export const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

/** Returns a copy of the response with security headers set (existing ones win). */
export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
