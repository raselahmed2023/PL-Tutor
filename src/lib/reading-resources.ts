export type ReadingResourceType = "blog" | "docs" | "guide";

export interface ReadingResource {
  title: string;
  url: string;
  source: string;
  summary: string;
  type: ReadingResourceType;
}

const VALID_TYPES = new Set<ReadingResourceType>(["blog", "docs", "guide"]);

/** Validate public non-YouTube HTTP(S) reading URLs for external blogs, official docs, and guides. */
export function isValidReadingUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    return (parsed.protocol === "https:" || parsed.protocol === "http:")
      && !!host
      && host !== "youtube.com"
      && host !== "m.youtube.com"
      && host !== "youtu.be"
      && host !== "youtube-nocookie.com";
  } catch {
    return false;
  }
}

/** Normalize stored JSONB reading resource payloads cleanly and deduplicate URLs. */
export function sanitizeReadingResources(value: unknown): ReadingResource[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const clean: ReadingResource[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    const url = typeof raw.url === "string" ? raw.url.trim() : "";
    const source = typeof raw.source === "string" ? raw.source.trim() : "";
    const summary = typeof raw.summary === "string" ? raw.summary.trim() : "";
    const type = typeof raw.type === "string" && VALID_TYPES.has(raw.type as ReadingResourceType)
      ? (raw.type as ReadingResourceType)
      : "guide";
    if (!title || !source || !summary || !isValidReadingUrl(url)) continue;
    const key = url.replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({ title, url, source, summary, type });
  }
  return clean;
}
