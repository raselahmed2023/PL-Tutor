import Parser from "rss-parser";

export const newsTopics = [
  "All",
  "BD Finance & Tech",
  "International",
  "Business",
  "Tech",
  "Science",
  "Art",
] as const;

export type NewsTopic = (typeof newsTopics)[number];
export type NewsRegion = "BD" | "International";
export type NewsArticleTopic = "Business" | "Tech" | "Science" | "Art" | "World";

export interface NewsSource {
  key: string;
  name: string;
  label: string;
  site: string;
  feed: string;
  region: NewsRegion;
  topic: NewsArticleTopic;
  kind: "rss" | "hn";
}

export interface NewsArticle {
  topic: NewsArticleTopic;
  source: string;
  source_label: string;
  source_site: string;
  region: NewsRegion;
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

export const newsSources: NewsSource[] = [
  {
    key: "tbs-economy",
    name: "The Business Standard",
    label: "TBS Economy",
    site: "https://www.tbsnews.net/economy",
    feed: "https://www.tbsnews.net/economy/rss.xml",
    region: "BD",
    topic: "Business",
    kind: "rss",
  },
  {
    key: "tbs-tech",
    name: "The Business Standard",
    label: "TBS Tech",
    site: "https://www.tbsnews.net/tech",
    feed: "https://www.tbsnews.net/tech/rss.xml",
    region: "BD",
    topic: "Tech",
    kind: "rss",
  },
  {
    key: "daily-star-business",
    name: "The Daily Star",
    label: "The Daily Star Business",
    site: "https://www.thedailystar.net/business",
    feed: "https://www.thedailystar.net/business/rss.xml",
    region: "BD",
    topic: "Business",
    kind: "rss",
  },
  {
    key: "daily-star-tech",
    name: "The Daily Star",
    label: "The Daily Star Tech",
    site: "https://www.thedailystar.net/tech-startup",
    feed: "https://www.thedailystar.net/tech-startup/rss.xml",
    region: "BD",
    topic: "Tech",
    kind: "rss",
  },
  {
    key: "dhaka-tribune-business",
    name: "Dhaka Tribune",
    label: "Dhaka Tribune Business",
    site: "https://www.dhakatribune.com/business",
    feed: "https://www.dhakatribune.com/feed/business",
    region: "BD",
    topic: "Business",
    kind: "rss",
  },
  {
    key: "al-jazeera",
    name: "Al Jazeera English",
    label: "Al Jazeera English",
    site: "https://www.aljazeera.com/",
    feed: "https://www.aljazeera.com/xml/rss/all.xml",
    region: "International",
    topic: "World",
    kind: "rss",
  },
  {
    key: "bbc-business",
    name: "BBC Business",
    label: "BBC Business",
    site: "https://www.bbc.com/business",
    feed: "https://feeds.bbci.co.uk/news/business/rss.xml",
    region: "International",
    topic: "Business",
    kind: "rss",
  },
  {
    key: "hacker-news",
    name: "Hacker News",
    label: "Hacker News",
    site: "https://news.ycombinator.com/",
    feed: "https://hacker-news.firebaseio.com/v0/topstories.json",
    region: "International",
    topic: "Tech",
    kind: "hn",
  },
  {
    key: "mit-tech-review",
    name: "MIT Technology Review",
    label: "MIT Tech Review",
    site: "https://www.technologyreview.com/",
    feed: "https://www.technologyreview.com/feed/",
    region: "International",
    topic: "Tech",
    kind: "rss",
  },
  {
    key: "nature",
    name: "Nature",
    label: "Nature Science",
    site: "https://www.nature.com/",
    feed: "https://www.nature.com/nature.rss",
    region: "International",
    topic: "Science",
    kind: "rss",
  },
  {
    key: "dezeen",
    name: "Dezeen",
    label: "Dezeen Art",
    site: "https://www.dezeen.com/",
    feed: "https://www.dezeen.com/feed/",
    region: "International",
    topic: "Art",
    kind: "rss",
  },
];

const parser = new Parser();
const REVALIDATE_SECONDS = 3600;
const RSS_ACCEPT = "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5";

interface HackerNewsItem {
  id?: number;
  type?: string;
  title?: string;
  url?: string;
  time?: number;
  score?: number;
  descendants?: number;
  text?: string;
}

export function isNewsTopic(value: string): value is NewsTopic {
  return newsTopics.some((topic) => topic === value);
}

function matchesNewsSource(source: NewsSource, topic: NewsTopic) {
  if (topic === "All") return true;
  if (topic === "BD Finance & Tech") return source.region === "BD";
  if (topic === "International") return source.region === "International";
  return source.topic === topic;
}

export function newsSourcesForTopic(topic: NewsTopic) {
  return newsSources.filter((source) => matchesNewsSource(source, topic));
}

function extractXmlText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value.map(extractXmlText).filter(Boolean).join(" ");
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record._ === "string") return record._;
    if (typeof record["#text"] === "string") return record["#text"];
    if (typeof record.__ === "string") return record.__;
    return Object.entries(record)
      .filter(([key]) => !key.startsWith("$") && key !== "href")
      .map(([, nested]) => extractXmlText(nested))
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

function extractXmlLink(value: unknown): string | null {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    for (const entry of value) {
      const link = extractXmlLink(entry);
      if (link) return link;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const attributes = record.$;
    if (attributes && typeof attributes === "object") {
      const href = (attributes as Record<string, unknown>).href;
      if (typeof href === "string") return href.trim();
    }
    if (typeof record._ === "string") return record._.trim();
  }
  return null;
}

function plainText(value: string) {
  return value
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function truncateSummary(text: string) {
  return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text;
}

function normalizeDate(value: string | undefined | null) {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function normalizedStoryUrl(raw: string) {
  const url = URL.parse(raw);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  url.hash = "";
  for (const key of Array.from(url.searchParams.keys())) {
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

async function fetchText(url: string, accept: string) {
  const response = await fetch(url, {
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(8000),
    headers: {
      Accept: accept,
      "User-Agent": "PL-Academy-News/1.0",
    },
  });
  if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
  return response.text();
}

async function readRssSource(source: NewsSource): Promise<NewsArticle[]> {
  const xml = await fetchText(source.feed, RSS_ACCEPT);
  const feed = await parser.parseString(xml);
  const articles: NewsArticle[] = [];
  for (const item of feed.items) {
    const title = plainText(extractXmlText(item.title));
    if (!title) continue;
    const link = extractXmlLink(item.link);
    if (!link || !/^https?:\/\//i.test(link)) continue;
    const published = normalizeDate(extractXmlText(item.isoDate)) ?? normalizeDate(extractXmlText(item.pubDate));
    if (!published) continue;
    const summary = plainText(extractXmlText(item.contentSnippet ?? item.content ?? item.summary ?? ""));
    articles.push({
      topic: source.topic,
      source: source.name,
      source_label: source.label,
      source_site: source.site,
      region: source.region,
      title: title.slice(0, 260),
      url: link,
      summary: truncateSummary(summary),
      published_at: published,
    });
    if (articles.length >= 8) break;
  }
  return articles;
}

async function readHackerNewsSource(source: NewsSource): Promise<NewsArticle[]> {
  const payload = await fetchText(source.feed, "application/json");
  const parsed: unknown = JSON.parse(payload);
  if (!Array.isArray(parsed)) return [];
  const ids = parsed
    .filter((id): id is number => typeof id === "number")
    .slice(0, 6);

  const settled = await Promise.allSettled(ids.map(async (id) => {
    const text = await fetchText(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, "application/json");
    return JSON.parse(text) as HackerNewsItem;
  }));

  const articles: NewsArticle[] = [];
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    const item = result.value;
    if (!item || item.type !== "story" || !item.title) continue;
    if (typeof item.time !== "number") continue;
    const url = typeof item.url === "string" && /^https?:\/\//i.test(item.url)
      ? item.url
      : `https://news.ycombinator.com/item?id=${item.id ?? ""}`;
    const summaryParts: string[] = [];
    if (typeof item.score === "number") summaryParts.push(`${item.score} points`);
    if (typeof item.descendants === "number") summaryParts.push(`${item.descendants} comments`);
    const body = typeof item.text === "string" ? plainText(item.text) : "";
    if (body) summaryParts.push(body);
    articles.push({
      topic: "Tech",
      source: source.name,
      source_label: source.label,
      source_site: source.site,
      region: source.region,
      title: plainText(item.title).slice(0, 260),
      url,
      summary: truncateSummary(summaryParts.join(" · ")),
      published_at: new Date(item.time * 1000).toISOString(),
    });
  }
  return articles;
}

async function readSource(source: NewsSource) {
  return source.kind === "hn" ? readHackerNewsSource(source) : readRssSource(source);
}

export async function getDailyNews(topic: NewsTopic) {
  const sources = newsSourcesForTopic(topic);
  const results = await Promise.allSettled(sources.map(readSource));
  const articles = new Map<string, NewsArticle>();
  const titles = new Set<string>();
  const unavailableSources: NewsSource[] = [];

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      unavailableSources.push(sources[index]);
      return;
    }
    for (const story of result.value) {
      const url = normalizedStoryUrl(story.url);
      const title = story.title.normalize("NFC").trim().toLowerCase();
      if (!url || !title || articles.has(url) || titles.has(title)) continue;
      articles.set(url, { ...story, url });
      titles.add(title);
    }
  });

  return {
    articles: [...articles.values()].sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)),
    unavailable_sources: unavailableSources.map(({ key, name, label, site, region, topic: sourceTopic }) => ({
      key,
      name,
      label,
      site,
      region,
      topic: sourceTopic,
    })),
    unavailable_topics: [...new Set(unavailableSources.map((source) => source.topic))],
  };
}
