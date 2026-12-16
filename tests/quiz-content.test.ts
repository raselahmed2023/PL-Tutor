import assert from "node:assert/strict";
import test from "node:test";
import cards from "../src/db/review-cards.json";
import problems from "../src/db/review-problems.json";
import { checkpointTitle, reviewBank } from "../src/db/review-bank";
import engineering from "../src/db/fde-checkpoints.json";
import defensive from "../src/db/defensive-checkpoints.json";
import electives from "../src/db/elective-checkpoints.json";
import studio from "../src/db/studio-checkpoint.json";
import { readingQuiz, writingQuiz } from "../src/db/demo-questions";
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
  const titles = Object.keys({...engineering,...defensive,...electives,...studio});
  assert.equal(titles.length,23);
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
  assert.equal(ids.size,460);
  assert.equal(prompts.size,46);
});
