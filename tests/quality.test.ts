import assert from "node:assert/strict";
import test from "node:test";
import {reviewBank} from "../src/db/review-bank";
import cards from "../src/db/review-cards.json";
import {validQuiz,validRubric} from "../src/server/course-quality";
import {buildSnapshot,gradeSnapshot,publicQuestions} from "../src/server/quiz-service";
import {computeUnlockAt} from "../src/server/drip-engine";

test("every seeded checkpoint grades shuffled answers and rejects repeated prompts",()=>{
  assert.equal(Object.keys(cards).length,123);
  for (const key of Object.keys(cards)) {
    const bank=reviewBank(key.split("/")[0], key.slice(key.indexOf("/")+1));
    assert.ok(validQuiz(bank),key);
    const shuffled=buildSnapshot(bank);
    assert.ok(publicQuestions(shuffled).every(q=>!("correctIndex" in q)));
    for (const q of shuffled) {
      const original=bank.find(b=>b.id===q.id)!;
      assert.equal(q.options[q.correctIndex],original.options[original.correctIndex]);
    }
    for (const n of [17,18,20]) {
      const answers=Object.fromEntries(shuffled.slice(0,n).map(q=>[q.id,q.correctIndex]));
      assert.equal(gradeSnapshot(shuffled,answers).score,n*5);
    }
    assert.equal(validQuiz([...bank.slice(1),bank[1]]),false);
  }
});
test("rubric must add up to 100",()=>{
  assert.ok(validRubric([{criterion:"Correctness",points:70},{criterion:"Evidence",points:30}]));
  assert.ok(!validRubric([{criterion:"",points:100}]));
  assert.ok(!validRubric([{criterion:"Evidence",points:99}]));
});
test("Day 1 instant, Day 2 at 21:00 Dhaka",()=>{
  const start=new Date("2026-12-15T12:00:00Z");
  assert.deepEqual(computeUnlockAt(1,start,"Asia/Dhaka"),start);
  assert.equal(computeUnlockAt(2,start,"Asia/Dhaka").toISOString(),"2026-12-16T15:00:00.000Z");
});
