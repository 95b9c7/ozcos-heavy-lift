import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("accessibility", () => {
  test("no WCAG 2.2 AA violations (axe)", async ({ page }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      // The Google Maps iframe is third-party content.
      .exclude("iframe")
      .analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
    ).toEqual([]);
  });

  test("first Tab reaches a working skip link", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard test");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("review carousel controls are large enough and announced", async ({ page }) => {
    await page.goto("/");
    const dots = page.getByRole("group", { name: "Choose a review" }).getByRole("button");
    expect(await dots.count()).toBeGreaterThan(1);
    for (const box of await dots.evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().toJSON()),
    )) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await page.getByRole("button", { name: "Next review" }).click();
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(page.locator("[aria-live=polite]")).toContainText("Review 2 of");
  });
});

test.describe("mobile menu and call bar", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile only");

  test("menu exposes state and closes with Escape", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#mobile-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-menu")).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test("call bar is always visible and never hides the footer", async ({ page }) => {
    await page.goto("/");
    const call = page.locator("#sticky-call");
    await expect(call).toBeVisible();
    await expect(call).toHaveAttribute("href", "tel:+19567243549");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bar = await page.getByRole("region", { name: "Quick contact" }).boundingBox();
    const copyright = await page.getByText(/All rights reserved/).boundingBox();
    expect(bar && copyright).toBeTruthy();
    expect(copyright!.y + copyright!.height).toBeLessThanOrEqual(bar!.y);
  });
});
