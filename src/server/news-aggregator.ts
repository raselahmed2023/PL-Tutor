import Parser from "rss-parser";

export const newsTopics = ["All", "Business", "Art", "Tech", "Science"] as const;
export type NewsTopic = (typeof newsTopics)[number];
type Section = Exclude<NewsTopic, "All">;

export const newsSources = {
  Business: { name: "BBC Business", site: "https://www.bbc.com/business", feed: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  Art: { name: "The Guardian", site: "https://www.theguardian.com/artanddesign", feed: "https://www.theguardian.com/artanddesign/rss" },
  Tech: { name: "Ars Technica", site: "https://arstechnica.com/information-technology/", feed: "https://feeds.arstechnica.com/arstechnica/technology-lab" },
  Science: { name: "NASA", site: "https://www.nasa.gov/news/", feed: "https://www.nasa.gov/news-release/feed/" },
} satisfies Record<Section, { name: string; site: string; feed: string }>;

interface NewsArticle {
  topic: Section;
  source: string;
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

const parser = new Parser();

export function isNewsTopic(value: string): value is NewsTopic {
  return newsTopics.some((topic) => topic === value);
}

async function readSection(topic: Section): Promise<NewsArticle[]> {
  const source = newsSources[topic];
  const response = await fetch(source.feed, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(6000),
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
  });
  if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
  const feed = await parser.parseString(await response.text());
  const articles: NewsArticle[] = [];
  for (const item of feed.items) {
    if (!item.title || !item.link || !/^https?:\/\//i.test(item.link) || !item.isoDate) continue;
    if (!Number.isFinite(Date.parse(item.isoDate))) continue;
    const summary = item.contentSnippet?.trim() ?? "";
    articles.push({
      topic, source: source.name, title: item.title.trim(), url: item.link,
      summary: summary.length > 210 ? `${summary.slice(0, 207).trimEnd()}…` : summary,
      published_at: item.isoDate,
    });
    if (articles.length === 12) break;
  }
  return articles;
}

export async function getDailyNews(topic: NewsTopic) {
  const sections = newsTopics.filter((section): section is Section => section !== "All" && (topic === "All" || section === topic));
  const results = await Promise.allSettled(sections.map(readSection));
  const articles = new Map<string, NewsArticle>();
  const unavailableTopics: Section[] = [];
  results.forEach((result, index) => {
    if (result.status === "rejected") unavailableTopics.push(sections[index]);
    else for (const story of result.value) articles.set(story.url, story);
  });
  return {
    articles: [...articles.values()].sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)),
    unavailable_topics: unavailableTopics,
  };
}
