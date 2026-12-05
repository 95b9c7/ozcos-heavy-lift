import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withSecurityHeaders } from "./lib/security-headers";
import { LEGACY_HOSTS, SITE_URL } from "./lib/site";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/**
 * Gzip HTML/XML/text responses when the client accepts it. Railway's edge
 * doesn't compress SSR responses; hashed static assets are already
 * compressed by Nitro.
 */
function compress(request: Request, response: Response): Response {
  const type = response.headers.get("content-type") ?? "";
  if (
    !response.body ||
    response.headers.has("content-encoding") ||
    !/^(text\/|application\/(xml|json))/.test(type) ||
    !/\bgzip\b/.test(request.headers.get("accept-encoding") ?? "")
  ) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("content-encoding", "gzip");
  headers.append("vary", "Accept-Encoding");
  headers.delete("content-length");
  return new Response(response.body.pipeThrough(new CompressionStream("gzip")), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Production only: the dev server (and Lovable's editor preview) needs
// inline HMR scripts and websocket connections the CSP would block.
const finalize = (request: Request, response: Response) =>
  import.meta.env.PROD ? compress(request, withSecurityHeaders(response)) : response;

/**
 * Page addresses from the old GoDaddy Website Builder site (and common
 * guesses at them), sent to the matching section of the home page.
 */
const OLD_PATHS: Record<string, string> = {
  "/contact": "/#contact",
  "/contact-us": "/#contact",
  "/about": "/#about",
  "/about-us": "/#about",
  "/services": "/#services",
  "/home": "/",
};

function oldPathRedirect(request: Request): Response | undefined {
  const path = new URL(request.url).pathname.replace(/\/+$/, "").toLowerCase();
  const target = OLD_PATHS[path];
  if (!target) return undefined;
  return new Response(null, { status: 301, headers: { location: target } });
}

/** 301 from an old address of the site to the same page on SITE_URL. */
function legacyHostRedirect(request: Request): Response | undefined {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!LEGACY_HOSTS.includes(host)) return undefined;
  const url = new URL(request.url);
  return new Response(null, {
    status: 301,
    headers: { location: `${SITE_URL}${url.pathname}${url.search}` },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const redirect = legacyHostRedirect(request) ?? oldPathRedirect(request);
    if (redirect) return redirect;
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return finalize(request, await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return finalize(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
