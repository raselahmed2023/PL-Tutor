import "../src/db/load-env";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { nanoid } from "nanoid";
import { Client } from "pg";
import { defaultMinutes } from "../src/db/seed-builders";
import { validateAllCourseBundles, type CourseBundle } from "../src/lib/course-content";
import { normalizedJson } from "./promote-staging";

// Brings the quizzes of existing courses in line with content/courses. It replaces question banks, adds missing
// quizzes, projects and modules, and gives every item the position from the course file. Ids, videos and learner
// progress stay as they are, and nothing is ever deleted.

export interface LiveModule { id: string; order: number; title: string }
export interface LiveItem {
  id: string; moduleId: string; order: number; type: string; title: string; minutes: number;
  bank: unknown; passThreshold: number | null;
}

/** Compares one course with the database. Items are matched by type and title, first inside the same module. */
export function planCourse(bundle: CourseBundle, modules: LiveModule[], items: LiveItem[]) {
  const quizzes = new Map(bundle.quizzes.quizzes.map((quiz) => [quiz.itemKey, quiz]));
  const drafts = bundle.quizzes.quizzes.filter((quiz) => quiz.questions.some((question) => question.draft)).length;
  const problems = drafts ? [`${drafts} quizzes are still drafts`] : [];
  const unused = [...items];
  const layout = bundle.course.modules.map((mod) => {
    const live = modules.find((row) => row.title.trim() === mod.title);
    return {
      mod, live,
      items: mod.items.map((item) => {
        const same = unused.filter((row) => row.type === item.itemType && row.title.trim() === item.title);
        const found = same.find((row) => row.moduleId === live?.id) ?? same[0];
        if (found) unused.splice(unused.indexOf(found), 1);
        else if (item.itemType !== "quiz" && item.itemType !== "project") problems.push(`"${item.title}" is not in the database`);
        return { item, live: found, quiz: quizzes.get(item.key) };
      }),
    };
  });
  problems.push(...unused.map((row) => `"${row.title}" is not in the course file`));
  problems.push(...modules.filter((row) => !layout.some(({ live }) => live === row)).map((row) => `Module "${row.title}" is not in the course file`));

  const entries = layout.flatMap(({ live, items: rows }) => rows.map((row) => ({ ...row, module: live })));
  return {
    problems, layout,
    newModules: layout.filter(({ live }) => !live),
    movedModules: layout.filter(({ live, mod }) => live && live.order !== mod.orderIndex),
    newItems: entries.filter(({ live }) => !live),
    movedItems: entries.filter(({ live, module, item }) => live && (live.moduleId !== module?.id || live.order !== item.orderIndex)),
    newBanks: entries.filter(({ live, quiz }) => live && quiz &&
      (normalizedJson(live.bank) !== normalizedJson(quiz.questions) || live.passThreshold !== quiz.passThreshold)),
  };
}

async function readCourse(client: Client, courseId: string) {
  const modules = await client.query<LiveModule>(
    `SELECT id, order_index AS "order", title FROM modules WHERE course_id = $1 ORDER BY order_index`, [courseId]);
  const items = await client.query<LiveItem>(
    `SELECT i.id, i.module_id AS "moduleId", i.order_index AS "order", i.item_type AS type, i.title,
            i.target_duration_minutes AS minutes, q.question_bank AS bank, q.pass_threshold AS "passThreshold"
     FROM module_items i JOIN modules m ON m.id = i.module_id LEFT JOIN quizzes q ON q.module_item_id = i.id
     WHERE m.course_id = $1 ORDER BY m.order_index, i.order_index`, [courseId]);
  return { modules: modules.rows, items: items.rows };
}

async function writeCourse(client: Client, courseId: string, bundle: CourseBundle, plan: ReturnType<typeof planCourse>) {
  // Positions are unique, so everything that moves is parked far behind the last item first.
  await client.query("UPDATE modules SET order_index = order_index + 10000 WHERE id = ANY($1)", [plan.movedModules.map(({ live }) => live!.id)]);
  await client.query("UPDATE module_items SET order_index = order_index + 10000 WHERE id = ANY($1)", [plan.movedItems.map(({ live }) => live!.id)]);
  const missions = await client.query<{ id: string; title: string }>("SELECT id, title FROM missions WHERE course_id = $1", [courseId]);

  for (const { mod, live, items } of plan.layout) {
    let moduleId = live?.id;
    if (!moduleId) {
      const mission = missions.rows.find((row) => row.title.trim() === mod.mission);
      if (!mission) throw new Error(`Mission "${mod.mission}" is not in the database.`);
      moduleId = nanoid();
      await client.query(
        `INSERT INTO modules (id, course_id, mission_id, order_index, title, is_career_prep, learning_objectives)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [moduleId, courseId, mission.id, mod.orderIndex, mod.title, mod.isCareerPrep, JSON.stringify(mod.learningObjectives)]);
    } else if (live!.order !== mod.orderIndex) {
      await client.query("UPDATE modules SET order_index = $1 WHERE id = $2", [mod.orderIndex, moduleId]);
    }

    for (const { item, live: row, quiz } of items) {
      let itemId = row?.id;
      if (!itemId) {
        itemId = nanoid();
        await client.query(
          `INSERT INTO module_items (id, module_id, order_index, item_type, title, target_duration_minutes, topic_bullets,
             learning_insights, instruction_markdown) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9)`,
          [itemId, moduleId, item.orderIndex, item.itemType, item.title, item.targetDurationMinutes ?? defaultMinutes(item.itemType),
            JSON.stringify(item.topicBullets ?? []), item.learningInsights ? JSON.stringify(item.learningInsights) : null,
            item.instructionMarkdown ?? null]);
        if (item.assignment) {
          await client.query(
            "INSERT INTO assignments (id, module_item_id, course_id, type, prompt, rubric) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",
            [nanoid(), itemId, courseId, item.assignment.type, item.assignment.prompt, JSON.stringify(item.assignment.rubric)]);
        }
      } else if (row!.moduleId !== moduleId || row!.order !== item.orderIndex) {
        await client.query("UPDATE module_items SET module_id = $1, order_index = $2 WHERE id = $3", [moduleId, item.orderIndex, itemId]);
      }
      if (quiz && (!row || plan.newBanks.some(({ live: changed }) => changed === row))) {
        await client.query(
          `INSERT INTO quizzes (id, module_item_id, question_bank, pass_threshold) VALUES ($1,$2,$3::jsonb,$4)
           ON CONFLICT (module_item_id) DO UPDATE SET question_bank = excluded.question_bank, pass_threshold = excluded.pass_threshold`,
          [nanoid(), itemId, JSON.stringify(quiz.questions), quiz.passThreshold]);
      }
    }
  }

  const after = await readCourse(client, courseId);
  const rest = planCourse(bundle, after.modules, after.items);
  if (rest.problems.length || rest.newModules.length || rest.movedModules.length || rest.newItems.length ||
    rest.movedItems.length || rest.newBanks.length) throw new Error("The result differs from the course file.");
}

/** Without `apply` the database is only read, inside a read-only transaction. Each course is one transaction. */
export async function syncQuizzes(client: Client, bundles: CourseBundle[], apply: boolean) {
  const totals = { courses: 0, skipped: 0, modulesAdded: 0, itemsAdded: 0, itemsMoved: 0, quizzesReplaced: 0 };
  for (const bundle of bundles) {
    const { code } = bundle.course;
    await client.query(apply ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      const course = (await client.query<{ id: string }>(`SELECT id FROM courses WHERE code = $1${apply ? " FOR UPDATE" : ""}`, [code])).rows[0];
      const live = course && await readCourse(client, course.id);
      const plan = live && planCourse(bundle, live.modules, live.items);
      if (!course || !plan || plan.problems.length) {
        totals.skipped++;
        console.log(code.padEnd(12), "skipped:", plan ? plan.problems.slice(0, 3).join("; ") : "not in this database");
        await client.query("ROLLBACK");
        continue;
      }
      if (apply) await writeCourse(client, course.id, bundle, plan);
      await client.query(apply ? "COMMIT" : "ROLLBACK");
      totals.courses++;
      totals.modulesAdded += plan.newModules.length;
      totals.itemsAdded += plan.newItems.length;
      totals.itemsMoved += plan.movedItems.length;
      totals.quizzesReplaced += plan.newBanks.length;
      console.log(code.padEnd(12), `${plan.newBanks.length} quizzes replaced, ${plan.newItems.length} items added,`,
        `${plan.newModules.length} modules added, ${plan.movedItems.length} items moved`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log(apply ? "Applied:" : "Trial run, nothing written:", JSON.stringify(totals));
  return totals;
}

async function main() {
  const args = process.argv.slice(2);
  const codes = args.filter((arg) => /^PL-[A-Z0-9]+-\d+$/.test(arg));
  const unknown = args.filter((arg) => !codes.includes(arg) && arg !== "--apply" && arg !== "--dry-run");
  if (unknown.length || (args.includes("--apply") && args.includes("--dry-run"))) {
    throw new Error("Expected --dry-run or --apply, and optional course codes.");
  }
  const { bundles, issues } = validateAllCourseBundles();
  if (issues.length) throw new Error("Fix the course files first: npm run validate:content");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await syncQuizzes(client, codes.length ? bundles.filter(({ course }) => codes.includes(course.code)) : bundles, args.includes("--apply"));
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Quiz sync failed:", message.includes("://") ? "check DATABASE_URL" : message);
    process.exitCode = 1;
  });
}
