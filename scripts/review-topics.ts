import { topicWords, type ClassSourcingRequest, type ReviewPass, type VideoMetadata } from "../src/server/youtube-sourcer";
import glosses from "./language-topics.json";

const subjects = {
  "PL-ARA-101": { bn: "আরবি", en: "Arabic" },
  "PL-CHN-101": { bn: "চীনা", en: "Chinese" },
  "PL-TUR-101": { bn: "তুর্কি", en: "Turkish" },
};
export function languageSubject(request: ClassSourcingRequest) {
  const code = request.courseCode ?? "";
  return Object.hasOwn(subjects, code) ? subjects[code as keyof typeof subjects] : undefined;
}

const gloss = new Map(Object.entries(glosses).map(([key, value]) => [key.normalize("NFC"), value]));
const lessonTitle = (value: string) => value.replace(/^(?:(?:bonus\s+)?(?:day|week|class|session|lesson)\s*[\d.-]*|conceptual deep dive)\s*[:–—-]?\s*/i, "").trim();
function translation(value: string) {
  const text = lessonTitle(value).split(" — ")[0].normalize("NFC");
  const known = gloss.get(text);
  if (known) return known.replace(/^(Arabic|Chinese|Turkish)\s+/i, "");
  if (/স্বরসঙ্গতি/.test(text)) return "grammar vowel harmony";
  if (/টোন/.test(text)) return "pinyin tones";
  if (/পিনয়িন|পিনইন|পিনিয়িন/.test(text)) return "pinyin pronunciation";
  if (/বর্ণমালা/.test(text)) return "alphabet";
  return text.match(/[A-Za-z]{3,}/g)?.join(" ") ?? "";
}

function languageQueries(request: ClassSourcingRequest, audio: "bn" | "en") {
  const subject = languageSubject(request)!;
  const title = lessonTitle(request.title);
  const term = translation(title) || translation(request.topicBullets?.[0] ?? "") || "beginner conversation";
  const topic = /vowel harmony/i.test(term) ? "grammar vowel harmony" :
    /tones?/i.test(term) ? "pinyin tones" : term.replace(/^alphabet letters$/, "alphabet");
  if (audio === "en") return [subject.en + " " + term + " beginner lesson in English"];
  const bangla = title.split(":")[0].replace(/^(আরবি|চীনা|চাইনিজ|তুর্কি)\s+/, "").replace(/\s+পরিচিতি$/, "");
  return ['"' + subject.bn + " " + bangla + '" OR "' + subject.en + " " + topic + ' Bangla"'];
}

// Respect parentheses and identifiers like C++, FP&A, Q/K/V and CI/CD.
function concepts(title: string) {
  const pieces: string[] = [];
  let depth = 0, part = "";
  for (const [index, char] of title.split("").entries()) {
    if (char === "(") depth++;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (!depth && (",:;—".includes(char) ||
        ("+&".includes(char) && title[index - 1] === " " && title[index + 1] === " "))) {
      if (part.trim()) pieces.push(part.trim());
      part = "";
    } else part += char;
  }
  if (part.trim()) pieces.push(part.trim());
  return pieces.filter(p => !/^(must know|overview|review|week review|recap|sound map)$/i.test(p));
}

export function reviewQueries(request: ClassSourcingRequest, audio: "bn" | "en" = "bn") {
  if (languageSubject(request)) return languageQueries(request, audio);
  const title = lessonTitle(request.title);
  const parts = concepts(title);
  const bullets = request.topicBullets ?? [];
  const english = request.courseCode === "PL-ENG-101";
  const subject = english ? "English speaking" : request.courseCode === "PL-AIE-401" ? "machine learning" :
    request.courseCode === "PL-CSF-101" ? request.moduleTitle?.replace(/^Introduction to /, "") :
      request.courseTitle?.replace(/\b(full|complete|course|mastery|bootcamp|next level)\b/gi, "").trim().split(/[,:(]/)[0];
  const groups: string[] = [];
  if (parts.length > 1) {
    const count = Math.min(3, parts.length);
    for (let i = 0; i < count; i++) {
      groups.push(parts.slice(Math.floor(i * parts.length / count), Math.floor((i + 1) * parts.length / count)).join(" "));
    }
  } else groups.push(title);
  if (groups.length < 3 && bullets.length >= 4) {
    const extra = bullets.filter(b => !title.toLowerCase().includes(b.toLowerCase()));
    for (const index of [Math.floor(extra.length / 2), 0]) {
      if (groups.length >= 3) break;
      if (extra[index]) groups.push(extra[index]);
    }
  }
  return [...new Set(groups.map(group => [subject?.slice(0,45), group.slice(0,90), english ? "practice lesson" : "lecture"]
    .filter(Boolean).join(" ").replace(/\s+/g, " ")))];
}

export interface Episode { playlistId: string; position: number }
const weak = new Set(("english bangla bengali hindi arabic chinese mandarin turkish আরবি আরবী তুর্কি চীনা চাইনিজ মান্দারিন " +
  "ai ml data system engineering advanced beginner new first project build tool code problem part episode chapter example " +
  "tutorial complete speaking natural common everyday simple introduction training technique overview feedback review " +
  "habit daily practice basic session fundamental concept real world model way day series week সক্রিয় ক্লাস পর্ব").split(" "));

function terms(value: string) {
  return topicWords(value.normalize("NFKC")
    .replace(/(?:হরফ|বর্ণমালা|অক্ষর)(?:ের|গুলোর|গুলো)?/g, " alphabet ")
    .replace(/হ[ার]র?[কা]ত|হারাকাত|হরকত|হারকাত|harakaat/gi, " harakat ")
    .replace(/তান(?:وين|উইন|ভীন|বীন)|tanwiin|tanwin/gi, " tanween ")
    .replace(/সু[ক্]+ুন|সাকিন|sukun/gi, " sukoon ").replace(/শাদ্দা[হ্]*|shadda\b/gi, " shaddah ")
    .replace(/পিনয়িন|পিনইন|পিনিয়িন/g, " pinyin ").replace(/স্বরসঙ্গতি/g, " vowel harmony ")
    .replace(/টোন/g, " tone ").replace(/\b(?:letter|letters|alphabets)\b/gi, "alphabet")
    .replace(/\bGNNs?\b/gi, "graph neural network").replace(/\bXAI\b/gi, "explainable AI")
    .replace(/\bRoPE\b/g, "rotary position embedding").replace(/\bFFNs?\b/g, "feed forward network")
  ).filter(t => !weak.has(t) && !/^[\p{N}]+$/u.test(t) && t.length > 1);
}

const count = (words: string[], text: Set<string>) => words.filter(word => text.has(word)).length;
function variants(text: string, bilingual: boolean) {
  const clean = text.split(" — ")[0];
  return [terms(clean), ...(bilingual ? [terms(translation(clean))] : [])].filter(v => v.length);
}

export function reviewPass(request: ClassSourcingRequest, episodes: Map<string, Episode>, audio?: "bn" | "en"): ReviewPass {
  const title = lessonTitle(request.title);
  const focus = variants(title, !!audio);
  const bullets = request.topicBullets?.length ? request.topicBullets : [title];
  const topics = bullets.map(text => variants(text, !!audio));
  return { audio, match(detail: VideoMetadata) {
    const episode = audio ? episodes.get(detail.videoId) : undefined;
    const name = detail.title;
    const text = name + " " + detail.description.slice(0, 1200);
    if (audio === "en" && (/\b(?:advanced|intermediate|B[12]|C[12]|HSK\s*[4-6])\b/i.test(name) ||
        (!episode && !/\b(?:beginner|basic|elementary|A1|HSK\s*1|from scratch|alphabet|phonics)\b/i.test(text)))) return null;
    if (request.courseCode === "PL-ENG-101" && !/\benglish\b|ইংরেজি/i.test(name + " " + detail.channelTitle)) return null;
    const heading = new Set(terms(name));
    const content = new Set(terms(text));
    const direct = (tokens: string[]) => count(tokens, heading) >= Math.min(2, Math.ceil(tokens.length / 2));
    const supported = (tokens: string[]) => count(tokens, content) >= Math.min(4, Math.ceil(tokens.length * 0.55));
    const lessonMatch = focus.some(tokens => direct(tokens) || (count(tokens, heading) > 0 && supported(tokens)));
    const episodeMatch = episode && focus.some(supported) && /\b(?:lesson|part|episode|unit|chapter|class)\b|পর্ব|ক্লাস|درس/i.test(name);
    const matchedBullets = topics.flatMap((choices, i) => choices.some(tokens =>
      supported(tokens) || (direct(tokens) && count(tokens, heading) >= 2)) ? [i] : []);
    if (!matchedBullets.length) return null;
    const anchor = matchedBullets.some(i => topics[i].some(direct));
    if (!anchor && !lessonMatch && !episodeMatch) return null;
    // A related module episode can supplement a lesson, never replace its actual topic.
    const focused = !!(lessonMatch || episodeMatch || (!audio && anchor && matchedBullets.length >= 2));
    return { matchedBullets, focus: focused, ...(episode ? { episode } : {}) };
  } };
}
