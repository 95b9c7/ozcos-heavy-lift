import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Spanish version", () => {
  test("renders in Spanish with its own SEO tags", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const response = await page.goto("/es");
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page).toHaveTitle(/Grúas 24\/7 en Laredo, TX$/);
    await expect(page.locator("h1")).toContainText("grúas y arrastre");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /^Servicio de grúas 24\/7/,
    );
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "es_US");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /^https:\/\/.+\/es$/,
    );
    // One of each meta tag: Spanish overrides the English defaults.
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await expect(page.locator("title")).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("both versions link to each other with hreflang", async ({ page }) => {
    for (const path of ["/", "/es"]) {
      await page.goto(path);
      const alternates = await page
        .locator('link[rel="alternate"][hreflang]')
        .evaluateAll((links) =>
          links.map(
            (l) => `${l.getAttribute("hreflang")} ${new URL(l.getAttribute("href")!).pathname}`,
          ),
        );
      expect(alternates.sort()).toEqual(["en /", "es /es", "x-default /"]);
    }
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("language switch goes to the other version", async ({ page }) => {
    await page.goto("/");
    await page.locator("header").getByRole("link", { name: "ES Español" }).click();
    await expect(page).toHaveURL(/\/es$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.locator("header").getByRole("link", { name: "EN English" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("static English reviews are marked as English", async ({ page }) => {
    await page.goto("/es");
    await expect(page.locator('#reviews [lang="en"]')).toHaveCount(1);
    await expect(page.locator("#reviews")).toContainText("Cliente de Google");
  });

  test("no horizontal overflow and no WCAG 2.2 AA violations", async ({ page }) => {
    await page.goto("/es");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .exclude("iframe")
      .analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
    ).toEqual([]);
  });

  test("sitemap lists both languages", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toMatch(/<loc>https:\/\/[^<]+\/<\/loc>/);
    expect(sitemap).toMatch(/<loc>https:\/\/[^<]+\/es<\/loc>/);
  });
});
