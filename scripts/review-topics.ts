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
  "habit daily practice basic session fundamental concept real world model way day series week trade off tradeoff সক্রিয় ক্লাস পর্ব").split(" "));

function terms(value: string) {
  return topicWords(value.normalize("NFKC").replace(/\b([a-z]{3,})ies\b/gi, "$1y")
    .replace(/\b(?:letter|letters|alphabets)\b/gi, "alphabet")
    .replace(/\bGNNs?\b/gi, "graph neural network").replace(/\bXAI\b/gi, "explainable AI")
    .replace(/\bRoPE\b/g, "rotary position embedding").replace(/\bFFNs?\b/g, "feed forward network")
  ).filter(t => !weak.has(t) && !/^[\p{N}]+$/u.test(t) && t.length > 1);
}

/** Words that many language lessons and videos share. They never carry a match on their own. */
const general = new Set(topicWords("tense verb noun word vocabulary sentence phrase expression conversation dialogue roleplay question answer " +
  "listening comprehension reading writing pronunciation grammar form pattern structure construction formation meaning drill final " +
  "asking giving making telling talking describing expressing using taking discussing polite formal personal professional versus " +
  "modern standard spoken native short long different special two four both order fluency spontaneous rapid without term speech " +
  "change state courtesy definite object calendar grammatical oral name activity work study " +
  "iii vii viii professor tou graduation"));
/** Words that name a topic only when the lesson has no narrower one: "ablative case" is not taught by "the locative case". */
const wide = new Set(topicWords("alphabet character vowel case suffix dialect"));
/** Taught words that language-topics.json spells in Latin letters. The Turkish ones already stand in the lesson titles. */
const romanized = new Set(("fi min ila ala madi mudari la lam lan sa sawfa amr fa ayn zh ch sh shi you zai ge ben bei shenme shei zenme ma ne " +
  "shang xia li wai le guo duojiu de wan dao hao jian lai qu bu hui neng keyi bi meiyou yiyang buru yinwei suoyi danshi ba xian ranhou zuihou").split(" "));

/**
 * Lesson concepts and the Bangla, Turkish or transliterated words for them. Bangla only counts through this table, so endings
 * and everyday words such as "এর" or "বলা" cannot link a lesson to a video. A stem has to start a word: চা (tea) is not found
 * inside চাইনিজ (Chinese). Narrow concepts come before the wider ones they contain.
 */
const languageConcepts = ([
  ["without (?:harakat |short )?(?:vowels?|harakat)|হরকত(?: ছাড়া|বিহীন)|unvowell?ed", "unvowelled"],
  // "With pinyin" and "pinyin & hanzi" describe the subtitles.
  ["with pinyin|pinyin ?(?:&|and|\\+|,|/) ?hanzi|hanzi ?(?:&|and|\\+|,|/) ?pinyin", ""],
  ["(?:চীনা|চাইনিজ|চায়নিজ|chinese) (?:অক্ষর|বর্ণমালা|characters?(?: famil(?:y|ies))?)", "hanzi character"], ["লেখার (?:কৌশল|নিয়ম)|হাতের লেখা", "handwriting"],
  // "Arabic Letter |" is the name of a series, whatever the episode teaches.
  ["হরফ|বর্ণমালা|অক্ষর|letters?(?!\\s*\\|)|alphabets?|alfabe", "alphabet"],
  ["root family", "root"], ["সূর্য|শামসি", "sun"], ["চন্দ্র|কামারি|ক্বামারি", "moon"],
  ["হ[ার]র?[কা]ত|হারাকাত|হরকত|হারকাত|harakaat", "harakat"],
  // One video on any of these marks teaches part of the lesson "tanween, sukoon and shaddah".
  ["তান(?:وين|উইন|ভীন|বীন)|tanwiin|tanwin|tanween", "tanween diacritic"],
  ["সু[ক্]+ুন|(?<!(?:নুন|নূন|মীম) )[সছ]াকিন|জযম|sukun|sukoon", "sukoon diacritic"],
  ["শাদ্দা|তাশদীদ|তাসদীদ|shadda|shaddah|shiddah", "shaddah diacritic"],
  // Lessons on the articulation points start with the throat.
  ["মাখ[া]?র[াি]জ|makhraj|makharij", "makharij throat"], ["হলকি|গলা", "throat"], ["ইস্তে[‘’']?আলা", "emphatic"],
  ["পিনয়িন|পিনইন|পিনিয়িন|ফ্নিন", "pinyin"], ["হানজি", "hanzi"], ["র‍্যাডিক্যাল", "radical"],
  ["স্বরসঙ্গতি|ünlü uyumu", "vowel harmony"], ["স্বরধ্বনি|স্বরবর্ণ", "vowel"], ["ব্যঞ্জন", "consonant"],
  ["টোন|স্বরভঙ্গি", "tone"], ["উচ্চারণ", "pronunciation"],
  ["সংখ্যা|গ[ণন]না|শতকিয়া|নাম্ব[াে]?র", "numbers counting"], ["[১1][০0]{2,}(?!\\p{N})|শতক", "hundred"],
  ["presenting numbers", "presenting"], ["(?:classifiers and )?counting objects|measure words?|classifiers?|মেজার ওয়ার্ড", "classifier measure"],
  ["সপ্তাহের (?:সাত )?দিন|days of (?:the )?week|weekdays?", "weekday"],
  // "চলার সময়" (while walking) and "অবসর সময়" (leisure) are not about telling the time.
  ["(?<!র )সময়(?!ের গুরুত্ব)|saat(?!\\p{L})", "time"], ["তারিখ|দিন,? মাস|days? (?:&|and) months?", "date"], ["past time expressions|আজ,? কাল|adverbs of .*time", "timeword"], ["time expressions", "time timeword"],
  ["পরিবার|আত্মীয়", "family"], ["বন্ধু", "friend"], ["অভিবাদন|সম্ভাষণ|কেমন আছ|অবস্থা জিজ্ঞ|সৌজন্য", "greeting"],
  // "কালেমার পরিচয়" introduces a topic, not a person.
  ["(?:নিজের|ভাষায়) পরিচয়|পরিচয় (?:দি|দে|কর|কি|কী|জি|পর্ব)|পরিচিত হ|introductions|introduc(?:e|ing) (?:your|my)self|self[- ]introduction|(?:what(?:['’]?s| is) your|my) name|tanıştırma", "selfintro"],
  ["সাধারণ বর্তমান|geniş zaman|simple present", "aorist tense"],
  ["ঘটমান বর্তমান|চলমান বর্তমান|বর্তমান অসমাপ্ত|ne yapıyorsun|şimdiki zaman|present (?:continuous|progressive)", "continuous tense"],
  ["ভবিষ(?:্যৎ|ৎ)|gelecek", "future tense"],
  ["(?:reported|indirect)(?: \\(indirect\\))? speech", "quoting"],
  ["(?:reported|indirect) past|অপ্রত্যক্ষ অতীত|(?:belirsiz|duyulan) geçmiş", "reported hearsay"],
  ["ক্রিয়ার কাল", "aspect tense"], ["অতীত|মা[দজয]ি|geçmiş", "past tense"],
  ["বর্তমান|মু[দজ]ারে|মোজারে|মুদারি", "present tense"],
  ["নেতিবাচক|না[ -]?বোধক|নিষেধমূলক|negati(?:ve|on)s?", "negation"],
  ["আদেশ|অনুজ্ঞা|আমর(?!\\p{L})", "imperative command"],
  ["প্রশ্নোত্তর", "question answer"], ["প্রশ্ন(?:বোধক )?শব্দ|question words?|[\"“]?wh[\"”]? questions?", "interrogative"], ["প্রশ্ন", "question"],
  ["ক্রিয়া", "verb"], ["রূপান্তর|স[িী]গাহ", "conjugation"], ["উদ্ভূত|উদ্ভাবিত", "derived"],
  ["demonstrative pronouns?", "demonstrative"], ["সংযুক্ত সর্বনাম|(?:দমিরে )?মুত্তাসিল", "attached pronoun"], ["সর্বনাম|দমির", "pronoun"], ["ইশারা|নির্দেশক", "demonstrative"], ["অধিকার|মুদাফ|ইদাফা", "possessive"],
  ["(?:পুরুষবাচক|স্ত্রীবাচক) বহুবচন", "plural"], ["পুরুষবাচক|পুংলিঙ্গ|মু[যজ]াক্কার", "masculine gender"], ["স্ত্রীবাচক|স্ত্রীলিঙ্গ|মু(?:য়া|আ)ন্না[সছ]", "feminine gender"], ["লিঙ্গ", "gender"], ["plural number", "plural"], ["বচন|number in arabic grammar", "singular dual plural"], ["একবচন", "singular"], ["দ্বিবচন", "dual"], ["বহুবচন", "plural"],
  ["প্রত্যয়|suffixes", "suffix"], ["কারক বিভক্তি|hal[iı]? ekleri|case suffixes|noun cases", "locative ablative dative accusative genitive case"], ["কারক", "case"], ["অব্যয়", "preposition"],
  ["direction(?:al)? complements?", "directional complement"],
  ["রেস্টুরেন্ট|রেস্তোরাঁ|ক্যাফে|restaurants?|cafes?|cafés?", "cafe food"], ["খাবার|খাওয়া", "food"], ["চা(?:য়ের)?(?![\\p{L}\\p{M}])", "tea"],
  ["বাজার|মার্কেট|দোকান|কেনাকাটা|জিনিস কেনা|souk", "market shopping"], ["দরকষাকষি|দর-?দাম|দাম-?দর", "bargaining price"], ["দাম", "price"],
  ["দিকনির্দেশ|দিক(?![\\p{L}\\p{M}])", "direction"], ["ট্যাক্সি", "taxi"],
  ["ভ্রমণ", "travel"], ["হোটেল", "hotel"], ["এয়ারপোর্ট|বিমানবন্দর", "airport"],
  ["ডাক্তার|চিকিৎসা|হাসপাতাল", "doctor"], ["কর্মক্ষেত্র|অফিস(?!া)", "workplace business"], ["রুটিন", "routine"],
  ["মতামত", "opinion"], ["বাগধারা", "idiom"], ["প্রবাদ", "proverb"], ["সমস্যা|problems?", "trouble"],
  ["সংবাদ|খবর|news|haber(?:ler)?(?!\\p{L})", "newscast"],
  ["তুলনা|চেয়ে|compar(?:e|ing|isons?)(?!\\p{L})", "comparison"],
  ["ব্যাকরণ|গ্রামার|dil bilgisi", "grammar"], ["শব্দার্থ|শব্দাবলী|kelimeler", "vocabulary word"], ["বাক্যে?র গঠন", "sentence pattern"],
  ["আঞ্চলিক|আন্চলিক", "gulf"], ["লোকাল আরবি|local arabic|কথ্য", "colloquial"],
  ["কথোপকথন|আলাপ|কথা বলা", "conversation"],
] as const).map(([stems, words]) =>
  [new RegExp("(?<![\\p{L}\\p{M}])(?:" + stems.normalize("NFKC") + ")[\\p{L}\\p{M}]*", "giu"), " " + words + " "] as const);

/** A course reads the same few hundred titles and descriptions for every lesson. */
const readings = new Map<string, string[]>();
function languageTerms(value: string) {
  const known = readings.get(value);
  if (known) return known;
  const text = languageConcepts.reduce((result, [stem, words]) => result.replace(stem, words),
    value.normalize("NFD").replace(/[\u0300\u0301\u0304\u030C]/g, "").normalize("NFKC").replace(/\b([a-z]{3,})ies\b/gi, "$1y"));
  const words = topicWords(text).filter(t => !weak.has(t) && !/^\p{N}+$|\p{Script=Bengali}/u.test(t) && (t.length > 1 || /\p{Script=Han}/u.test(t)));
  readings.set(value, words);
  return words;
}
interface Topic { words: string[]; taught?: boolean }
/** Two ways to recognize a lesson: its concept ("negation") or the words it teaches ("la ma lam lan", 把, -iyor). */
function languageTopic(value: string): Topic[] {
  const text = value.split(" — ")[0];
  const named = new Set(languageTerms(text.replace(/\p{Script=Bengali}+/gu, " ")));
  const gloss = languageTerms(translation(text) || text);
  const taught = (word: string) => named.has(word) || romanized.has(word);
  return [{ words: gloss.filter(word => !taught(word)) }, { words: [...new Set([...gloss.filter(taught), ...named])], taught: true }]
    .filter(({ words }) => words.length);
}

const count = (words: string[], text: Set<string>) => words.filter(word => text.has(word)).length;

export function reviewPass(request: ClassSourcingRequest, episodes: Map<string, Episode>, audio?: "bn" | "en"): ReviewPass {
  const title = lessonTitle(request.title);
  const langCourse = languageSubject(request);
  const read = langCourse ? languageTerms : terms;
  const topic = (text: string): Topic[] => langCourse ? languageTopic(text) : [{ words: terms(text.split(" — ")[0]) }].filter(({ words }) => words.length);
  const focus = topic(title);
  const bullets = request.topicBullets?.length ? request.topicBullets : [title];
  const topics = bullets.map(topic);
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
      const heading = new Set(read(name));
      const content = new Set(read(text));
      if (langCourse) {
        const subjectOk = request.courseCode === "PL-ARA-101" ? /arabic|আরবি|আরবী|কুরআন|quran/i :
          request.courseCode === "PL-CHN-101" ? /chinese|mandarin|চীনা|চাইনিজ|মান্দারিন|hsk/i :
            /turkish|türkçe|তুর্কি|তুর্কী/i;
        if (!subjectOk.test(name + " " + detail.channelTitle + " " + detail.description.slice(0, 400))) return null;
        // "Past tense of the future tense" and the past continuous are topics of their own, which no lesson teaches.
        if (/\b(?:tense|mood) of\b.*\b(?:tense|mood)\b|\bpast (?:continuous|progressive|perfect)\b/i.test(name)) return null;
        if (/\blearning english\b/i.test(name + " " + detail.channelTitle)) return null;
        // Searches also find restaurant visits and news from the country.
        if (!episode && !/\b(?:learn|lessons?|language|mandarin|speak|grammar|verbs?|vocabulary|phrases|pronunciation|pronounce|exam|hsk|letters?|alphabet)|how to (?:say|read|write)|শিখ|শেখ|শিক্ষা|ভাষা/i
          .test(name + " " + detail.channelTitle + " " + detail.description.slice(0, 400))) return null;
        // The title has to name the lesson's own topic. A description or an episode number cannot, because series repeat both.
        const teaches = ({ words, taught }: Topic) => {
          const topical = words.filter(word => !general.has(word) && !/^\p{Script=Latin}{1,2}$/u.test(word));
          const narrow = topical.filter(word => !wide.has(word));
          const key = narrow.length ? narrow : topical;
          if (!key.length) return count(words, heading) >= Math.max(2, words.length / 2);
          const found = count(key, heading);
          // A gloss starts with its main topic, so that word is enough. Single taught words ("var", "dir") are too common.
          return (!taught && heading.has(key[0])) || found >= Math.min(2, taught ? key.length : Math.ceil(key.length / 2)) ||
            (found > 0 && count(key, content) >= Math.min(4, Math.ceil(key.length * 0.55)));
        };
        const matchedBullets = topics.flatMap((ways, i) => ways.some(teaches) ? [i] : []);
        return matchedBullets.length && focus.some(teaches) ? { matchedBullets, focus: true, ...(episode ? { episode } : {}) } : null;
      }
      const direct = (tokens: string[]) => count(tokens, heading) >= Math.min(2, Math.ceil(tokens.length / 2));
      const supported = (tokens: string[]) => count(tokens, content) >= Math.min(4, Math.ceil(tokens.length * 0.55));
      const lessonMatch = focus.some(({ words: tokens }) => direct(tokens) || (count(tokens, heading) > 0 && supported(tokens)));
      const matchedBullets = topics.flatMap((choices, i) => choices.some(({ words: tokens }) =>
        supported(tokens) || (direct(tokens) && count(tokens, heading) >= 2)) ? [i] : []);
      const anchor = matchedBullets.some(i => topics[i].some(({ words }) => direct(words)));
      if (!matchedBullets.length || (!anchor && !lessonMatch)) return null;
      return { matchedBullets, focus: lessonMatch || matchedBullets.length >= 2 };
    },
  };
}
