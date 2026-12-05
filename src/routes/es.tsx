import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/components/HomePage";
import { CONTENT } from "@/lib/content";
import { getReviews } from "@/lib/google-reviews";
import { homeHead } from "@/lib/home-head";

/** Spanish version of the home page. */
export const Route = createFileRoute("/es")({
  loader: () => getReviews(),
  head: () => homeHead(CONTENT.es),
  component: SpanishHome,
});

function SpanishHome() {
  return <HomePage content={CONTENT.es} reviews={Route.useLoaderData()} />;
}
