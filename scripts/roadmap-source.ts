import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ClassSourcingRequest } from "../src/server/youtube-sourcer";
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

const CACHE_VERSION = 1;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com"]);
const PLAYLIST_ID_PATTERN = /^[\w-]{10,80}$/;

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
  const slug = fileName.replace(/@[^.]+(?=\.md$)/, "").replace(/\.md$/i, "").trim();
  const headingMatch = /^\s*#{1,3}\s+(.+)$/m.exec(markdown);
  const rawHeading = (headingMatch?.[1] ?? slug.replace(/[-_]+/g, " "))
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "")
    .trim();
  const heading = rawHeading || slug.replace(/[-_]+/g, " ");
  return { slug, heading, videoIds: [...videoIds], playlistIds: [...playlistIds] };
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
  const folderDir = join(root, folder);
  const contentDir = join(folderDir, "content");
  const files = existsSync(contentDir) ? walkMarkdownFiles(contentDir) : walkMarkdownFiles(folderDir);
  const nodes: RoadmapNode[] = [];
  for (const { fileName, fullPath } of files) {
    let raw: string;
    try { raw = readFileSync(fullPath, "utf8"); } catch { continue; }
    const node = extractRoadmapNode(fileName, raw);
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
    if ((error as NodeJS.ErrnoException).code === "ENOENT" || error instanceof SyntaxError) return null;
    throw error;
  }
}

function writeRoadmapCache(cachePath: string, payload: RoadmapCachePayload) {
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

export function matchRoadmapNodes(request: ClassSourcingRequest, folderEntries: Array<{ folder: string; nodes: RoadmapNode[] }>): RoadmapCandidates {
  const rawTitle = request.title.replace(/^(?:(?:class|day|week|lesson|session)\s*[\d.-]+|conceptual deep dive)\s*[:-]?\s*/i, "");
  const cleanTitlePhrase = normalizePhrase(rawTitle);
  const bullets = request.topicBullets ?? [];
  const bulletsPhrases = bullets.map(normalizePhrase);
  const titleSet = new Set(distinctiveTokens(rawTitle));
  const bulletTokenSets = bullets.map(b => new Set(distinctiveTokens(b)));
  const allBulletTokens = new Set(bulletTokenSets.flatMap(s => [...s]));
  const moduleSet = new Set(distinctiveTokens(request.moduleTitle ?? ""));

  const isCLesson = request.courseCode === "PL-CSF-101" &&
    /\bc\s+programming\b/i.test([request.moduleTitle, request.title].join(" ")) &&
    !/\bc\+\+/i.test([request.moduleTitle, request.title].join(" "));

  const ranked: Array<{ node: RoadmapNode; score: number }> = [];
  for (const [folderIndex, { folder, nodes }] of folderEntries.entries()) {
    if (isCLesson && folder === "cpp") continue;
    const folderBonus = (folderEntries.length - folderIndex) * 0.25;
    for (const node of nodes) {
      const headingPhrase = normalizePhrase(node.heading);
      const slugPhrase = normalizePhrase(node.slug.replace(/-/g, " "));
      const titlePhraseHit = containsPhrase(cleanTitlePhrase, headingPhrase) ||
        (slugPhrase !== headingPhrase && containsPhrase(cleanTitlePhrase, slugPhrase));
      const bulletPhraseHits = bulletsPhrases.filter(bp =>
        containsPhrase(bp, headingPhrase) || (slugPhrase !== headingPhrase && containsPhrase(bp, slugPhrase))
      ).length;

      const nodeTokens = distinctiveTokens(node.heading + " " + node.slug.replace(/-/g, " "));
      const titleHits = nodeTokens.filter(t => titleSet.has(t)).length;
      const bulletHits = nodeTokens.filter(t => allBulletTokens.has(t)).length;
      const matchedBulletCount = bulletTokenSets.filter(set => nodeTokens.some(t => set.has(t))).length;
      const moduleHits = (titleHits > 0 || bulletHits > 0 || titlePhraseHit || bulletPhraseHits > 0)
        ? nodeTokens.filter(t => moduleSet.has(t)).length : 0;

      const hasStrongMatch = titlePhraseHit || bulletPhraseHits > 0 || titleHits >= 1 ||
        (nodeTokens.length === 1 && matchedBulletCount >= 1) || bulletHits >= 2 || matchedBulletCount >= 2;
      if (!hasStrongMatch) continue;

      const score = (titlePhraseHit ? 14 : 0) + bulletPhraseHits * 9 + titleHits * 5 +
        bulletHits * 3 + matchedBulletCount * 2 + moduleHits + folderBonus;
      ranked.push({ node, score });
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
      if (!seenPlaylists.has(pid) && playlistIds.length < 3) {
        seenPlaylists.add(pid);
        playlistIds.push(pid);
      }
    }
  }
  return { videoIds, playlistIds };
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
