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
  const conciseTopic = topic.split(/\s+/).slice(0, 3).join(" ");
  if (audio === "en") return [subject.en + " " + topic + (request.stage === "advanced" ? " intermediate" : " beginner") + " lesson in English"];
  const bangla = title.split(":")[0].replace(/^(আরবি|চীনা|চাইনিজ|তুর্কি)\s+/, "").replace(/\s+পরিচিতি$/, "");
  const primary = '"' + subject.bn + " " + bangla + '" OR "' + subject.en + " " + conciseTopic + ' Bangla"';
  const fullTopic = topic.split(/\s+/).slice(0, 5).join(" ");
  const unquoted = subject.en + " " + fullTopic + " Bangla";
  return primary.includes('"' + unquoted + '"') && fullTopic.split(/\s+/).length <= 2
    ? [primary, subject.bn + " " + bangla + " বাংলা"]
    : [primary, unquoted];
}

// Respect parentheses and identifiers like C++, FP&A, Q/K/V and CI/CD.
function concepts(title: string) {
  const pieces: string[] = [];
  let depth = 0, part = "";
  for (const [index, char] of title.split("").entries()) {
    if (char === "(") depth++;
    if (char === ")") depth = Math.max(0, depth - 1);
    const splitAmpOrPlus = "+&".includes(char) && title[index - 1] === " " && title[index + 1] === " " &&
      (char === "+" || part.trim().length > 7 || /^[A-Z0-9+/.-]{2,}$/.test(part.trim()));
    if (!depth && (",:;—".includes(char) || splitAmpOrPlus)) {
      if (part.trim()) pieces.push(part.trim());
      part = "";
    } else part += char;
  }
  if (part.trim()) pieces.push(part.trim());
  return pieces.filter(p => !/^(must know|overview|review|week review|recap|sound map)$/i.test(p));
}

function querySubject(request: ClassSourcingRequest, title: string) {
  const code = request.courseCode ?? "";
  if (code === "PL-ENG-101") return "English speaking";
  if (code === "PL-AIE-401") {
    return /\b(llm|rag|mcp|agent|fine-tuning|quantization|kv cache|vllm|inference|prompt|guardrail|multimodal|voice)\b/i
      .test(title + " " + (request.moduleTitle ?? "")) ? "LLM" : "machine learning";
  }
  if (code === "PL-AIML-301") return "machine learning";
  if (code === "PL-AISD-402") return "AI system design";
  if (code === "PL-CYB-201") return "cybersecurity";
  if (code === "PL-DA-101") return "data analytics";
  if (code === "PL-BI-201") {
    if (/\b(?:power\s*bi|dax|power query)\b/i.test(title)) return "Power BI";
    if (/\b(?:tableau|looker)\b/i.test(title)) return "BI dashboard";
    if (/\bsql\b/i.test(title)) return "SQL";
    return "business intelligence";
  }
  if (code === "PL-PDM-201") {
    if (/\b(?:figma|auto-layout|design token|design system|wcag|accessibility|prototype|prototyping|visual hierarchy|wirefram)\b/i.test(title)) {
      return /\bfigma\b/i.test(title) ? "Figma UI UX" : "UX UI design";
    }
    return "product management";
  }
  if (code === "PL-LC-201") return "LeetCode algorithms";
  if (code === "PL-DSA-101") return "algorithms";
  if (code === "PL-FIN-101") return "financial modeling";
  if (code === "PL-ART-102") return /\b(islamic|girih|tessellation)\b/i.test(title) ? "architecture" : "graphic design";
  if (code === "PL-FDE-201" || code === "PL-FSAI-201") {
    if (/\btypescript\b/i.test(title)) return "TypeScript";
    if (/\bnext\.?js\b/i.test(title)) return "Next.js";
    if (/\breact\b/i.test(title)) return "React";
    if (/\b(?:express|node\.?js)\b/i.test(title)) return "Node.js";
    if (/\bfastapi\b/i.test(title)) return "FastAPI";
    if (/\bpython\b/i.test(title)) return "Python";
    if (/\b(ai|rag|llm|agent)\b/i.test(title)) return "AI engineering";
    if (/\b(docker|ci\/cd|nginx|deploy)\b/i.test(title)) return "DevOps";
    if (/\b(sql|postgres|drizzle|database|index|transaction)\b/i.test(title)) return "PostgreSQL";
    return "software engineering";
  }
  if (code === "PL-N8N-201") {
    return /\bn8n\b/i.test(title) ? "n8n" : /\b(agent|llm|rag|mcp|prompt)\b/i.test(title) ? "AI agent" : "automation";
  }
  if (code === "PL-CSF-101") return request.moduleTitle?.replace(/^Introduction to /i, "");
  return request.courseTitle?.replace(/\b(full|complete|course|mastery|bootcamp|next[- ]level)\b/gi, "")
    .replace(/\s+/g, " ").trim().split(/[,:(]/)[0].trim();
}

export function reviewQueries(request: ClassSourcingRequest, audio: "bn" | "en" = "bn") {
  if (languageSubject(request)) return languageQueries(request, audio);
  const title = lessonTitle(request.title);
  const parts = concepts(title);
  const bullets = request.topicBullets ?? [];
  const english = request.courseCode === "PL-ENG-101";
  const subject = querySubject(request, title);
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
  return [...new Set(groups.map(group => {
    const prefix = subject && !group.toLowerCase().includes(subject.toLowerCase()) ? subject.slice(0, 45) : undefined;
    return [prefix, group.slice(0, 90), english ? "practice lesson" : "lecture"]
      .filter(Boolean).join(" ").replace(/\s+/g, " ");
  }))];
}

export interface Episode { playlistId: string; position: number }
const weak = new Set(("english bangla bengali hindi arabic chinese mandarin turkish আরবি আরবী তুর্কি চীনা চাইনিজ মান্দারিন " +
  "ai ml data system engineering advanced beginner new first project build tool code problem part episode chapter example " +
  "tutorial complete speaking natural common everyday simple introduction training technique overview feedback review " +
  "habit daily practice basic session fundamental concept real world model way day series week trade off tradeoff সক্রিয় ক্লাস পর্ব").split(" "));

function terms(value: string) {
  return topicWords(value.normalize("NFKC").replace(/\b([a-z]{3,})ies\b/gi, "$1y")
    .replace(/(?:হরফ|বর্ণমালা|অক্ষর)(?:ের|গুলোর|গুলো)?/g, " alphabet ")
    .replace(/হ[ার]র?[কা]ত|হারাকাত|হরকত|হারকাত|harakaat/gi, " harakat ")
    .replace(/তান(?:وين|উইন|ভীন|বীন)|tanwiin|tanwin/gi, " tanween ")
    .replace(/সু[ক্]+ুন|সাকিন|sukun/gi, " sukoon ").replace(/শাদ্দা[হ্]*|shadda\b/gi, " shaddah ")
    .replace(/তাশদীদ|তাসদীদ|shiddah/gi, " shaddah ")
    .replace(/মাখ[া]?র[াি]জ|makhraj/gi, " makharij ")
    .replace(/\balfabe\b/gi, " alphabet ")
    .replace(/পিনয়িন|পিনইন|পিনিয়িন|ফ্নিন/g, " pinyin ").replace(/স্বরসঙ্গতি|স্বরধ্বনি|ünlü uyumu/gi, " vowel harmony ")
    .replace(/টোন|স্বরভঙ্গি/g, " tone ")
    .replace(/সংখ্যা|গণনা|নাম্বর/g, " numbers counting ")
    .replace(/পরিবার|আত্মীয়/g, " family ")
    .replace(/অভিবাদন|পরিচয়|পরিচিতি|tanıştırma/gi, " greetings introductions ")
    .replace(/সময়|সময়|\bsaat\b/gi, " time ")
    .replace(/ভবিষ্যৎ|gelecek/gi, " future tense ")
    .replace(/অতীত|মাদি|মাজি|geçmiş/gi, " past tense ")
    .replace(/বর্তমান|মুদারে|şimdiki/gi, " present tense ")
    .replace(/খাবার|খাওয়া|চা/g, " food tea ")
    .replace(/বাজার|মার্কেট|কেনাকাটা|দাম/g, " market shopping price ")
    .replace(/দিকনির্দেশ|দিক\b/g, " directions ")
    .replace(/ব্যাকরণ|গ্রামার|dil bilgisi/gi, " grammar ")
    .replace(/সর্বনাম|দমির/g, " pronouns ")
    .replace(/প্রত্যয়/g, " suffix ")
    .replace(/শব্দার্থ|শব্দাবলী|ব্যবহার|kelimeler/gi, " vocabulary words ")
    .replace(/কথোপকথন|আলাপ|কথা বলা/g, " conversation speaking ")
    .replace(/হানজি/g, " hanzi ").replace(/র‍্যাডিক্যাল/g, " radicals ")
    .replace(/\b(?:letter|letters|alphabets)\b/gi, "alphabet")
    .replace(/\bGNNs?\b/gi, "graph neural network").replace(/\bXAI\b/gi, "explainable AI")
    .replace(/\bRoPE\b/g, "rotary position embedding").replace(/\bFFNs?\b/g, "feed forward network")
  ).filter(t => !weak.has(t) && !/^[\p{N}]+$/u.test(t) && t.length > 1);
}

function parseNumber(text: string): number | null {
  const normalized = text.replace(/[০-৯]/g, d => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  const m = /(?:day|lesson|class|episode|part|unit|পর্ব|ক্লাস|অধ্যায়)\s*[:-]?\s*(\d{1,3})/i.exec(normalized);
  return m ? Number(m[1]) : null;
}

const count = (words: string[], text: Set<string>) => words.filter(word => text.has(word)).length;
function variants(text: string, bilingual: boolean) {
  const clean = text.split(" — ")[0];
  return [terms(clean), ...(bilingual ? [terms(translation(clean))] : [])].filter(v => v.length);
}

export function reviewPass(request: ClassSourcingRequest, episodes: Map<string, Episode>, audio?: "bn" | "en"): ReviewPass {
  const title = lessonTitle(request.title);
  const langCourse = languageSubject(request);
  const focus = variants(title, !!langCourse);
  const bullets = request.topicBullets?.length ? request.topicBullets : [title];
  const topics = bullets.map(text => variants(text, !!langCourse));
  const dayNum = langCourse ? parseNumber(request.title) : null;
  return {
    audio,
    ...(langCourse ? { minBullets: 1 } : {}),
    match(detail: VideoMetadata) {
      const episode = audio ? episodes.get(detail.videoId) : undefined;
      const name = detail.title;
      const text = name + " " + detail.description.slice(0, 1200);
      // Later missions teach B1+ material, so only early English fallbacks must be beginner level.
      if (audio === "en" && request.stage !== "advanced" && (/\b(?:advanced|intermediate|B[12]|C[12]|HSK\s*[4-6])\b/i.test(name) ||
          (!episode && !/\b(?:beginner|basic|elementary|A1|HSK\s*1|from scratch|alphabet|phonics)\b/i.test(text)))) return null;
      if (request.courseCode === "PL-ENG-101" && !/\benglish\b|ইংরেজি/i.test(name + " " + detail.channelTitle)) return null;
      if (langCourse) {
        const subjectOk = request.courseCode === "PL-ARA-101" ? /arabic|আরবি|আরবী|কুরআন|quran/i :
          request.courseCode === "PL-CHN-101" ? /chinese|mandarin|চীনা|চাইনিজ|মান্দারিন|hsk/i :
            /turkish|türkçe|তুর্কি|তুর্কী/i;
        if (!subjectOk.test(name + " " + detail.channelTitle + " " + detail.description.slice(0, 400))) return null;
      }
      const heading = new Set(terms(name));
      const content = new Set(terms(text));
      const direct = (tokens: string[]) => count(tokens, heading) >= Math.min(2, Math.ceil(tokens.length / 2));
      const supported = (tokens: string[]) => count(tokens, content) >= Math.min(4, Math.ceil(tokens.length * 0.55));
      const lessonMatch = focus.some(tokens => direct(tokens) || (count(tokens, heading) > 0 && supported(tokens)));
      const episodeMatch = episode && focus.some(supported) && /\b(?:lesson|part|episode|unit|chapter|class)\b|পর্ব|ক্লাস|درس/i.test(name);
      const matchedBullets = topics.flatMap((choices, i) => choices.some(tokens =>
        supported(tokens) || (direct(tokens) && count(tokens, heading) >= 2)) ? [i] : []);
      if (matchedBullets.length) {
        const anchor = matchedBullets.some(i => topics[i].some(direct));
        if (anchor || lessonMatch || episodeMatch) {
          // A related module episode can supplement a lesson, never replace its actual topic.
          const focused = !!(lessonMatch || episodeMatch || (!audio && anchor && matchedBullets.length >= 2));
          return { matchedBullets, focus: focused, ...(episode ? { episode } : {}) };
        }
      }
      // Sequential course alignment for structured Bangla language series whose episode titles use Lesson/পর্ব/ক্লাস numbering.
      if (langCourse && episode && /\b(?:lesson|part|episode|unit|chapter|class)\b|পর্ব|ক্লাস|درس/i.test(name)) {
        const epNum = parseNumber(name);
        if (epNum !== null && dayNum !== null) {
          if (Math.abs(epNum - dayNum) > 6 || (dayNum <= 6 && epNum > 6)) return null;
          if (/hsk\s*2\b/i.test(name) && dayNum <= 20) return null;
          if (/hsk\s*1\b/i.test(name) && dayNum > 45) return null;
          if (/কুরআন|quran/i.test(name) && dayNum > 20) return null;
          return { matchedBullets: [0], focus: true, episode, sequential: true };
        }
      }
      return null;
    },
  };
}
