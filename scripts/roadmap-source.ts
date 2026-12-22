import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ClassSourcingRequest } from "../src/server/youtube-sourcer";
import { isValidReadingUrl, type ReadingResource, type ReadingResourceType } from "../src/lib/reading-resources";
import { extractVideoId } from "./discovery";

export const COURSE_ROADMAP_FOLDERS: Record<string, readonly string[]> = {
  "PL-AIE-401": ["ai-engineer", "ai-data-scientist", "mlops", "prompt-engineering", "ai-agents"],
  "PL-AIML-301": ["ai-engineer", "ai-data-scientist", "mlops", "prompt-engineering", "ai-agents"],
  "PL-AISD-402": ["system-design", "ai-engineer", "software-architect", "backend", "mlops"],
  "PL-CYB-201": ["cyber-security", "linux", "devops"],
  "PL-DSA-101": ["datastructures-and-algorithms", "computer-science", "cpp"],
  "PL-CSF-101": ["datastructures-and-algorithms", "computer-science", "cpp"],
  "PL-DA-101": ["data-analyst", "sql", "python", "postgresql-dba"],
  "PL-FDE-201": [
    "full-stack", "frontend", "backend", "javascript", "typescript",
    "react", "nextjs", "nodejs", "python", "postgresql-dba", "docker",
  ],
  "PL-FSAI-201": [
    "full-stack", "frontend", "backend", "javascript", "typescript",
    "react", "nextjs", "nodejs", "python", "postgresql-dba", "docker",
  ],
  "PL-N8N-201": ["ai-agents", "prompt-engineering", "ai-engineer", "backend"],
  "PL-PDM-201": ["product-manager", "product-design", "ux-design", "design-system"],
  "PL-BI-201": ["bi-analyst", "power-bi", "data-analyst", "sql", "postgresql-dba"],
  "PL-LC-201": ["leetcode", "datastructures-and-algorithms", "computer-science", "python", "cpp"],
};

export interface RoadmapNode {
  slug: string;
  heading: string;
  videoIds: string[];
  playlistIds: string[];
}

export interface RoadmapReadingLink {
  title: string;
  url: string;
  source: string;
  type: ReadingResourceType;
}

export interface RoadmapReadingNode {
  slug: string;
  heading: string;
  links: RoadmapReadingLink[];
}

export interface RoadmapReadingIndex {
  readonly configured: boolean;
  readonly stats: { nodesIndexed: number; cacheHit: boolean; roadmapRequests: number };
  match(request: ClassSourcingRequest): ReadingResource[];
}

export interface RoadmapCandidates {
  videoIds: string[];
  playlistIds: string[];
}

export interface RoadmapSource {
  readonly configured: boolean;
  readonly stats: { nodesIndexed: number; cacheHit: boolean; roadmapRequests: number };
  match(request: ClassSourcingRequest): RoadmapCandidates;
}

interface RoadmapCachePayload {
  version: number;
  roadmapRoot: string;
  folders: Record<string, RoadmapNode[]>;
}

interface RoadmapReadingCachePayload {
  version: number;
  roadmapRoot: string;
  folders: Record<string, RoadmapReadingNode[]>;
}

const CACHE_VERSION = 1;
/** Dead playlists still linked by roadmap.sh. Filtering at match time also covers rows already in the disk cache. */
export const RETIRED_PLAYLISTS: ReadonlySet<string> = new Set(["PLrRW1w6CGAcXbMtDFj205vALOGmiRc82-"]);
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com"]);
const PLAYLIST_ID_PATTERN = /^[\w-]{10,80}$/;
const IGNORED_READING_HOSTS = new Set([
  "x.com", "twitter.com", "facebook.com", "instagram.com", "linkedin.com", "discord.gg", "discord.com",
  "reddit.com", "imgur.com", "i.imgur.com", "user-images.githubusercontent.com", "localhost", "127.0.0.1",
]);
const DOCS_HOSTS: Array<[RegExp, string]> = [
  [/developer\.mozilla\.org$/i, "MDN Web Docs"],
  [/postgresql\.org$/i, "PostgreSQL Docs"],
  [/typescriptlang\.org$/i, "TypeScript Handbook"],
  [/react\.dev$/i, "React Docs"],
  [/nextjs\.org$/i, "Next.js Docs"],
  [/nodejs\.org$/i, "Node.js Docs"],
  [/docs\.python\.org$/i, "Python Docs"],
  [/fastapi\.tiangolo\.com$/i, "FastAPI Docs"],
  [/scikit-learn\.org$/i, "scikit-learn Docs"],
  [/pytorch\.org$/i, "PyTorch Docs"],
  [/huggingface\.co$/i, "Hugging Face Docs"],
  [/learn\.microsoft\.com$/i, "Microsoft Learn"],
  [/owasp\.org$/i, "OWASP"],
  [/docs\.docker\.com$/i, "Docker Docs"],
  [/git-scm\.com$/i, "Git Docs"],
  [/w3\.org$/i, "W3C Standards"],
  [/web\.dev$/i, "web.dev"],
  [/roadmap\.sh$/i, "roadmap.sh"],
  [/martinfowler\.com$/i, "Martin Fowler"],
  [/cp-algorithms\.com$/i, "CP-Algorithms"],
  [/en\.wikipedia\.org$/i, "Wikipedia"],
];
const GENERIC_LINK_LABELS = new Set([
  "here", "link", "article", "read", "read more", "resource", "resources", "guide", "docs", "official", "website",
  "documentation", "tutorial", "blog", "post", "more", "visit",
]);

const GENERIC_TOKENS = new Set([
  "a", "an", "and", "or", "for", "with", "into", "from", "the", "this", "that", "to", "in", "on", "of", "vs",
  "how", "why", "what", "using", "use", "build", "building", "design", "designing", "learn", "learning",
  "class", "module", "week", "day", "session", "lesson", "conceptual", "deep", "dive", "part", "overview",
  "introduction", "intro", "fundamentals", "fundamental", "basics", "basic", "advanced", "modern", "practical",
  "engineering", "architecture", "system", "systems", "data", "code", "ai", "ml", "model", "models", "tool",
  "tools", "real", "world", "production", "project", "pattern", "patterns", "concept", "concepts", "types",
  "type", "guide", "course", "full", "complete", "must", "know", "management", "app", "apps", "web",
]);

function normalizeText(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\bci\s*\/\s*cd\b/g, " cicd ")
    .replace(/\bc\+\+/g, " cpp ")
    .replace(/\bc#/g, " csharp ")
    .replace(/\bnode\.?js\b/g, " nodejs ")
    .replace(/\bnext\.?js\b/g, " nextjs ")
    .replace(/\bpostgres(?:ql)?\b/g, " postgresql ")
    .replace(/\bscikit[- ]learn\b/g, " scikitlearn ")
    .replace(/\bapis\b/g, " api ")
    .replace(/\bllms\b/g, " llm ")
    .replace(/\bagents\b/g, " agent ")
    .replace(/\bembeddings\b/g, " embedding ")
    .replace(/\bdatabases\b/g, " database ")
    .replace(/\bnetworks\b/g, " network ")
    .replace(/\bcontainers\b/g, " container ");
}

function tokenize(value: string) {
  const raw = normalizeText(value).match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(raw.filter(w => w.length > 1 && !/^\d+$/.test(w)).map(w => w.replace(/([a-z]{4,})s$/, "$1")))];
}

function distinctiveTokens(value: string) {
  return tokenize(value).filter(t => !GENERIC_TOKENS.has(t));
}

function normalizePhrase(value: string) {
  return normalizeText(value).replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}

export function extractPlaylistId(rawUrl: string): string | null {
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, "");
  if (!YOUTUBE_HOSTS.has(host)) return null;
  const list = url.searchParams.get("list");
  if (!list || !PLAYLIST_ID_PATTERN.test(list) || /^RD/i.test(list)) return null;
  return list;
}

function parseHeadingAndSlug(fileName: string, markdown: string) {
  const slug = fileName.replace(/@[^.]+(?=\.md$)/, "").replace(/\.md$/i, "").trim();
  const headingMatch = /^\s*#{1,3}\s+(.+)$/m.exec(markdown);
  const rawHeading = (headingMatch?.[1] ?? slug.replace(/[-_]+/g, " "))
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "")
    .trim();
  const heading = rawHeading || slug.replace(/[-_]+/g, " ");
  return { slug, heading };
}

function classifyReadingLink(url: URL): { source: string; type: ReadingResourceType } {
  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  for (const [pattern, label] of DOCS_HOSTS) {
    if (pattern.test(host)) {
      const type: ReadingResourceType = /(?:owasp|roadmap\.sh|martinfowler|cp-algorithms|web\.dev|wikipedia)/i.test(host)
        ? (host === "martinfowler.com" || host === "web.dev" ? "blog" : "guide")
        : "docs";
      return { source: label, type };
    }
  }
  const type: ReadingResourceType =
    /(?:^docs\.|\/docs(?:\/|$)|\/documentation\/|\/reference\/|\/manual\/|\/spec\/)/i.test(host + url.pathname)
      ? "docs"
      : /(?:handbook|guide|tutorial|cheatsheet|cheat-sheet|wiki)/i.test(host + url.pathname)
        ? "guide"
        : "blog";
  const parts = host.split(".");
  const core = parts.length >= 2 ? parts[parts.length - 2] : host;
  const source = core.length <= 4 ? core.toUpperCase() : core.charAt(0).toUpperCase() + core.slice(1);
  return { source, type };
}

function cleanReadingUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.replace(/[.,;:'")\]>]+$/, "");
  if (!isValidReadingUrl(trimmed)) return null;
  let url: URL;
  try { url = new URL(trimmed); } catch { return null; }
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  if (IGNORED_READING_HOSTS.has(host)) return null;
  if (/\.(?:png|jpe?g|gif|svg|webp|ico|mp4|webm|mov|zip|tar\.gz)$/i.test(url.pathname)) return null;
  return url;
}

/**
 * Strictly extracts ONLY public YouTube video IDs, playlist IDs, heading text, and slug.
 * Never retains markdown prose, body paragraphs, or UI markup.
 */
export function extractRoadmapNode(fileName: string, markdown: string): RoadmapNode | null {
  const urls = markdown.match(/https?:\/\/[^\s)>\]]+/g) ?? [];
  const videoIds = new Set<string>();
  const playlistIds = new Set<string>();
  for (const raw of urls) {
    const cleaned = raw.replace(/[.,;:'")\]>]+$/, "");
    if (!/\/shorts\//i.test(cleaned)) {
      const vid = extractVideoId(cleaned);
      if (vid) videoIds.add(vid);
    }
    const pid = extractPlaylistId(cleaned);
    if (pid) playlistIds.add(pid);
  }
  if (!videoIds.size && !playlistIds.size) return null;
  const { slug, heading } = parseHeadingAndSlug(fileName, markdown);
  return { slug, heading, videoIds: [...videoIds], playlistIds: [...playlistIds] };
}

/**
 * Strictly extracts ONLY non-YouTube public blog/doc URLs, link labels, heading, and slug.
 * Zero prose paragraphs from markdown files are ever retained.
 */
export function extractRoadmapReadingNode(fileName: string, markdown: string): RoadmapReadingNode | null {
  const { slug, heading } = parseHeadingAndSlug(fileName, markdown);
  const links: RoadmapReadingLink[] = [];
  const seenUrls = new Set<string>();
  const pushLink = (rawLabel: string, rawUrl: string) => {
    const parsed = cleanReadingUrl(rawUrl);
    if (!parsed) return;
    const normalizedKey = parsed.href.replace(/\/+$/, "").toLowerCase();
    if (seenUrls.has(normalizedKey)) return;
    seenUrls.add(normalizedKey);
    const { source, type } = classifyReadingLink(parsed);
    const label = rawLabel
      .replace(/^@?(?:official|article|video|course|feed|roadmap)@/i, "")
      .replace(/[`*_]+/g, "")
      .trim();
    const title = label.length >= 4 && !GENERIC_LINK_LABELS.has(label.toLowerCase())
      ? label.slice(0, 120)
      : `${heading} (${source})`;
    links.push({ title, url: parsed.href, source, type });
  };

  for (const match of markdown.matchAll(/\[([^\]\r\n]{1,140})\]\((https?:\/\/[^\s)]+)\)/g)) {
    pushLink(match[1], match[2]);
  }
  for (const match of markdown.matchAll(/https?:\/\/[^\s)>\]]+/g)) {
    pushLink("", match[0]);
  }
  if (!links.length) return null;
  return { slug, heading, links: links.slice(0, 8) };
}

export function resolveRoadmapsRoot(roadmapDir: string): string | null {
  const trimmed = roadmapDir.trim();
  if (!trimmed) return null;
  const candidates = [
    join(trimmed, "src", "data", "roadmaps"),
    join(trimmed, "roadmaps"),
    trimmed,
  ];
  for (const candidate of candidates) {
    try {
      if (!statSync(candidate).isDirectory()) continue;
      const children = readdirSync(candidate);
      if (children.some(name => name === "ai-engineer" || name === "full-stack" || name === "backend" ||
          existsSync(join(candidate, name, "content")))) {
        return candidate;
      }
    } catch { /* Try next candidate root. */ }
  }
  return null;
}

function walkMarkdownFiles(dir: string): { fileName: string; fullPath: string }[] {
  const files: { fileName: string; fullPath: string }[] = [];
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return files; }
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    try {
      const info = statSync(fullPath);
      if (info.isDirectory()) files.push(...walkMarkdownFiles(fullPath));
      else if (info.isFile() && /\.md$/i.test(entry)) files.push({ fileName: entry, fullPath });
    } catch { /* Skip unreadable entries. */ }
  }
  return files;
}

function scanRoadmapFolder(root: string, folder: string): RoadmapNode[] {
  return scanFolderWith(root, folder, extractRoadmapNode);
}

function scanFolderWith<T>(root: string, folder: string, extract: (fileName: string, raw: string) => T | null): T[] {
  const folderDir = join(root, folder);
  const contentDir = join(folderDir, "content");
  const files = existsSync(contentDir) ? walkMarkdownFiles(contentDir) : walkMarkdownFiles(folderDir);
  const nodes: T[] = [];
  for (const { fileName, fullPath } of files) {
    let raw: string;
    try { raw = readFileSync(fullPath, "utf8"); } catch { continue; }
    const node = extract(fileName, raw);
    if (node) nodes.push(node);
  }
  return nodes;
}

function readRoadmapCache(cachePath: string): RoadmapCachePayload | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(cachePath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const obj = parsed as Partial<RoadmapCachePayload>;
    if (obj.version !== CACHE_VERSION || typeof obj.roadmapRoot !== "string" ||
        !obj.folders || typeof obj.folders !== "object" || Array.isArray(obj.folders)) return null;
    const folders: Record<string, RoadmapNode[]> = {};
    for (const [folder, rows] of Object.entries(obj.folders)) {
      if (!Array.isArray(rows)) continue;
      const validRows: RoadmapNode[] = [];
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const r = row as Partial<RoadmapNode>;
        if (typeof r.slug !== "string" || typeof r.heading !== "string" ||
            !Array.isArray(r.videoIds) || !Array.isArray(r.playlistIds)) continue;
        const videoIds = r.videoIds.filter((id): id is string => typeof id === "string" && /^[\w-]{11}$/.test(id));
        const playlistIds = r.playlistIds.filter((id): id is string => typeof id === "string" && PLAYLIST_ID_PATTERN.test(id));
        if (videoIds.length || playlistIds.length) validRows.push({ slug: r.slug, heading: r.heading, videoIds, playlistIds });
      }
      folders[folder] = validRows;
    }
    return { version: CACHE_VERSION, roadmapRoot: obj.roadmapRoot, folders };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "EPERM" || code === "EACCES" || error instanceof SyntaxError) return null;
    throw error;
  }
}

function writeRoadmapCache(cachePath: string, payload: RoadmapCachePayload | RoadmapReadingCachePayload) {
  mkdirSync(dirname(cachePath), { recursive: true, mode: 0o700 });
  const temp = cachePath + "." + process.pid + ".tmp";
  writeFileSync(temp, JSON.stringify(payload), { mode: 0o600 });
  renameSync(temp, cachePath);
}

function containsPhrase(haystack: string, phrase: string) {
  if (phrase.length < 3) return false;
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?:^| )" + escaped + "(?:$| )").test(haystack);
}

interface MatchContext {
  cleanTitlePhrase: string;
  bulletsPhrases: string[];
  titleSet: Set<string>;
  bulletTokenSets: Set<string>[];
  allBulletTokens: Set<string>;
  moduleSet: Set<string>;
  isCLesson: boolean;
}

function buildMatchContext(request: ClassSourcingRequest): MatchContext {
  const rawTitle = request.title.replace(/^(?:(?:class|day|week|lesson|session)\s*[\d.-]+|conceptual deep dive)\s*[:-]?\s*/i, "");
  const bullets = request.topicBullets ?? [];
  const bulletTokenSets = bullets.map(b => new Set(distinctiveTokens(b)));
  return {
    cleanTitlePhrase: normalizePhrase(rawTitle),
    bulletsPhrases: bullets.map(normalizePhrase),
    titleSet: new Set(distinctiveTokens(rawTitle)),
    bulletTokenSets,
    allBulletTokens: new Set(bulletTokenSets.flatMap(s => [...s])),
    moduleSet: new Set(distinctiveTokens(request.moduleTitle ?? "")),
    isCLesson: request.courseCode === "PL-CSF-101" &&
      /\bc\s+programming\b/i.test([request.moduleTitle, request.title].join(" ")) &&
      !/\bc\+\+/i.test([request.moduleTitle, request.title].join(" ")),
  };
}

function scoreNodeRelevance(node: { slug: string; heading: string }, ctx: MatchContext, folderBonus: number): number {
  const headingPhrase = normalizePhrase(node.heading);
  const slugPhrase = normalizePhrase(node.slug.replace(/-/g, " "));
  const titlePhraseHit = containsPhrase(ctx.cleanTitlePhrase, headingPhrase) ||
    (slugPhrase !== headingPhrase && containsPhrase(ctx.cleanTitlePhrase, slugPhrase));
  const bulletPhraseHits = ctx.bulletsPhrases.filter(bp =>
    containsPhrase(bp, headingPhrase) || (slugPhrase !== headingPhrase && containsPhrase(bp, slugPhrase)),
  ).length;

  const nodeTokens = distinctiveTokens(node.heading + " " + node.slug.replace(/-/g, " "));
  const titleHits = nodeTokens.filter(t => ctx.titleSet.has(t)).length;
  const bulletHits = nodeTokens.filter(t => ctx.allBulletTokens.has(t)).length;
  const matchedBulletCount = ctx.bulletTokenSets.filter(set => nodeTokens.some(t => set.has(t))).length;
  const moduleHits = (titleHits > 0 || bulletHits > 0 || titlePhraseHit || bulletPhraseHits > 0)
    ? nodeTokens.filter(t => ctx.moduleSet.has(t)).length : 0;

  const hasStrongMatch = titlePhraseHit || bulletPhraseHits > 0 || titleHits >= 1 ||
    (nodeTokens.length === 1 && matchedBulletCount >= 1) || bulletHits >= 2 || matchedBulletCount >= 2;
  if (!hasStrongMatch) return 0;

  return (titlePhraseHit ? 14 : 0) + bulletPhraseHits * 9 + titleHits * 5 +
    bulletHits * 3 + matchedBulletCount * 2 + moduleHits + folderBonus;
}

export function matchRoadmapNodes(request: ClassSourcingRequest, folderEntries: Array<{ folder: string; nodes: RoadmapNode[] }>): RoadmapCandidates {
  const ctx = buildMatchContext(request);
  const ranked: Array<{ node: RoadmapNode; score: number }> = [];
  for (const [folderIndex, { folder, nodes }] of folderEntries.entries()) {
    if (ctx.isCLesson && folder === "cpp") continue;
    const folderBonus = (folderEntries.length - folderIndex) * 0.25;
    for (const node of nodes) {
      const score = scoreNodeRelevance(node, ctx, folderBonus);
      if (score > 0) ranked.push({ node, score });
    }
  }

  ranked.sort((a, b) => b.score - a.score || b.node.videoIds.length - a.node.videoIds.length);
  const videoIds: string[] = [];
  const seenVideos = new Set<string>();
  const playlistIds: string[] = [];
  const seenPlaylists = new Set<string>();
  for (const { node } of ranked.slice(0, 20)) {
    for (const id of node.videoIds) {
      if (!seenVideos.has(id) && videoIds.length < 45) {
        seenVideos.add(id);
        videoIds.push(id);
      }
    }
    for (const pid of node.playlistIds) {
      if (!RETIRED_PLAYLISTS.has(pid) && !seenPlaylists.has(pid) && playlistIds.length < 3) {
        seenPlaylists.add(pid);
        playlistIds.push(pid);
      }
    }
  }
  return { videoIds, playlistIds };
}

function readRoadmapReadingCache(cachePath: string): RoadmapReadingCachePayload | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(cachePath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const obj = parsed as Partial<RoadmapReadingCachePayload>;
    if (obj.version !== CACHE_VERSION || typeof obj.roadmapRoot !== "string" ||
        !obj.folders || typeof obj.folders !== "object" || Array.isArray(obj.folders)) return null;
    const folders: Record<string, RoadmapReadingNode[]> = {};
    for (const [folder, rows] of Object.entries(obj.folders)) {
      if (!Array.isArray(rows)) continue;
      const validRows: RoadmapReadingNode[] = [];
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const r = row as Partial<RoadmapReadingNode>;
        if (typeof r.slug !== "string" || typeof r.heading !== "string" || !Array.isArray(r.links)) continue;
        const links = r.links.filter((l): l is RoadmapReadingLink =>
          !!l && typeof l.title === "string" && typeof l.url === "string" && isValidReadingUrl(l.url)
          && typeof l.source === "string" && (l.type === "blog" || l.type === "docs" || l.type === "guide"));
        if (links.length) validRows.push({ slug: r.slug, heading: r.heading, links });
      }
      folders[folder] = validRows;
    }
    return { version: CACHE_VERSION, roadmapRoot: obj.roadmapRoot, folders };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "EPERM" || code === "EACCES" || error instanceof SyntaxError) return null;
    throw error;
  }
}

export function createRoadmapReadingIndex(directory: string, roadmapDir?: string): RoadmapReadingIndex {
  const readingCachePath = join(directory, "roadmap-reading-cache.json");
  const videoCachePath = join(directory, "roadmap-cache.json");
  let trimmedDir = roadmapDir?.trim() ?? "";
  const priorReading = readRoadmapReadingCache(readingCachePath);
  if (!trimmedDir) {
    if (priorReading?.roadmapRoot && existsSync(priorReading.roadmapRoot)) trimmedDir = priorReading.roadmapRoot;
    else {
      const priorVideo = readRoadmapCache(videoCachePath);
      if (priorVideo?.roadmapRoot && existsSync(priorVideo.roadmapRoot)) trimmedDir = priorVideo.roadmapRoot;
    }
  }
  const root = trimmedDir ? resolveRoadmapsRoot(trimmedDir) : null;
  if (roadmapDir?.trim() && !root) throw Error("Roadmap directory not found");

  const allFolders = [...new Set(Object.values(COURSE_ROADMAP_FOLDERS).flat())];
  let cacheHit = false;
  let folders: Record<string, RoadmapReadingNode[]> = {};

  if (root) {
    if (priorReading && priorReading.roadmapRoot === root && allFolders.every(f => Object.hasOwn(priorReading.folders, f))) {
      folders = priorReading.folders;
      cacheHit = true;
    } else {
      const nextFolders: Record<string, RoadmapReadingNode[]> = priorReading?.roadmapRoot === root
        ? { ...priorReading.folders } : {};
      for (const folder of allFolders) {
        if (!Object.hasOwn(nextFolders, folder)) {
          nextFolders[folder] = scanFolderWith(root, folder, extractRoadmapReadingNode);
        }
      }
      folders = nextFolders;
      writeRoadmapCache(readingCachePath, { version: CACHE_VERSION, roadmapRoot: root, folders });
    }
  } else if (priorReading && Object.keys(priorReading.folders).length > 0) {
    folders = priorReading.folders;
    cacheHit = true;
  }

  const configured = !!(root || cacheHit);
  const nodesIndexed = Object.values(folders).reduce((sum, list) => sum + list.length, 0);
  const stats = { nodesIndexed, cacheHit, roadmapRequests: 0 };

  return {
    configured,
    stats,
    match(request: ClassSourcingRequest): ReadingResource[] {
      if (!configured) return [];
      const mapped = COURSE_ROADMAP_FOLDERS[request.courseCode ?? ""];
      if (!mapped?.length) return [];
      stats.roadmapRequests++;
      const ctx = buildMatchContext(request);
      const ranked: Array<{ node: RoadmapReadingNode; score: number }> = [];
      for (const [folderIndex, folder] of mapped.entries()) {
        if (ctx.isCLesson && folder === "cpp") continue;
        const folderBonus = (mapped.length - folderIndex) * 0.25;
        for (const node of folders[folder] ?? []) {
          const score = scoreNodeRelevance(node, ctx, folderBonus);
          if (score > 0) ranked.push({ node, score });
        }
      }
      ranked.sort((a, b) => b.score - a.score || b.node.links.length - a.node.links.length);
      const out: ReadingResource[] = [];
      const seen = new Set<string>();
      for (const { node } of ranked.slice(0, 12)) {
        for (const link of node.links) {
          const key = link.url.replace(/\/+$/, "").toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            title: link.title,
            url: link.url,
            source: link.source,
            type: link.type,
            summary: `Curated reference covering ${node.heading.toLowerCase()} from ${link.source}.`,
          });
          if (out.length >= 6) return out;
        }
      }
      return out;
    },
  };
}

export function createRoadmapSource(directory: string, roadmapDir?: string): RoadmapSource {
  const cachePath = join(directory, "roadmap-cache.json");
  const trimmedDir = roadmapDir?.trim() ?? "";
  let root: string | null = null;
  if (trimmedDir) {
    root = resolveRoadmapsRoot(trimmedDir);
    if (!root) throw Error("Roadmap directory not found");
  }

  const allFolders = [...new Set(Object.values(COURSE_ROADMAP_FOLDERS).flat())];
  const prior = readRoadmapCache(cachePath);
  let cacheHit = false;
  let folders: Record<string, RoadmapNode[]> = {};

  if (root) {
    if (prior && prior.roadmapRoot === root && allFolders.every(f => Object.hasOwn(prior.folders, f))) {
      folders = prior.folders;
      cacheHit = true;
    } else {
      const nextFolders: Record<string, RoadmapNode[]> = prior?.roadmapRoot === root ? { ...prior.folders } : {};
      for (const folder of allFolders) {
        if (!Object.hasOwn(nextFolders, folder)) nextFolders[folder] = scanRoadmapFolder(root, folder);
      }
      folders = nextFolders;
      writeRoadmapCache(cachePath, { version: CACHE_VERSION, roadmapRoot: root, folders });
    }
  } else if (prior && Object.keys(prior.folders).length > 0) {
    folders = prior.folders;
    cacheHit = true;
  }

  const configured = !!(root || cacheHit);
  const nodesIndexed = Object.values(folders).reduce((sum, list) => sum + list.length, 0);
  const stats = { nodesIndexed, cacheHit, roadmapRequests: 0 };

  return {
    configured,
    stats,
    match(request: ClassSourcingRequest): RoadmapCandidates {
      if (!configured) return { videoIds: [], playlistIds: [] };
      const mapped = COURSE_ROADMAP_FOLDERS[request.courseCode ?? ""];
      if (!mapped?.length) return { videoIds: [], playlistIds: [] };
      stats.roadmapRequests++;
      const entries = mapped.map(folder => ({ folder, nodes: folders[folder] ?? [] })).filter(e => e.nodes.length > 0);
      if (!entries.length) return { videoIds: [], playlistIds: [] };
      return matchRoadmapNodes(request, entries);
    },
  };
}
