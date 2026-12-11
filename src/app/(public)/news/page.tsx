import Link from "next/link";
import styles from "@/components/blog/editorial.module.css";
import { articleDate } from "@/lib/blog";
import { getDailyNews, isNewsTopic, newsSources, newsTopics } from "@/server/news-aggregator";

export const metadata = { title: "Daily News | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/news">) {
  const value = (await searchParams).topic;
  const topic = typeof value === "string" && isNewsTopic(value) ? value : "All";
  const briefing = await getDailyNews(topic);
  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <h1>Daily News</h1>
        <p>Headlines from independent publishers and research institutions, updated hourly.</p>
      </header>
      <nav aria-label="News topics" className={styles.filters}>
        {newsTopics.map((option) => <Link key={option} href={option === "All" ? "/news" : `/news?topic=${option}`} aria-current={topic === option ? "page" : undefined}>{option}</Link>)}
      </nav>
      <div className={styles.briefing}>
        <section aria-label="Headlines">
          {briefing.articles.map((article) => (
            <article key={article.url} className={styles.story}>
              <div className={styles.meta}><span>{article.topic}</span> · {article.source} · <time dateTime={article.published_at}>{articleDate.format(new Date(article.published_at))}</time></div>
              <h2><a href={article.url}>{article.title} <span aria-hidden="true">↗</span></a></h2>
              {article.summary && <p>{article.summary}</p>}
            </article>
          ))}
          {briefing.unavailable_topics.length > 0 && (
            <p className={styles.status} role="status">The {briefing.unavailable_topics.join(", ")} feed{briefing.unavailable_topics.length > 1 ? "s are" : " is"} temporarily unavailable. You can still visit the publishers directly.</p>
          )}
          {!briefing.articles.length && !briefing.unavailable_topics.length && <p className={styles.status}>No headlines are available yet.</p>}
        </section>
        <aside className={styles.sources}>
          <h2>Sources</h2>
          {Object.entries(newsSources).filter(([section]) => topic === "All" || section === topic).map(([section, source]) => (
            <a key={section} href={source.site}><span>{section}</span>{source.name} ↗</a>
          ))}
        </aside>
      </div>
    </main>
  );
}
