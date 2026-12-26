import assert from "node:assert/strict";
import test from "node:test";
import { validateAllCourseBundles, type CourseBundle } from "../src/lib/course-content";
import { planCourse, type LiveItem, type LiveModule } from "../scripts/sync-quizzes";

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
});

test("a database that matches the course file needs no quiz changes", () => {
  for (const { course } of bundles) {
    const bundle = approved(course.code), { modules, items } = database(bundle);
    assert.deepEqual(summary(planCourse(bundle, modules, items)),
      { problems: 0, newModules: 0, movedModules: 0, newItems: 0, movedItems: 0, newBanks: 0 }, course.code);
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
