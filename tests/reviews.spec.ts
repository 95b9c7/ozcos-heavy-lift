import { expect, test } from "@playwright/test";

import { LIVE_REVIEWS_PORT } from "../playwright.config";
import { STATIC_REVIEWS, normalizePlace } from "../src/lib/reviews";

const LIVE = `http://localhost:${LIVE_REVIEWS_PORT}`;

test.describe("Places API response parsing", () => {
  test.skip(({ isMobile }) => isMobile, "no browser needed; run once");

  test("keeps original text, drops empty reviews and unsafe links", () => {
    const data = normalizePlace({
      rating: 4.66,
      userRatingCount: 50,
      googleMapsUri: "https://maps.google.com/?cid=1",
      reviews: [
        {
          rating: 5,
          text: { text: "Great (translated)", languageCode: "en" },
          originalText: { text: "Excelente", languageCode: "es" },
          publishTime: "2026-01-01T00:00:00Z",
          googleMapsUri: "https://www.google.com/maps/reviews/x",
          authorAttribution: { displayName: "Ana", uri: "https://evil.example/" },
        },
        { rating: 2 },
      ],
    });
    expect(data).toMatchObject({ live: true, rating: 4.7, count: 50 });
    expect(data?.reviews).toEqual([
      {
        rating: 5,
        text: "Excelente",
        lang: "es",
        date: "2026-01-01T00:00:00Z",
        author: "Ana",
        authorUri: undefined,
        reviewUri: "https://www.google.com/maps/reviews/x",
      },
    ]);
  });

  test("falls back to the snapshot reviews when Google returns none with text", () => {
    const data = normalizePlace({ rating: 4.1, userRatingCount: 7, reviews: [] });
    expect(data).toMatchObject({ live: false, rating: 4.1, count: 7 });
    expect(data?.reviews).toBe(STATIC_REVIEWS.reviews);
  });

  test("rejects responses without a rating", () => {
    expect(normalizePlace({ error: { code: 403 } })).toBeNull();
    expect(normalizePlace(null)).toBeNull();
  });
});

test.describe("reviews section", () => {
  test("without an API key shows the static reviews", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("#reviews");
    await expect(section).toContainText("4.3 stars on Google · 90+ reviews");
    await expect(section).toContainText("Google Customer");
    await expect(section).not.toContainText("Google picks and orders");
  });

  test("with an API key shows live Google reviews with attribution", async ({ page }) => {
    await page.goto(`${LIVE}/`);
    const section = page.locator("#reviews");
    await expect(section).toContainText("4.6 stars on Google · 123+ reviews");
    await expect(section).toContainText("Mock review one.");
    await expect(section.getByRole("link", { name: "Mock Author" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/contrib/111",
    );
    await expect(section.getByRole("link", { name: "View on Google Maps" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/reviews/data=mock1",
    );
    await expect(section).toContainText("Reviews from Google Maps.");
    await expect(section.getByRole("button", { name: /^Review \d$/ })).toHaveCount(2);

    // Second review: original Spanish text, marked as such; unsafe author link dropped.
    await page.getByRole("button", { name: "Next review" }).click();
    await expect(section.locator('[lang="es"]')).toHaveText('"Servicio rápido y amable."');
    await expect(section).toContainText("Autora de prueba");
    await expect(section.getByRole("link", { name: "Autora de prueba" })).toHaveCount(0);
  });

  test("live reviews on the Spanish page", async ({ page }) => {
    await page.goto(`${LIVE}/es`);
    const section = page.locator("#reviews");
    await expect(section).toContainText("4.6 estrellas en Google");
    await expect(section).toContainText("octubre de 2026");
    await expect(section.getByRole("link", { name: "Ver en Google Maps" })).toBeVisible();
  });
});
