import { apiError } from "@/server/api-skeleton";
import { getDailyNews, isNewsTopic } from "@/server/news-aggregator";
import { pageNumber, pageOf } from "@/lib/pagination";

export async function GET(request: Request) {
  const topic = new URL(request.url).searchParams.get("topic") ?? "All";
  if (!isNewsTopic(topic)) {
    return apiError(400, "INVALID_TOPIC", "Choose All, BD Finance & Tech, International, Business, Tech, Science or Art.");
  }
  const briefing = await getDailyNews(topic);
  if (!briefing.articles.length && briefing.unavailable_sources.length) {
    return apiError(503, "NEWS_UNAVAILABLE", "The news briefing is temporarily unavailable.");
  }
  const page = pageNumber(new URL(request.url).searchParams.get("page"));
  const { items, hasMore } = pageOf(briefing.articles, page);
  return Response.json({ ...briefing, page, articles: items, has_more: hasMore }, {
    headers: {
      "Cache-Control": briefing.unavailable_sources.length
        ? "no-store"
        : "public, s-maxage=3600, stale-while-revalidate=60",
    },
  });
}
