/**
 * Customer reviews shown on the home page.
 *
 * Live data comes from the Google Places API (New) through
 * `getReviews` in src/lib/google-reviews.ts. When the API is not
 * configured or fails, the page shows the static snapshot below.
 *
 * This module has no server-only code, so tests can import it.
 */

export type Review = {
  rating: number;
  text: string;
  /** BCP 47 code of `text`, when known (Google reviews can be in any language). */
  lang?: string;
  /** ISO date; only the month and year are shown. */
  date?: string;
  author?: string;
  authorUri?: string;
  /** Link to this review on Google Maps (required by Google for live reviews). */
  reviewUri?: string;
};

export type ReviewsData = {
  /** True when the reviews below came from the Places API (not the snapshot). */
  live: boolean;
  rating: number;
  count: number;
  /** The business on Google Maps. */
  mapsUri: string;
  reviews: Review[];
};

export const GOOGLE_BUSINESS_URL =
  "https://www.google.com/maps/search/?api=1&query=Orozco's+Crane+Towing+%26+Recovery+8370+Mines+Rd+Laredo+TX+78045";

/** Snapshot of the public Google Business Profile (December 2026). */
export const STATIC_REVIEWS: ReviewsData = {
  live: false,
  rating: 4.3,
  count: 90,
  mapsUri: GOOGLE_BUSINESS_URL,
  reviews: [
    {
      rating: 5,
      text: "Broke down on highway. Called and they were there 30 minutes later. Great and prompt service. Friendly and professional. New equipment as well, not a scratch on truck after tow. 5 stars",
      date: "2023-10-15",
    },
    {
      rating: 5,
      text: "Extremely fast service and a very professional. Highly recommended.",
      date: "2024-11-15",
    },
    {
      rating: 5,
      text: "Been using them for crane services for 10 years and just had to use them to load a truck on a trailer. Excellent driver and fast worker.",
      date: "2025-02-15",
    },
    {
      rating: 5,
      text: "Really good and honest guys. They gave me cheap price and did a discount at the end to make the customer happy. The best heavy duty towing in this area. Recomend for fleet guys.",
      date: "2025-07-15",
    },
    {
      rating: 5,
      text: "Today we had an unfortunate event, we didn't see a pot hole… and bam! The rim cracked and the tire exploded. We called Orozcos Crane Towing services to help us out. They were understanding and supportive. Sent us help right away!!! Julio, the driver, arrived in less than an hour, he was nice and very helpful. Even tried to help us change the tire without luck either. But towed our car to our home. We can't be more grateful with their service. Highly recommend them!",
      date: "2023-11-15",
    },
    {
      rating: 5,
      text: "NIce tow trucks, the price was fair. DISPATCHER WAS PROBABLY THE MOST FRIENDLY person I have ever dealt with in Laredo. From time of call into their dispatch to end of tow 28 minutes. THANKS AGAIN!",
      date: "2019-09-15",
    },
    {
      rating: 5,
      text: "I called late the day prior for an estimate. The dispatcher was professional and friendly. He put me in touch with the crane specialist. I spoke to Marisol another dispatcher who was also friendly and professional. She put me in touch with Jesse who put the quote together. The pricing is competitive and fair. They are prompt.",
      date: "2020-06-15",
    },
    {
      rating: 4,
      text: "Courteous Staff, excellent service. Gave it 4 stars because of the location, it is hard to find.",
      date: "2021-03-15",
    },
  ].map((review) => ({ ...review, lang: "en" })),
};

type LocalizedText = { text?: string; languageCode?: string };
type PlacesReview = {
  rating?: number;
  text?: LocalizedText;
  originalText?: LocalizedText;
  publishTime?: string;
  googleMapsUri?: string;
  authorAttribution?: { displayName?: string; uri?: string };
};
type PlacesResponse = {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: PlacesReview[];
};

const isGoogleUrl = (value: unknown): value is string =>
  typeof value === "string" && /^https:\/\/([a-z0-9-]+\.)*google\.com\//i.test(value);

/**
 * Turns a Place Details (New) response into ReviewsData. Reviews keep
 * Google's order (most relevant first) and their original language.
 * Returns null when the response lacks a rating.
 */
export function normalizePlace(json: unknown): ReviewsData | null {
  if (!json || typeof json !== "object") return null;
  const place = json as PlacesResponse;
  if (typeof place.rating !== "number" || typeof place.userRatingCount !== "number") return null;

  const reviews: Review[] = [];
  for (const r of place.reviews ?? []) {
    const body = r.originalText?.text ? r.originalText : r.text;
    const text = body?.text?.trim();
    if (!text || typeof r.rating !== "number") continue;
    reviews.push({
      rating: Math.max(1, Math.min(5, Math.round(r.rating))),
      text,
      lang: body?.languageCode || undefined,
      date: r.publishTime,
      author: r.authorAttribution?.displayName || undefined,
      authorUri: isGoogleUrl(r.authorAttribution?.uri) ? r.authorAttribution?.uri : undefined,
      reviewUri: isGoogleUrl(r.googleMapsUri) ? r.googleMapsUri : undefined,
    });
  }

  return {
    live: reviews.length > 0,
    rating: Math.round(place.rating * 10) / 10,
    count: place.userRatingCount,
    mapsUri: isGoogleUrl(place.googleMapsUri) ? place.googleMapsUri : GOOGLE_BUSINESS_URL,
    // Google returns at most 5 reviews; without text there is nothing to show.
    reviews: reviews.length > 0 ? reviews : STATIC_REVIEWS.reviews,
  };
}
