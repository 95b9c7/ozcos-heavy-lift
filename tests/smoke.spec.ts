import { expect, test } from "@playwright/test";

const PHONE_HREF = "tel:+19567243549";

test.describe("homepage", () => {
  test("renders key content with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/^Orozco's Crane Towing & Recovery/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("Crane & Towing");
    for (const id of ["services", "fleet", "area", "about", "contact"]) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    // CSP violations always fail; other noise from third-party embeds
    // (Google Maps) is ignored.
    expect(errors.filter((e) => /content security policy/i.test(e))).toEqual([]);
    expect(errors.filter((e) => !/google|maps|gstatic/i.test(e))).toEqual([]);
  });

  test("every phone link dials the dispatch number", async ({ page }) => {
    await page.goto("/");
    const hrefs = await page
      .locator('a[href^="tel:"]')
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(5);
    expect(new Set(hrefs)).toEqual(new Set([PHONE_HREF]));
  });

  test("content is visible immediately (no blocking splash)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible({ timeout: 1_500 });
    await expect(page.locator(`#hero a[href="${PHONE_HREF}"]`)).toBeVisible();
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("SEO tags use absolute URLs", async ({ page }) => {
    await page.goto("/");
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    const ogUrl = await page.locator('meta[property="og:url"]').getAttribute("content");
    for (const url of [canonical, ogImage, ogUrl]) expect(url).toMatch(/^https:\/\//);
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    const graph = JSON.parse(jsonLd ?? "{}")["@graph"] as Record<string, unknown>[];
    const business = graph.find((node) => node["@type"] === "AutomotiveBusiness");
    expect(business).toMatchObject({
      name: "Orozco's Crane Towing & Recovery",
      telephone: "+19567243549",
      address: { streetAddress: "8370 Mines Rd", postalCode: "78045" },
    });
    expect(
      (business?.hasOfferCatalog as { itemListElement: unknown[] }).itemListElement,
    ).toHaveLength(8);
  });

  test("assets are self-hosted and optimized", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (r) => {
      // Requests made inside the Google Maps iframe are Google's own.
      if (r.frame() !== page.mainFrame()) return;
      const url = new URL(r.url());
      if (url.hostname !== "localhost" && !/google\.com$/.test(url.hostname)) {
        external.push(url.href);
      }
    });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    // The page itself loads nothing from other origins (the Maps iframe aside).
    expect(external).toEqual([]);
    expect(await page.evaluate(() => document.fonts.check("700 16px 'Oswald Variable'"))).toBe(
      true,
    );
    const heroSrc = await page.locator("#hero img").first().getAttribute("src");
    expect(heroSrc).toMatch(/\.webp$/);
  });
});

test.describe("mobile navigation", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile only");

  test("menu opens and links to sections", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const contact = page.locator('header nav a[href="#contact"]').last();
    await expect(contact).toBeVisible();
    await contact.click();
    await expect(page.locator("#contact h2")).toBeInViewport();
  });
});

test.describe("server", () => {
  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toBeTruthy();
  });

  test("robots.txt and sitemap.xml", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()["content-type"]).toContain("xml");
    expect(await sitemap.text()).toContain("<loc>https://");
  });

  test("favicon and HTML compression", async ({ request }) => {
    expect((await request.get("/favicon.ico")).status()).toBe(200);
    expect((await request.get("/apple-touch-icon.png")).status()).toBe(200);
    const res = await request.get("/", { headers: { "accept-encoding": "gzip" } });
    expect(res.headers()["content-encoding"]).toBe("gzip");
    expect(await res.text()).toContain("<h1");
  });

  test("old Railway address redirects to the main domain", async ({ request }) => {
    const res = await request.get("/es?x=1", {
      headers: { "x-forwarded-host": "ozcos-heavy-lift-production.up.railway.app" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(301);
    expect(res.headers()["location"]).toBe("https://www.orozcosinc.com/es?x=1");
  });

  test("old site page addresses redirect to home page sections", async ({ request }) => {
    for (const [from, to] of [
      ["/contact-us", "/#contact"],
      ["/About-Us/", "/#about"],
    ]) {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status()).toBe(301);
      expect(res.headers()["location"]).toBe(to);
    }
  });

  test("unknown pages return 404", async ({ request }) => {
    const res = await request.get("/this-page-does-not-exist");
    expect(res.status()).toBe(404);
  });
});
