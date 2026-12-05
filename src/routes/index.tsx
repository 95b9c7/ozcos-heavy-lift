import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/components/HomePage";
import { CONTENT } from "@/lib/content";
import { getReviews } from "@/lib/google-reviews";
import { homeHead } from "@/lib/home-head";

export const Route = createFileRoute("/")({
  loader: () => getReviews(),
  head: () => homeHead(CONTENT.en),
  component: EnglishHome,
});

function EnglishHome() {
  return <HomePage content={CONTENT.en} reviews={Route.useLoaderData()} />;
}
