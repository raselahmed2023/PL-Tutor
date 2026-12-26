import assert from "node:assert/strict";
import test from "node:test";
import cards from "../src/db/review-cards.json";
import problems from "../src/db/review-problems.json";
import { checkpointTitle, reviewBank } from "../src/db/review-bank";
import engineering from "../src/db/fde-checkpoints.json";
import defensive from "../src/db/defensive-checkpoints.json";
import electives from "../src/db/elective-checkpoints.json";
import studio from "../src/db/studio-checkpoint.json";
import expansion from "../src/db/expansion-checkpoints.json";
import { readingQuiz, writingQuiz } from "../src/db/demo-questions";
import { keepBlanksInArabic } from "../src/lib/arabic-text";
import { skills, validQuiz, type EditorialQuestion } from "../src/lib/assessment-quality";
import { validCheckpoint } from "../src/server/quiz-service";

function checkDistribution(bank: EditorialQuestion[], label: string) {
  assert.ok(validQuiz(bank), label);
  const counts = skills.map(skill => bank.filter(q => q.skill === skill).length);
  assert.deepEqual(counts, [4, 5, 5, 4, 2], label);
  for (const question of bank) {
    const embedded = bank.some(other => other !== question && question.prompt.includes(other.prompt));
    assert.equal(embedded, false, label + " repeats a complete prompt inside a different question");
  }
}

test("draft checkpoints keep unique IDs, independent problems, skill mix and editorial holds", () => {
  const ids = new Set<string>();
  const advanced = new Set<string>();
  const problemKeys = Object.values(cards).map(deck => deck[0][0]);
  assert.deepEqual(Object.keys(problems).sort(), problemKeys.sort());
  for (const key of Object.keys(cards)) {
    const separator = key.indexOf("/");
    const bank = reviewBank(key.slice(0, separator), key.slice(separator + 1));
    checkDistribution(bank, key);
    assert.ok(bank.every(q => q.draft === true), key);
    assert.equal(validCheckpoint(bank), false, key);
    for (const question of bank) {
      ids.add(question.id);
      if (question.skill === "advanced") advanced.add(question.prompt);
    }
  }
  assert.equal(ids.size, 2460);
  assert.equal(advanced.size, 246);
});

test("both demo modules supply distinct learner-ready SQL checkpoints", () => {
  for (const bank of [readingQuiz, writingQuiz]) {
    checkDistribution(bank, bank[0].id);
    assert.ok(validCheckpoint(bank));
  }
  const all = [...readingQuiz, ...writingQuiz];
  assert.equal(new Set(all.map(q => q.id)).size, 40);
  assert.equal(new Set(all.map(q => q.prompt)).size, 40);
});

test("additional checkpoints have two independent worked problems and remain unpublished", () => {
  const titles = Object.keys({...engineering,...defensive,...electives,...studio,...expansion});
  assert.equal(titles.length,40);
  const ids = new Set<string>();
  const prompts = new Set<string>();
  for (const title of titles) {
    const name = checkpointTitle(title);
    assert.ok(name);
    const bank = reviewBank("additional",name);
    checkDistribution(bank,title);
    assert.equal(validCheckpoint(bank),false);
    assert.ok(bank.every(q=>q.draft));
    for (const q of bank) {
      ids.add(q.id);
      if (q.skill === "advanced") prompts.add(q.prompt);
    }
  }
  assert.equal(ids.size,800);
  assert.equal(prompts.size,80);
});

test("situations and worked problems stay in the order that the quiz builder expects", () => {
  const banks = Object.entries({...engineering,...defensive,...electives,...studio,...expansion});
  for (const [title, bank] of banks) {
    assert.equal(bank.prior.length, 5, title);
    // A situation in this place means that the list is out of order and the answer keys are wrong.
    assert.match(bank.problem[0], /[?]$/, title);
    assert.match(bank.cases[5], /[?]$/, title);
  }
});

test("a blank stays inside its Arabic sentence and other languages stay as they are", () => {
  assert.equal(keepBlanksInArabic("নিজের পরিচয় দিন। ___ طالب।"), "নিজের পরিচয় দিন। \u2067___ طالب\u2069।");
  assert.equal(keepBlanksInArabic("‘نحن ___ في المكتب’ বাক্যে"), "‘\u2067نحن ___ في المكتب\u2069’ বাক্যে");
  assert.equal(keepBlanksInArabic("প্রশ্নটি শুরু করুন। ___ تريد؟"), "প্রশ্নটি শুরু করুন। \u2067___ تريد؟\u2069");
  for (const text of ["تَمْر-এর প্রথম অক্ষর শনাক্ত করুন।", "Kitap ___।", "他___看书。", "Fill in ___ and ___."])
    assert.equal(keepBlanksInArabic(text), text);
  const prompts = Object.keys(cards).filter(key => key.startsWith("PL-ARA-101/"))
    .flatMap(key => reviewBank("PL-ARA-101", key.slice(11)).map(q => q.prompt)).filter(prompt => prompt.includes("___"));
  assert.ok(prompts.length > 0);
  for (const prompt of prompts) assert.match(keepBlanksInArabic(prompt), /\u2067[^\u2067\u2069]*___[^\u2067\u2069]*\u2069/, prompt);
});
