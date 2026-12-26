import assert from "node:assert/strict";
import test from "node:test";
import { validateAllCourseBundles, type CourseBundle } from "../src/lib/course-content";
import { pairSimilar, planCourse, type LiveItem, type LiveModule } from "../scripts/sync-quizzes";

const { bundles } = validateAllCourseBundles();

/** One course file with every quiz approved. */
function approved(code: string): CourseBundle {
  const bundle = structuredClone(bundles.find(({ course }) => course.code === code)!);
  for (const quiz of bundle.quizzes.quizzes) for (const question of quiz.questions) delete question.draft;
  return bundle;
}

/** The same course as database rows. */
function database(bundle: CourseBundle) {
  const banks = new Map(bundle.quizzes.quizzes.map((quiz) => [quiz.itemKey, quiz]));
  const modules: LiveModule[] = bundle.course.modules.map((mod) => ({ id: `m${mod.orderIndex}`, order: mod.orderIndex, title: mod.title }));
  const items: LiveItem[] = bundle.course.modules.flatMap((mod) => mod.items.map((item) => ({
    id: item.key, moduleId: `m${mod.orderIndex}`, order: item.orderIndex, type: item.itemType, title: item.title,
    minutes: item.targetDurationMinutes ?? 20,
    bank: banks.get(item.key)?.questions ?? null, passThreshold: banks.get(item.key)?.passThreshold ?? null,
  })));
  return { modules, items };
}

const summary = (plan: ReturnType<typeof planCourse>) => ({
  problems: plan.problems.length, newModules: plan.newModules.length, movedModules: plan.movedModules.length,
  newItems: plan.newItems.length, movedItems: plan.movedItems.length, newBanks: plan.newBanks.length,
  renamed: plan.renamedModules.length + plan.renamedItems.length,
});

test("a database that matches the course file needs no quiz changes", () => {
  for (const { course } of bundles) {
    const bundle = approved(course.code), { modules, items } = database(bundle);
    assert.deepEqual(summary(planCourse(bundle, modules, items)),
      { problems: 0, newModules: 0, movedModules: 0, newItems: 0, movedItems: 0, newBanks: 0, renamed: 0 }, course.code);
  }
});

test("an older layout gets the missing module, quiz and question banks, and keeps every existing item", () => {
  const bundle = approved("PL-CSF-101"), { modules, items } = database(bundle);
  // The first live version had one module less: two quizzes in one module, and no quiz in the bonus module.
  const split = modules.findIndex((mod) => mod.title === "Stacks, Queues and Trees"), before = modules[split - 1], added = modules[split];
  const last = Math.max(...items.filter((item) => item.moduleId === before.id).map((item) => item.order));
  const moved = items.filter((item) => item.moduleId === added.id);
  for (const item of moved) { item.moduleId = before.id; item.order += last; }
  for (const mod of modules.slice(split + 1)) mod.order -= 1;
  modules.splice(split, 1);
  const bonus = modules.at(-1)!, gone = items.findIndex((item) => item.moduleId === bonus.id && item.type === "quiz");
  items.splice(gone, 1);
  const old = items.find((item) => item.type === "quiz")!;
  old.bank = Array.from({ length: 20 }, () => ({ prompt: "Which concept is part of the core workflow?" }));

  const plan = planCourse(bundle, modules, items);
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.newModules.map(({ mod }) => mod.title), ["Stacks, Queues and Trees"]);
  assert.equal(plan.movedModules.length, modules.length - split);
  assert.deepEqual(plan.newItems.map(({ item }) => item.itemType), ["quiz"]);
  assert.deepEqual(plan.movedItems.filter(({ live }) => moved.includes(live!)).length, moved.length);
  assert.deepEqual(plan.newBanks.map(({ live }) => live), [old]);

  // Early versions gave a quiz 15 minutes.
  const other = database(bundle), short = other.items.find((item) => item.type === "quiz")!;
  short.minutes = 15;
  assert.deepEqual(planCourse(bundle, other.modules, other.items).newBanks.map(({ live }) => live), [short]);
});

test("drafts and unknown items stop the quiz sync of a course", () => {
  const file = bundles.find(({ course }) => course.code === "PL-DSA-101")!, bundle = approved("PL-DSA-101"), { modules, items } = database(bundle);
  const draft = structuredClone(bundle);
  draft.quizzes.quizzes[0].questions[3].draft = true;
  assert.match(planCourse(draft, modules, items).problems.join(), /1 quizzes are still drafts/);
  assert.equal(file.quizzes.quizzes.length, bundle.quizzes.quizzes.length);

  const extra = { ...items[0], id: "extra", title: "A lesson that only the live site has", order: 99 };
  assert.match(planCourse(bundle, modules, [...items, extra]).problems.join(), /only the live site has" is not in the course file/);
  const lesson = items.findIndex((item) => item.type === "class");
  assert.match(planCourse(bundle, modules, items.filter((_, index) => index !== lesson)).problems.join(), /is not in the database/);
});

test("new titles and new practice tasks reach a running course without losing an item", () => {
  const bundle = approved("PL-ARA-101"), { modules, items } = database(bundle);
  // The first live version counted days, and it had one homework task less.
  for (const item of items) item.title = item.title.replace(/^Class (\d+):/, "Day $1:");
  for (const mod of modules) mod.title = mod.title.replace(":", " (দিন ১–১৫):");
  const [gone] = items.splice(items.findIndex((item) => item.type === "assignment"), 1);
  for (const item of items) if (item.moduleId === gone.moduleId && item.order > gone.order) item.order -= 1;

  const plan = planCourse(bundle, modules, items);
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.newItems.map(({ item }) => item.key), [gone.id]);
  assert.equal(plan.renamedModules.length, modules.length);
  const entries = plan.layout.flatMap((mod) => mod.items);
  assert.ok(entries.every(({ item, live }) => !live || live.id === item.key), "every row keeps its own lesson");
  assert.equal(entries.filter(({ live }) => live?.title.startsWith("Day ")).length, items.filter((item) => item.type === "class").length);

});

test("a changed title finds its own row, and a doubtful one finds none", () => {
  const pairs = (titles: string[], rows: string[]) => pairSimilar(titles, rows.map((title) => ({ title }))).map((row) => row?.title);
  assert.deepEqual(pairs(["Class 05: Arrays and Strings"], ["Week 2: Loops", "Week 3: Arrays and Strings"]), ["Week 3: Arrays and Strings"]);
  assert.deepEqual(pairs(["Class 05: Arrays and Strings"], ["Class 05: Recursion"]), [undefined]);
  assert.deepEqual(pairs(["Project 02: Billing"], ["Project 01: Portfolio"]), [undefined]);
  // The first title in the file must not take the row that fits the second one better.
  assert.deepEqual(pairs(["Homework 04: Tanwin and sukun — recorded speaking task", "Homework 07: Short vowels read aloud — recorded speaking task"],
    ["Assignment 7: Short vowels — recorded speaking task"]), [undefined, "Assignment 7: Short vowels — recorded speaking task"]);
  // Only repeated words are the same, so nothing fits.
  assert.deepEqual(pairs(["Homework 04: Numbers — recorded speaking task", "Homework 05: Family — recorded speaking task"],
    ["Assignment 1: Greetings — recorded speaking task", "Assignment 2: Colours — recorded speaking task"]), [undefined, undefined]);
  assert.deepEqual(pairs(["Class 05: Arrays"], ["Week 1: Arrays basics", "Week 2: Arrays exercises"]), [undefined]);
});
