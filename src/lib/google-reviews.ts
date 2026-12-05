import { createServerFn } from "@tanstack/react-start";

import { STATIC_REVIEWS, normalizePlace, type ReviewsData } from "./reviews";

/**
 * Live Google rating and reviews (Places API (New), Place Details).
 *
 * Server variables (Railway service variables, read at runtime; never
 * sent to the browser):
 * - GOOGLE_PLACES_API_KEY  API key restricted to the Places API (New)
 * - GOOGLE_PLACE_ID        the business's Place ID
 * - GOOGLE_REVIEWS_CACHE_MINUTES  optional, default 60
 *
 * Without them, or when Google doesn't answer within 3 seconds, the
 * page shows the static snapshot from src/lib/reviews.ts.
 *
 * Billing: each fetch is one "Place Details Enterprise + Atmosphere"
 * call. The cache keeps that to at most 24 calls a day per server
 * (about 720 a month), inside Google's monthly free allowance.
 */

const FIELD_MASK = "rating,userRatingCount,googleMapsUri,reviews";
const TIMEOUT_MS = 3_000;
const RETRY_AFTER_ERROR_MS = 5 * 60_000;

let cache: { data: ReviewsData; expires: number } | undefined;
let pending: Promise<ReviewsData> | undefined;

function cacheMs(): number {
  const minutes = Number(process.env.GOOGLE_REVIEWS_CACHE_MINUTES);
  return (Number.isFinite(minutes) && minutes >= 0 ? minutes : 60) * 60_000;
}

async function fetchReviews(apiKey: string, placeId: string): Promise<ReviewsData> {
  // Overridable so tests can point it at a local mock.
  const apiUrl = process.env.GOOGLE_PLACES_API_URL || "https://places.googleapis.com/v1";
  try {
    const res = await fetch(`${apiUrl}/places/${encodeURIComponent(placeId)}`, {
      headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = normalizePlace(await res.json());
    if (!data) throw new Error("response has no rating");
    cache = { data, expires: Date.now() + cacheMs() };
    return data;
  } catch (error) {
    // Logged without the key or URL. Keep a recent live result if we have one.
    console.error(`[reviews] Google Places request failed: ${(error as Error).message}`);
    const data = cache?.data ?? STATIC_REVIEWS;
    cache = { data, expires: Date.now() + RETRY_AFTER_ERROR_MS };
    return data;
  }
}

export const getReviews = createServerFn({ method: "GET" }).handler(
  async (): Promise<ReviewsData> => {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    const placeId = process.env.GOOGLE_PLACE_ID;
    if (!apiKey || !placeId) return STATIC_REVIEWS;
    if (cache && cache.expires > Date.now()) return cache.data;
    // One request at a time, however many visitors arrive together.
    pending ??= fetchReviews(apiKey, placeId).finally(() => (pending = undefined));
    return pending;
  },
);
