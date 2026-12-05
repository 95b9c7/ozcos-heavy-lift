// Stand-in for the Google Places API (New) used by the "live reviews"
// tests (see playwright.config.ts). Answers Place Details for one place.
import { createServer } from "node:http";

const PORT = Number(process.env.PORT || 4180);

const PLACE = {
  rating: 4.62,
  userRatingCount: 123,
  googleMapsUri: "https://maps.google.com/?cid=1234567890",
  reviews: [
    {
      rating: 5,
      text: { text: "Mock review one, translated.", languageCode: "en" },
      originalText: { text: "Mock review one.", languageCode: "en" },
      publishTime: "2026-10-03T15:00:00Z",
      googleMapsUri: "https://www.google.com/maps/reviews/data=mock1",
      authorAttribution: {
        displayName: "Mock Author",
        uri: "https://www.google.com/maps/contrib/111",
      },
    },
    {
      rating: 4,
      text: { text: "Fast and friendly service.", languageCode: "en" },
      originalText: { text: "Servicio rápido y amable.", languageCode: "es" },
      publishTime: "2026-08-20T10:00:00Z",
      googleMapsUri: "https://www.google.com/maps/reviews/data=mock2",
      authorAttribution: {
        displayName: "Autora de prueba",
        uri: "javascript:alert(1)",
      },
    },
    // Rating only, no text: skipped.
    { rating: 1, publishTime: "2026-07-01T00:00:00Z" },
  ],
};

createServer((req, res) => {
  const ok =
    req.url === "/v1/places/test-place-id" &&
    req.headers["x-goog-api-key"] === "test-key" &&
    req.headers["x-goog-fieldmask"] === "rating,userRatingCount,googleMapsUri,reviews";
  res.writeHead(ok ? 200 : 403, { "content-type": "application/json" });
  res.end(JSON.stringify(ok ? PLACE : { error: { code: 403 } }));
}).listen(PORT, "127.0.0.1");
