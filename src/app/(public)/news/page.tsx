import Link from "next/link";
import styles from "@/components/blog/editorial.module.css";
import { articleDate } from "@/lib/blog";
import { getDailyNews, isNewsTopic, newsSourcesForTopic, newsTopics } from "@/server/news-aggregator";

export const metadata = { title: "Daily News | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/news">) {
  const value = (await searchParams).topic;
  const topic = typeof value === "string" && isNewsTopic(value) ? value : "All";
  const briefing = await getDailyNews(topic);
  const sources = newsSourcesForTopic(topic);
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
      <div className={styles.briefing}>
        <section aria-label="Headlines">
          {briefing.articles.map((article) => (
            <article key={article.url} className={styles.story} data-allow-copy="true">
              <div className={styles.meta}>
                <span className={styles.topicBadge}>{article.topic}</span>
                <span className={article.region === "BD" ? styles.regionBadgeBD : styles.regionBadgeIntl}>
                  {article.region === "BD" ? "Bangladesh" : "International"}
                </span>
                <span className={styles.sourceBadge}>{article.source}</span>
                · <time dateTime={article.published_at}>{articleDate.format(new Date(article.published_at))}</time>
              </div>
              <h2>
                <a href={article.url} target="_blank" rel="noopener noreferrer" data-allow-copy="true">
                  {article.title} <span aria-hidden="true">↗</span>
                </a>
              </h2>
              {article.summary && <p>{article.summary}</p>}
            </article>
          ))}
          {briefing.unavailable_sources.length > 0 && (
            <p className={styles.status} role="status">
              These feeds are temporarily unavailable:{" "}
              {briefing.unavailable_sources.map((source) => source.label || source.name).join(", ")}. You can still visit the publishers directly.
            </p>
          )}
          {!briefing.articles.length && !briefing.unavailable_sources.length && (
            <p className={styles.status}>No headlines are available yet.</p>
          )}
        </section>
        <aside className={styles.sources}>
          <h2>Sources</h2>
          {sources.map((source) => (
            <a key={source.key} href={source.site} target="_blank" rel="noopener noreferrer" data-allow-copy="true">
              <span>
                {source.region === "BD" ? "Bangladesh" : "International"}
                {source.topic !== "World" ? ` · ${source.topic}` : ""}
              </span>
              {source.name}
              {source.label && source.label !== source.name ? ` — ${source.label}` : ""} ↗
            </a>
          ))}
        </aside>
      </div>
    </main>
  );
}
