import { searchVideos, videoDetails, type RawVideo } from "./youtube-api";
import { isBlockedMatch } from "./blocked-matches";
import { hasVerifiedVideo, isWithinEducationalDuration, MAX_CLASS_VIDEO_COUNT } from "./video-verification";

const languages = { en: "English", hi: "Hindi", bn: "Bangla" } as const;
type Pool = keyof typeof languages;
export interface ClassSourcingRequest {
  title: string;
  courseTitle?: string;
  courseCode?: string;
  moduleTitle?: string;
  topicBullets?: string[];
  objectives?: string[];
  prerequisites?: string[];
  difficulty?: string;
  requiredLanguage?: string;
  targetDurationMinutes?: number;
  conceptual?: boolean;
  excludeVideoIds?: string[];
  /** Position on the course's basic-to-advanced path. Unset requests are scored without a difficulty tier. */
  stage?: "foundation" | "advanced";
  missionTitle?: string;
}
export interface VideoMetadata {
  videoId: string; title: string; durationSeconds: number; description: string;
  channelId?: string; channelTitle?: string; publishedAt?: string; thumbnail?: string;
  defaultAudioLanguage?: string; defaultLanguage?: string; captions?: boolean;
  regionRestriction?: { blocked?: string[]; allowed?: string[] };
  /** Set when the language comes from the curated playlist because YouTube has no audio tag for the video. */
  declaredLanguage?: { playlistId: string; agreed: number; tagged: number };
  language: string; languageConfirmed: boolean; embeddable: boolean; privacyStatus: string;
  available: boolean; verifiedAt: string; coverage: number; score: number;
}
export interface ReviewEvidence {
  matchedBullets: number[];
  focus: boolean;
  episode?: { playlistId: string; position: number };
}
export interface ReviewPass {
  audio?: "bn" | "en";
  minBullets?: number;
  match(detail: VideoMetadata): ReviewEvidence | null;
}
type Candidate = VideoMetadata & { matchedBullets: number[]; estimated: true; evidence: Record<string,number>;
  focus?: boolean; episode?: ReviewEvidence["episode"] };
export type FallbackSuggestion = VideoMetadata & { youtubeVideoId: string };
export interface VideoAuditResult {
  videoId: string; available: boolean; detail?: VideoMetadata;
  reason?: "not_found" | "private" | "not_embeddable" | "api_unavailable" | "unprocessed" | "restricted";
}
export function parseIsoDuration(duration: string) {
  const parts = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!parts) return 0;
  return parts.slice(1).reduce((seconds, n, i) => seconds + Number(n || 0) * [86400,3600,60,1][i], 0);
}
export function languageCode(value?: string): Pool | undefined {
  if (/^(en\b|english)/i.test(value ?? "")) return "en";
  if (/^(bn\b|bangla|bengali)/i.test(value ?? "")) return "bn";
  if (/^(hi\b|hindi)/i.test(value ?? "")) return "hi";
}
/** Language named or written in a title. */
export function titleLanguage(title: string): Pool | undefined {
  return /বাংলা|[\u0980-\u09FF]|bangla|bengali/i.test(title) ? "bn" :
    /हिन्दी|[\u0900-\u097F]|hindi/i.test(title) ? "hi" : /\benglish\b/i.test(title) ? "en" : undefined;
}
export function describeVideo(item: RawVideo): VideoAuditResult {
  const { id: videoId, snippet, status, contentDetails } = item;
  const durationSeconds = parseIsoDuration(contentDetails?.duration ?? "");
  if (typeof snippet?.title !== "string" || !snippet.title.trim() || !Number.isSafeInteger(durationSeconds) ||
      durationSeconds <= 0 || !status?.privacyStatus || typeof status.embeddable !== "boolean") {
    return { videoId, available: false, reason: "api_unavailable" };
  }
  const audio = languageCode(snippet.defaultAudioLanguage);
  const hint = titleLanguage(snippet.title);
  const inferred = audio ?? (!snippet.defaultAudioLanguage ? hint ?? languageCode(snippet.defaultLanguage) : undefined);
  const restriction = contentDetails?.regionRestriction;
  const reason = status.privacyStatus !== "public" ? "private" : !status.embeddable ? "not_embeddable" :
    status.uploadStatus && status.uploadStatus !== "processed" ? "unprocessed" :
    restriction?.allowed?.length === 0 ? "restricted" : undefined;
  const detail: VideoMetadata = {
    videoId, title: snippet.title, durationSeconds, channelId: snippet.channelId, channelTitle: snippet.channelTitle,
    description: snippet.description ?? "", publishedAt: snippet.publishedAt,
    thumbnail: (snippet.thumbnails?.high ?? snippet.thumbnails?.default)?.url,
    defaultLanguage: snippet.defaultLanguage, defaultAudioLanguage: snippet.defaultAudioLanguage,
    captions: contentDetails?.caption === undefined ? undefined : contentDetails.caption === "true",
    language: inferred ? languages[inferred] : "Unknown",
    languageConfirmed: !!audio && (!hint || hint === audio),
    regionRestriction: restriction, privacyStatus: status.privacyStatus, embeddable: status.embeddable,
    available: !reason, verifiedAt: new Date().toISOString(), coverage: 0, score: 0,
  };
  return { videoId, available: !reason, reason, detail };
}

export async function auditYouTubeVideos(ids: string[]) {
  const checks = new Map<string, VideoAuditResult>();
  try {
    const items = await videoDetails(ids, true);
    for (const row of items) checks.set(row.id, describeVideo(row));
    for (const videoId of ids) if (!checks.has(videoId)) checks.set(videoId, { videoId, available: false, reason: "not_found" });
  } catch {
    for (const videoId of ids) checks.set(videoId, { videoId, available: false, reason: "api_unavailable" });
  }
  return checks;
}
export async function verifyVideo(id: string): Promise<VideoMetadata | null> {
  const check = (await auditYouTubeVideos([id])).get(id);
  return check?.available && check.detail ? check.detail : null;
}

const stop = new Set("a an and or it for from in into how why with the this that what to learn learning your use using course class day basic introduction video guide lecture module example examples full practice language lessons lesson through understanding বাংলা থেকে এবং ব্যবহার অনুশীলন ভাষা শিক্ষা পরিচিতি".split(" "));
function words(value: string) {
  const raw = value.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}#+]+/gu) ?? [];
  return [...new Set(raw.filter(w => !stop.has(w) && !/^\d+$/.test(w)).map(w => w.replace(/([a-z]{3,})s$/, "$1")))];
}
export { words as topicWords };
function target(request: ClassSourcingRequest) {
  const subject = (request.courseCode ?? "") + " " + (request.courseTitle ?? "");
  if (/PL-TUR-|turkish|তুর্কি/i.test(subject)) return { name: "Turkish তুর্কি", pattern: /turkish|türkçe|তুর্কি|তুর্কী/i };
  if (/PL-CHN-|chinese|mandarin|চাইনিজ|মান্দারিন/i.test(subject)) return { name: "Chinese চাইনিজ", pattern: /chinese|mandarin|চীনা|চাইনিজ|মান্দারিন|hsk/i };
  if (/PL-ARA-|arabic|আরবি/i.test(subject)) return { name: "Arabic আরবি", pattern: /arabic|আরবি|আরবী/i };
}
function subjectTerms(request: ClassSourcingRequest) {
  if (request.courseCode === "PL-DEMO-101") return "SQL";
  return target(request)?.name ?? (request.courseTitle || "").replace(/\b(complete|bootcamp|mastery|course|full|track)\b/gi,"").trim().split(/[,:(]/)[0].split(/\s+/).slice(0,4).join(" ");
}

export function buildSearchQuery(request: ClassSourcingRequest, pool: Pool) {
  const title = request.title.replace(/^(class|day|week|lesson|session)\s*[\d.-]+\s*[:-]?\s*/i, "");
  const subject = subjectTerms(request);
  if (target(request)) {
    // These lesson titles already contain the target-language term and the exact exercise.
    // Repeated boilerplate from the generated Bangla objectives eliminates useful results.
    return [subject, title.slice(0, 120), "বাংলায়"].join(" ");
  }
  const terms = new Set<string>();
  const skip = new Set(words(subject));
  function include(text: string | undefined, count: number) {
    if (!text) return;
    for (const word of words(text)) {
      if (skip.has(word) || terms.has(word)) continue;
      terms.add(word);
      if (--count === 0) break;
    }
  }
  include(title, 4);
  for (const bullet of request.topicBullets?.slice(0, 3) ?? []) include(bullet, 1);
  include(request.moduleTitle, 1);
  include(request.objectives?.[0], 1);
  include(request.prerequisites?.[0], 1);
  const format = "lecture";
  const context = [subject, ...terms].join(" ").trim().slice(0,170);
  return [context, request.difficulty?.slice(0,25), format, languages[pool]].filter(Boolean).join(" ");
}

const beginner = /\b(?:beginners?|basics?|fundamentals?|foundations?|intro(?:duction|ductory)?|getting started|from scratch|step[- ]by[- ]step|zero to|for dummies|no experience)\b|শুরু থেকে|নতুনদের|বেসিক|প্রাথমিক|शुरुआत|बेसिक|शुरू से/i;
const beginnerOnly = /\b(?:(?:absolute|complete|total) beginners?|(?:for|to) beginners?|beginner'?s? (?:guide|tutorial|course)|for dummies|no experience)\b|একদম শুরু থেকে|নতুনদের জন্য/i;
const advancedCue = /\b(?:advanced|expert|internals|at scale)\b|অ্যাডভান্সড|एडवांस/i;
const deeper = /\b(?:advanced|intermediate|architect(?:ure|ing|ural)|internals?|deep dive|in[- ]depth|production|at scale|scalab\w+|system design|optimi[sz]\w+|case stud(?:y|ies)|masterclass|graduate|seminar)\b|অ্যাডভান্সড|एडवांस/i;
const conferenceTalk = /\b(?:keynote|conference|summit|meetup|(?:tech|lightning|conference) talk|re:invent|kubecon|pycon|pydata|jsconf|devoxx|goto 20\d\d|ndc \w+ 20\d\d|strange loop)\b/i;
const recap = /\b(?:crash course|crash recap|recap|quick revision|revision|one[- ]shot|cheat ?sheet|in (?:under )?\d+ (?:min(?:ute)?s?|seconds))\b/i;
const university = /MIT OpenCourseWare|Stanford|Harvard|CS50|Berkeley|Carnegie Mellon|Princeton|NPTEL|\bIIT\b|\buniversity\b/i;
/** Basic-to-advanced fit. A lesson that names a level itself is never penalized for matching it. */
export function difficultyFit(title: string, channel: string, request: ClassSourcingRequest) {
  if (!request.stage) return 0;
  const context = [request.title, request.moduleTitle, request.missionTitle].join(" ");
  if (request.stage === "foundation") {
    return (beginner.test(title) ? 12 : 0)
      - (conferenceTalk.test(title) || recap.test(title) && !recap.test(context) ||
        advancedCue.test(title) && !advancedCue.test(context) ? 18 : 0);
  }
  const intro = beginnerOnly.test(title) && !beginner.test(context);
  return (!intro && (deeper.test(title) || university.test(channel)) ? 12 : 0) - (intro ? 18 : 0);
}

export function scoreVideo(detail: VideoMetadata, request: ClassSourcingRequest, review?: ReviewPass): Candidate | null {
  if (!detail.available || !isWithinEducationalDuration(detail.durationSeconds)) return null;
  if (isBlockedMatch(request.courseCode, request.title, detail.videoId)) return null;
  const subject = target(request);
  const fallback = review?.audio === "en" && /^PL-(ARA|CHN|TUR)-101$/.test(request.courseCode ?? "");
  const required = subject ? (fallback ? "en" : "bn") : languageCode(request.requiredLanguage);
  const lang = languageCode(detail.language);
  if (required && lang !== required || !lang && detail.defaultAudioLanguage) return null;
  if (review && (!detail.languageConfirmed || detail.regionRestriction || detail.durationSeconds < 150 ||
      /#shorts?\b|\b(?:youtube shorts|tiktok|clickbait|prank|reaction video|gone viral|giveaway|guaranteed|no clickbait|earn money|get rich|you won't believe|watch till the end|secret trick|overnight|in one day|admission open|enroll now|course fee)\b|মাত্র \d+ দিনে|রাতারাতি|ভর্তি চলছে|ভর্তি হতে|কোর্স ফি|😱/i.test(detail.title))) return null;
  if (/interview questions|technical mcqs|job interview|mock test/i.test(detail.title) &&
      !/interview|mock test/i.test(request.title)) return null;
  if (/\bexcel\b/i.test(request.title) && (!/\bexcel\b/i.test(detail.title) ||
      (/\bdata mining\b/i.test(detail.title) && !/\bdata mining\b/i.test(request.title)))) return null;
  const lessonScope = [request.title, ...request.topicBullets ?? []].join(" ");
  if (/\b(?:typescript|javascript|js|python|next\.?js|react|node\.?js|express|fastapi)\b/i.test(request.title)) {
    const otherStacks = /\b(?:C#|\.NET|ASP\.NET|PHP|Laravel|Java(?!Script)|Rust|Golang|MySQL|Spring Boot)\b/i;
    if (otherStacks.test(detail.title) && !otherStacks.test(lessonScope)) return null;
    for (const stack of [/\b(?:Python|FastAPI|Django|Flask|CS50P)\b/i, /\b(?:JavaScript|JS|TypeScript|Node\.?js|Next\.?js|React)\b/i]) {
      if (stack.test(detail.title) && !stack.test(lessonScope)) return null;
    }
  }
  if (request.courseCode === "PL-CSF-101") {
    const context = [request.moduleTitle, request.title].join(" ");
    const unrelated = /\b(?:python|numpy|pandas|javascript|java|golang|rust)\b|\bC#/i;
    if (unrelated.test(detail.title) && !unrelated.test(request.title)) return null;
    if (/\bC programming\b/i.test(context) && /\bC\+\+|\bSTL\b/i.test(detail.title)) return null;
    if (/\bC\+\+/i.test(context) && /\bC programming\b/i.test(detail.title) && !/\bC\+\+/i.test(detail.title)) return null;
    // Generic array, string and C++ mentions in a channel description often match unrelated topics.
    const syllabus = [request.title, ...request.topicBullets ?? []].join(" ");
    for (const topic of [/\b(?:2D|matrix|matrices)\b/i, /\bbinary[ _-]search\b/i, /\bpassword\b/i]) {
      if (topic.test(detail.title) && !topic.test(syllabus)) return null;
    }
  }
  const aligned = review?.match(detail);
  if (review && !aligned) return null;
  if (subject && !subject.pattern.test(detail.title + " " + detail.channelTitle) && !aligned?.episode) return null;
  const haystack = new Set(words(detail.title + " " + detail.description.slice(0,3000)));
  const bullets = request.topicBullets?.length ? request.topicBullets : [request.title];
  const matchedBullets = aligned?.matchedBullets ?? bullets.flatMap((bullet, index) => {
    const tokens = words(bullet);
    const hits = tokens.filter(token => haystack.has(token));
    return tokens.length && hits.length >= Math.min(4, Math.ceil(tokens.length * 0.55)) ? [index] : [];
  });
  const coverage = matchedBullets.length / bullets.length;
  if (!coverage) return null;
  const titleWords = new Set(words(detail.title));
  const relevant = words([request.title, ...bullets].join(" "));
  if (!aligned && !relevant.some(token => titleWords.has(token))) return null;
  const trusted = /MIT OpenCourseWare|Stanford|Harvard|CS50|UC Berkeley|Carnegie Mellon|Princeton|NPTEL|Khan Academy|10 Minute School|Gate Smashers|freeCodeCamp|Anisul Islam|Learn with Sumit|Programming Hero|CodeWithHarry|Apna College|3Blue1Brown|StatQuest/i.test(detail.channelTitle ?? "");
  const age = detail.publishedAt ? Math.max(0, (Date.now() - Date.parse(detail.publishedAt)) / 31557600000) : 10;
  const clarityDuration = detail.durationSeconds >= 900 && detail.durationSeconds <= 4500 ? 12
    : detail.durationSeconds <= 10800 ? 9
    : 7;
  const evidence = {
    coverage: 45 * coverage,
    educational: (detail.captions ? 4 : 0) + (/\d{1,2}:\d{2}/.test(detail.description) ? 6 : 0) +
      (/lecture|tutorial|lesson|course|class|example|education|ব্যবহার|শিক্ষা|ক্লাস|पाठ/i.test(detail.title) ? 10 : 0),
    credibility: trusted ? 15 : /university|academy|school|education/i.test(detail.channelTitle ?? "") ? 8 : 0,
    duration: clarityDuration,
    freshness: 10 * Math.max(0, 1 - age / 12), language: detail.languageConfirmed ? 10 : lang ? 5 : 0,
    ...(request.stage ? { tier: difficultyFit(detail.title, detail.channelTitle ?? "", request) } : {}),
  };
  return { ...detail, ...aligned, coverage, score: displayScore(evidence), matchedBullets, estimated:true, evidence };
}
/** Ranking uses the raw total. The stored score is shown as "/100", so it is clamped. */
function weight(evidence: Record<string,number>) { return Math.round(Object.values(evidence).reduce((a,b) => a + b, 0)); }
function displayScore(evidence: Record<string,number>) { return Math.max(0, Math.min(100, weight(evidence))); }

function covered(list: Candidate[]) { return new Set(list.flatMap(v => v.matchedBullets)); }
function rank(list: Candidate[]) {
  // Tier fit counts beyond the plain score so that a mismatched level can lose to one fewer matched bullet.
  return covered(list).size * 100 + list.reduce((s,v) => s + weight(v.evidence) + 4 * (v.evidence.tier ?? 0), 0) / list.length
    - (list.length - 1) * 5;
}
/** Topic-discussion-first selection: pick 1-2 crisp, high-signal videos covering the topic bullets. */
function assemble(pool: Candidate[], total: number, needed: number, sequential = false, allowRepeatBullet = false) {
  if (sequential) {
    // Only contiguous, individually aligned episodes from one verified series may repeat a topic.
    const runs: Candidate[][] = [];
    const series = pool.filter(v => v.episode).sort((a,b) => a.episode!.position - b.episode!.position);
    for (const first of series) {
      if (first.focus !== false && covered([first]).size >= needed) runs.push([first]);
      const next = series.find(v => v.episode!.playlistId === first.episode!.playlistId &&
        v.episode!.position === first.episode!.position + 1);
      if (next && (first.focus || next.focus) && covered([first, next]).size >= needed) runs.push([first, next]);
    }
    if (runs.length) {
      return runs.sort((a,b) =>
        covered(b).size - covered(a).size
        || b.length - a.length
        || (a[0].episode!.position - b[0].episode!.position)
        || (rank(b) - rank(a))
      )[0];
    }
  }
  const completeSingle = pool.find(v => v.focus !== false && v.matchedBullets.length >= total && (v.evidence.tier ?? 0) >= 0);
  if (completeSingle) return [completeSingle];
  const options: Candidate[][] = [];
  for (const v of pool.slice(0, 32)) {
    if (v.focus !== false && v.matchedBullets.length >= needed) options.push([v]);
  }
  if (MAX_CLASS_VIDEO_COUNT >= 2) {
    const shortlist = pool.slice(0, 32);
    for (let i = 0; i < shortlist.length; i++) {
      const a = shortlist[i];
      const before = covered([a]);
      for (let j = i + 1; j < shortlist.length; j++) {
        const b = shortlist[j];
        if (a.focus === false && b.focus === false) continue;
        const addsCoverage = b.matchedBullets.some(idx => !before.has(idx));
        if (!addsCoverage && !(allowRepeatBullet && before.size >= needed)) continue;
        const pair = [a, b];
        if (covered(pair).size >= needed) options.push(pair);
      }
    }
  }
  return (options.sort((a,b) => rank(b) - rank(a))[0] ?? [])
    .sort((a,b) => (a.matchedBullets[0] ?? 0) - (b.matchedBullets[0] ?? 0));
}

/** Playlists often list the newest part first. The numbers in the titles decide which of two parts plays first. */
function playOrder(list: Candidate[]) {
  const [first, second] = list;
  if (!second || !first.episode || first.episode.playlistId !== second.episode?.playlistId) return list;
  const [a, b] = [first, second].map(({ title }) => [...title.replace(/[০-৯]/g, digit => String("০১২৩৪৫৬৭৮৯".indexOf(digit)))
    .matchAll(/(?:lesson|class|episode|part|পর্ব|ক্লাস|পার্ট)\s*[-:#]?\s*(\d{1,3})/gi)].map(match => Number(match[1])));
  const at = a.findIndex((n, i) => n !== b[i]);
  return a.length === b.length && at >= 0 && a[at] > b[at] ? [second, first] : list;
}

export function searchPools(request: ClassSourcingRequest): Pool[] {
  const required = target(request) ? "bn" : languageCode(request.requiredLanguage);
  return required ? [required] : ["en","hi","bn"];
}

export async function sourceClassVideos(request: ClassSourcingRequest) {
  const ids = new Set<string>();
  for (const pool of searchPools(request)) for (const id of await searchVideos(buildSearchQuery(request,pool),pool)) ids.add(id);
  for (const id of request.excludeVideoIds ?? []) ids.delete(id);
  const details = (await videoDetails([...ids])).map(describeVideo);
  return selectClassVideos(request, details, ids.size);
}

/**
 * Both discovery paths use the same verification, topic, language and assembly gates.
 * `spine` adds a playlist-cohesion bonus per video ID. It orders candidates but never bypasses a gate.
 */
export function selectClassVideos(request: ClassSourcingRequest, details: VideoAuditResult[], searched = details.length,
  review?: ReviewPass, spine?: ReadonlyMap<string, number>) {
  const pools = review?.audio ? [review.audio] : searchPools(request);
  const excluded = new Set(request.excludeVideoIds);
  const moduleWords = words(request.moduleTitle ?? "");
  const moduleFit = (v: Candidate) => {
    const title = new Set(words(v.title));
    return moduleWords.filter(word => title.has(word)).length;
  };
  const candidates = details.flatMap(({ available, videoId, detail }) =>
    available && detail && !excluded.has(videoId) &&
    hasVerifiedVideo({ ...detail }, videoId, detail.title, detail.durationSeconds)
      ? scoreVideo(detail,request,review) ?? [] : [])
    .map(v => {
      if (!spine) return v;
      const evidence = { ...v.evidence, spine: spine.get(v.videoId) ?? 0 };
      return { ...v, evidence, score: displayScore(evidence) };
    })
    .sort((a,b) => weight(b.evidence) - weight(a.evidence) || b.coverage - a.coverage || moduleFit(b) - moduleFit(a) || (a.matchedBullets[0] ?? 999) - (b.matchedBullets[0] ?? 999));
  const total = request.topicBullets?.length || 1;
  const eligible = candidates.filter(v => {
    if (!v.languageConfirmed || v.regionRestriction || !isWithinEducationalDuration(v.durationSeconds)) return false;
    if (review) return true;
    const focal = words([request.title, ...v.matchedBullets.map(i=>request.topicBullets?.[i])].join(" "));
    const title = new Set(words(v.title));
    const common = new Set(["ai","ml","data","system","tool","first","code","new","problem","project","build"]);
    return focal.some(w => !common.has(w) && title.has(w));
  });
  const needed = review?.minBullets ?? (review ? Math.min(total, total <= 6 ? 2 : 3) : Math.ceil(total * 0.5));
  const select = (list: Candidate[]) => assemble(list,total,needed,!!review?.audio,review?.minBullets === 1);
  const qualified = pools.map(code => select(eligible.filter(v => v.language === languages[code]))).filter(list => list.length);
  const videos = playOrder(qualified.sort((a,b) => rank(b) - rank(a))[0] ?? select(eligible));
  const backups = eligible.filter(v => !videos.includes(v) && v.coverage >= 0.25);
  const fallbackSuggestions: FallbackSuggestion[] = [];
  for (const v of [...new Map([...backups].reverse().map(v => [v.language,v])).values()].sort((a,b) => b.score - a.score).concat(backups)) {
    if (!fallbackSuggestions.some(f => f.videoId === v.videoId)) fallbackSuggestions.push({ ...v, youtubeVideoId:v.videoId });
    if (fallbackSuggestions.length === 3) break;
  }
  return {
    mode: videos.length === 1 ? "single" : videos.length ? "sequence" : "needs_review",
    videos, fallbackSuggestions, candidates: candidates.slice(0,5), totalDurationSeconds: videos.reduce((s,v) => s + v.durationSeconds,0),
    coverage: { matched: covered(videos).size,total }, searched,
  };
}
