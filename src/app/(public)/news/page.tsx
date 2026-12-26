import Link from "next/link";
import { DailyNewsWire } from "@/components/blog/DailyNewsWire";
import { Pagination } from "@/components/blog/Pagination";
import { pageNumber, pageOf } from "@/lib/pagination";
import { pageMetadata } from "@/lib/site";
import styles from "@/components/blog/editorial.module.css";
import { getDailyNews, isNewsTopic, newsTopics } from "@/server/news-aggregator";

export const metadata = pageMetadata("Daily News", "Bangladesh finance and tech headlines with international business, science and design news.", "/news");

export default async function Page({ searchParams }: PageProps<"/news">) {
  const { topic: value, page: rawPage } = await searchParams;
  const page = pageNumber(rawPage);
  const topic = typeof value === "string" && isNewsTopic(value) ? value : "All";
  const briefing = await getDailyNews(topic);
  const articles = pageOf(briefing.articles, page);
  return (
    <main className={styles.page} data-allow-copy="true">
      <header className={styles.heading}>
        <h1>Daily News</h1>
        <p>Bangladesh finance and tech headlines alongside international business, science, and design coverage, updated hourly.</p>
      </header>
      <nav aria-label="News topics" className={styles.filters}>
        {newsTopics.map((option) => (
          <Link
            key={option}
            href={option === "All" ? "/news" : `/news?topic=${encodeURIComponent(option)}`}
            aria-current={topic === option ? "page" : undefined}
          >
            {option}
          </Link>
        ))}
      </nav>
      <section aria-label="Headlines" className="mt-6">
        {articles.items.length > 0 ? (
          <DailyNewsWire articles={articles.items} />
        ) : (
          <p className={styles.status}>No headlines are available yet.</p>
        )}
        <Pagination path={topic === "All" ? "/news" : "/news?topic=" + encodeURIComponent(topic)} page={page} hasMore={articles.hasMore}/>
        {briefing.unavailable_sources.length > 0 && (
          <p className={styles.status} role="status">
            These feeds are temporarily unavailable:{" "}
            {briefing.unavailable_sources.map((source) => source.label || source.name).join(", ")}. You can still visit the publishers directly.
          </p>
        )}
      </section>
    </main>
  );
}
