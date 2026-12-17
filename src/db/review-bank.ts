import { createHash } from "node:crypto";
import cards from "./review-cards.json";
import cases from "./review-cases.json";
import problems from "./review-problems.json";
import engineering from "./fde-checkpoints.json";
import defensive from "./defensive-checkpoints.json";
import electives from "./elective-checkpoints.json";
import studio from "./studio-checkpoint.json";
import expansion from "./expansion-checkpoints.json";
import type { EditorialQuestion } from "../lib/assessment-quality";

const decks: Record<string, string[][]> = cards;
const examples: Record<string, string[]> = cases;
const workedProblems: Record<string, string[]> = problems;
type Skill = EditorialQuestion["skill"];
type DraftQuestion = EditorialQuestion & { draft: true };
type Supplement = { cards: string[][]; cases: string[]; prior: string[]; problem: string[]; topics?: string[] };
const supplements: Record<string, Supplement> = { ...engineering, ...defensive, ...electives, ...studio, ...expansion };
export function checkpointTitle(moduleTitle: string) {
  return Object.hasOwn(supplements,moduleTitle) ? moduleTitle + " checkpoint" : undefined;
}

// A case row follows a five-concept group in review-cards.json. Each current
// group ends with an independent problem, its key, two distractors and rationale.
export function reviewBank(code: string, title: string): DraftQuestion[] {
  const key = code + "/" + title;
  const supplement = title.endsWith(" checkpoint") ? supplements[title.slice(0,-11)] : undefined;
  const deck = supplement?.cards ?? decks[key];
  if (!deck || deck.length !== 10) throw Error("Missing review deck for " + title);
  const bn = /^PL-(ARA|CHN|TUR)-/.test(code);
  const current = supplement?.cases ?? examples[deck[0][0]], prior = supplement?.prior ?? examples[deck[5][0]];
  if (current?.length !== 10 || !prior || prior.length < 5) throw Error("Missing quiz cases for " + title);
  const prefix = createHash("sha256").update(key).digest("hex").slice(0, 16);
  const questions: DraftQuestion[] = [];
  function add(skill: Skill, topic: string, prompt: string, answers: string[], explanation: string, objective: string) {
    const [right, ...options] = answers;
    const correctIndex = (questions.length + Number.parseInt(prefix.slice(0, 2), 16)) % answers.length;
    options.splice(correctIndex, 0, right);
    questions.push({
      id: prefix + "-" + (questions.length + 1), prompt, options, correctIndex, explanation,
      skill, topic, objective, draft: true,
      difficulty: skill === "foundation" ? "beginner" : skill === "advanced" ? "advanced" : "intermediate",
    });
  }
  function choices(i: number) {
    const offset = i < 5 ? 0 : 5;
    return [0, 1, 3, 4].map(n => deck[offset + (i + n) % 5][0]);
  }
  function explain(i:number) {
    const [term, meaning] = deck[i];
    return bn ? "সঠিক নির্বাচন “" + term + "”। এর অর্থ বা কাজ “" + meaning + "”।"
      : "The relevant distinction for “" + term + "” is “" + meaning + "”.";
  }
  for (let i = 5; i < 9; i++) {
    const [term, meaning] = deck[i];
    add("foundation", term, bn ? "“" + meaning + "” বোঝাতে কোনটি প্রযোজ্য?" : "Which option best matches “" + meaning + "”?",
      choices(i), explain(i), bn ? "আগের পাঠ থেকে “" + term + "” শনাক্ত করতে পারা।" : "Recognize the prerequisite concept " + term + ".");
  }
  for (let i = 0; i < 5; i++) {
    const [term, meaning] = deck[i];
    add("concept", term, bn ? "কোন রূপটি “" + meaning + "” প্রকাশ করে?" : "Which choice serves this purpose or conveys this meaning? “" + meaning + "”",
      choices(i), explain(i), bn ? "প্রসঙ্গে “" + term + "” এর অর্থ বোঝা।" : "Distinguish " + term + " from related concepts.");
  }
  for (let i = 0; i < 9; i++) {
    const term = deck[i][0], example = i < 5 ? current[i] : prior[i - 5];
    const stem = /[?؟]$/.test(example) ? example : example + (bn ? " কোনটি বেছে নেবেন?" : " Which option fits?");
    add(i < 5 ? "application" : "scenario", term, stem, choices(i), explain(i),
      bn ? "পরিস্থিতি অনুযায়ী “" + term + "” প্রয়োগ করা।" : "Identify when to apply " + term + " in context.");
  }
  // The first and last fields label the two independent problems. Neither
  // advanced prompt should repeat the cue from another item in this attempt.
  const problem = supplement ? [supplement.topics?.[0] ?? deck[0][0], ...supplement.problem,
    supplement.topics?.[1] ?? deck[4][0]] : workedProblems[deck[0][0]];
  if (problem?.length !== 7) throw Error("Missing worked problem for " + title);
  for (const [topic, prompt, right, a, b, rationale] of [problem, [problem[6], ...current.slice(5)]]) {
    add("advanced", topic, prompt, [right, a, b], rationale,
      bn ? "নতুন প্রসঙ্গে “" + topic + "” প্রয়োগ করে সিদ্ধান্তের কারণ ব্যাখ্যা করা।"
        : "Apply " + topic + " in a new situation and justify the result.");
  }
  return questions;
}
