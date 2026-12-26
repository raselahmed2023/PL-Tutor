import "../src/db/load-env";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { nanoid } from "nanoid";
import { Client } from "pg";
import { defaultMinutes } from "../src/db/seed-builders";
import { validateAllCourseBundles, type CourseBundle } from "../src/lib/course-content";
import { normalizedJson } from "./promote-staging";

// Brings the layout of existing courses in line with content/courses. It replaces question banks, adds missing
// quizzes, homework, projects and modules, and gives every course, module and item the title and position from the
// course file. Ids, videos and learner progress stay as they are, and nothing is ever deleted.
// With --texts it copies something else instead: the outline, insights, instructions, homework and reading links
// of lessons that the database already has.

export interface LiveModule { id: string; order: number; title: string }
export interface LiveItem {
  id: string; moduleId: string; order: number; type: string; title: string; minutes: number;
  bank: unknown; passThreshold: number | null;
}

type FileItem = CourseBundle["course"]["modules"][number]["items"][number];
const minutesOf = (item: FileItem) => item.targetDurationMinutes ?? defaultMinutes(item.itemType);

/** Types that can be added to a running course. A new class would also need videos, so it has to be seeded. */
const ADDABLE = new Set(["quiz", "project", "assignment"]);

const NUMBERING = new Set(["day", "week", "class", "bonus", "module", "mission", "milestone", "homework", "practice", "assignment", "project",
  "capstone", "quiz", "দিন", "মডিউল", "মিশন"]);
const titleWords = (title: string) =>
  new Set((title.toLowerCase().match(/[\p{L}\p{M}]{2,}/gu) ?? []).filter((word) => !NUMBERING.has(word)));

/**
 * Finds the rows whose title was changed: at least half of the words are still there. The closest pair comes first.
 * A word that several titles share says little, so it counts less. The same number ("Day 11", "Class 11") helps to choose
 * between similar titles. A title that fits two rows equally well gets neither.
 */
export function pairSimilar<T extends { title: string }>(titles: string[], rows: T[]): (T | undefined)[] {
  const wanted = titles.map(titleWords), words = rows.map((row) => titleWords(row.title));
  const weight = (word: string) => 1 / Math.max(1, words.filter((set) => set.has(word)).length, wanted.filter((set) => set.has(word)).length);
  const sum = (list: Iterable<string>) => [...list].reduce((total, word) => total + weight(word), 0);
  const numbers = (title: string) => new Set((title.match(/\p{N}+/gu) ?? []).map((digits) => digits.replace(/^0+/, "")));
  const candidates = wanted.flatMap((title, index) => words.map((row, at) => {
    const same = sum(title.intersection(row)), digits = numbers(titles[index]), other = numbers(rows[at].title);
    const share = same / (Math.min(sum(title), sum(row)) || 1);
    const fit = share + same / (sum(title.union(row)) || 1) + digits.intersection(other).size / (digits.union(other).size || 1);
    return { index, at, share, fit };
  })).filter(({ share }) => share >= 0.5).sort((a, b) => b.fit - a.fit);
  const pairs: (T | undefined)[] = titles.map(() => undefined), used = new Set<number>(), done = new Set<number>();
  for (const { index, at, fit } of candidates) {
    if (done.has(index) || used.has(at)) continue;
    done.add(index);
    if (candidates.some((other) => other.index === index && other.at !== at && !used.has(other.at) && fit - other.fit < 0.02)) continue;
    pairs[index] = rows[at];
    used.add(at);
  }
  return pairs;
}

/** Gives every wanted title its row: first the same title, then a similar one. */
function pairByTitle<T extends { title: string }>(titles: string[], rows: T[]): (T | undefined)[] {
  const unused = [...rows];
  const pairs = titles.map((title) => {
    const at = unused.findIndex((row) => row.title.trim() === title);
    return at < 0 ? undefined : unused.splice(at, 1)[0];
  });
  const open = titles.flatMap((_, index) => pairs[index] ? [] : [index]);
  pairSimilar(open.map((index) => titles[index]), unused).forEach((row, at) => { pairs[open[at]] = row; });
  return pairs;
}

/** Compares one course with the database. Items are matched by type and title, first inside the same module. */
export function planCourse(bundle: CourseBundle, modules: LiveModule[], items: LiveItem[]) {
  const quizzes = new Map(bundle.quizzes.quizzes.map((quiz) => [quiz.itemKey, quiz]));
  const drafts = bundle.quizzes.quizzes.filter((quiz) => quiz.questions.some((question) => question.draft)).length;
  const problems = drafts ? [`${drafts} quizzes are still drafts`] : [];
  const unused = [...items];
  const take = (row?: LiveItem) => { if (row) unused.splice(unused.indexOf(row), 1); return row; };
  const liveModules = pairByTitle(bundle.course.modules.map((mod) => mod.title), modules);
  const sameTitle = bundle.course.modules.map((mod, index) => ({
    mod, live: liveModules[index],
    items: mod.items.map((item) => {
      const same = unused.filter((row) => row.type === item.itemType && row.title.trim() === item.title);
      return { item, live: take(same.find((row) => row.moduleId === liveModules[index]?.id) ?? same[0]), quiz: quizzes.get(item.key) };
    }),
  }));
  // What is left in the same module may have a new title.
  const layout = sameTitle.map((entry) => {
    const renamed = new Map<FileItem, LiveItem | undefined>();
    for (const type of new Set(entry.items.map(({ item }) => item.itemType))) {
      const open = entry.items.filter(({ item, live }) => !live && item.itemType === type).map(({ item }) => item);
      const rows = unused.filter((row) => row.moduleId === entry.live?.id && row.type === type);
      pairSimilar(open.map((item) => item.title), rows).forEach((row, at) => renamed.set(open[at], take(row)));
    }
    return {
      ...entry,
      items: entry.items.map((row) => {
        const live = row.live ?? renamed.get(row.item);
        if (!live && !ADDABLE.has(row.item.itemType)) problems.push(`"${row.item.title}" is not in the database`);
        return { ...row, live };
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
    renamedModules: layout.filter(({ live, mod }) => live && live.title !== mod.title),
    newItems: entries.filter(({ live }) => !live),
    movedItems: entries.filter(({ live, module, item }) => live && (live.moduleId !== module?.id || live.order !== item.orderIndex)),
    renamedItems: entries.filter(({ live, item }) => live && live.title !== item.title),
    newBanks: entries.filter(({ item, live, quiz }) => live && quiz && (live.minutes !== minutesOf(item) ||
      normalizedJson(live.bank) !== normalizedJson(quiz.questions) || live.passThreshold !== quiz.passThreshold)),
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

/** What the catalog shows of a course. */
const catalogTexts = ({ course }: CourseBundle) =>
  ({ slug: course.slug, title: course.title, summary: course.summary, language: course.language, total_hours: course.totalHours });

async function writeCourse(client: Client, courseId: string, bundle: CourseBundle, plan: ReturnType<typeof planCourse>) {
  const { slug, title, summary, language, total_hours } = catalogTexts(bundle);
  await client.query("UPDATE courses SET slug = $1, title = $2, summary = $3, language = $4, total_hours = $5 WHERE id = $6",
    [slug, title, summary, language, total_hours, courseId]);
  // Positions are unique, so everything that moves is parked far behind the last item first.
  await client.query("UPDATE modules SET order_index = order_index + 10000 WHERE id = ANY($1)", [plan.movedModules.map(({ live }) => live!.id)]);
  await client.query("UPDATE module_items SET order_index = order_index + 10000 WHERE id = ANY($1)", [plan.movedItems.map(({ live }) => live!.id)]);
  const missions = (await client.query<{ id: string; title: string }>("SELECT id, title FROM missions WHERE course_id = $1 ORDER BY order_index", [courseId])).rows;
  const missionIds = new Map<string, string>();
  for (const [index, row] of pairByTitle(bundle.course.missions.map((mission) => mission.title), missions).entries()) {
    if (!row) continue;
    const wanted = bundle.course.missions[index].title;
    missionIds.set(wanted, row.id);
    if (row.title !== wanted) await client.query("UPDATE missions SET title = $1 WHERE id = $2", [wanted, row.id]);
  }

  for (const { mod, live, items } of plan.layout) {
    let moduleId = live?.id;
    if (!moduleId) {
      const missionId = missionIds.get(mod.mission);
      if (!missionId) throw new Error(`Mission "${mod.mission}" is not in the database.`);
      moduleId = nanoid();
      await client.query(
        `INSERT INTO modules (id, course_id, mission_id, order_index, title, is_career_prep, learning_objectives)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [moduleId, courseId, missionId, mod.orderIndex, mod.title, mod.isCareerPrep, JSON.stringify(mod.learningObjectives)]);
    } else {
      await client.query("UPDATE modules SET order_index = $1, title = $2, learning_objectives = $3::jsonb WHERE id = $4",
        [mod.orderIndex, mod.title, JSON.stringify(mod.learningObjectives), moduleId]);
    }

    for (const { item, live: row, quiz } of items) {
      let itemId = row?.id;
      if (!itemId) {
        itemId = nanoid();
        await client.query(
          `INSERT INTO module_items (id, module_id, order_index, item_type, title, target_duration_minutes, topic_bullets,
             learning_insights, instruction_markdown) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9)`,
          [itemId, moduleId, item.orderIndex, item.itemType, item.title, minutesOf(item),
            JSON.stringify(item.topicBullets ?? []), item.learningInsights ? JSON.stringify(item.learningInsights) : null,
            item.instructionMarkdown ?? null]);
        if (item.assignment) {
          await client.query(
            "INSERT INTO assignments (id, module_item_id, course_id, type, prompt, rubric) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",
            [nanoid(), itemId, courseId, item.assignment.type, item.assignment.prompt, JSON.stringify(item.assignment.rubric)]);
        }
      } else if (row!.moduleId !== moduleId || row!.order !== item.orderIndex || row!.title !== item.title) {
        await client.query("UPDATE module_items SET module_id = $1, order_index = $2, title = $3 WHERE id = $4",
          [moduleId, item.orderIndex, item.title, itemId]);
      }
      if (quiz && (!row || plan.newBanks.some(({ live: changed }) => changed === row))) {
        await client.query(
          `INSERT INTO quizzes (id, module_item_id, question_bank, pass_threshold) VALUES ($1,$2,$3::jsonb,$4)
           ON CONFLICT (module_item_id) DO UPDATE SET question_bank = excluded.question_bank, pass_threshold = excluded.pass_threshold`,
          [nanoid(), itemId, JSON.stringify(quiz.questions), quiz.passThreshold]);
        await client.query("UPDATE module_items SET target_duration_minutes = $1 WHERE id = $2", [minutesOf(item), itemId]);
      }
    }
  }

  const after = await readCourse(client, courseId);
  const rest = planCourse(bundle, after.modules, after.items);
  if (rest.problems.length || rest.newModules.length || rest.movedModules.length || rest.newItems.length ||
    rest.movedItems.length || rest.renamedModules.length || rest.renamedItems.length || rest.newBanks.length) throw new Error("The result differs from the course file.");
}

/** Without `apply` the database is only read, inside a read-only transaction. Each course is one transaction. */
export async function syncQuizzes(client: Client, bundles: CourseBundle[], apply: boolean) {
  const totals = { courses: 0, skipped: 0, modulesAdded: 0, itemsAdded: 0, itemsMoved: 0, titlesChanged: 0, quizzesReplaced: 0 };
  for (const bundle of bundles) {
    const { code } = bundle.course;
    await client.query(apply ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      const course = (await client.query<{ id: string } & ReturnType<typeof catalogTexts>>(
        `SELECT id, slug, title, summary, language, total_hours FROM courses WHERE code = $1${apply ? " FOR UPDATE" : ""}`, [code])).rows[0];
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
      const titles = plan.renamedItems.length + plan.renamedModules.length;
      totals.titlesChanged += titles;
      const catalog = Object.entries(catalogTexts(bundle)).filter(([field, value]) => course[field as keyof typeof course] !== value).map(([field]) => field);
      console.log(code.padEnd(12), `${plan.newBanks.length} quizzes replaced, ${plan.newItems.length} items added,`,
        `${plan.newModules.length} modules added, ${plan.movedItems.length} items moved, ${titles} titles changed` +
        (catalog.length ? `, course ${catalog.join(", ")}` : ""));
      // Read these pairs before applying: learner progress and homework stay with the row on the left.
      if (!apply) {
        for (const { live: row, mod } of plan.renamedModules) console.log(`  "${row!.title}" → "${mod.title}"`);
        for (const { live: row, item } of plan.renamedItems) console.log(`  "${row!.title}" → "${item.title}"`);
      }
    } catch (error) {
      // A lost connection rolls back by itself. Its message says more than the failed ROLLBACK.
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    }
  }
  console.log(apply ? "Applied:" : "Trial run, nothing written:", JSON.stringify(totals));
  return totals;
}

/** Copies the texts of every lesson that both sides have. Without `apply` it only counts what differs. */
export async function syncTexts(client: Client, bundles: CourseBundle[], apply: boolean) {
  const totals = { courses: 0, skipped: 0, lessonsChanged: 0, lessonsNotInDatabase: 0 };
  for (const bundle of bundles) {
    const { code } = bundle.course;
    const readings = new Map(bundle.readings.items.map((entry) => [entry.itemKey, entry.resources]));
    await client.query(apply ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      const course = (await client.query<{ id: string }>(`SELECT id FROM courses WHERE code = $1${apply ? " FOR UPDATE" : ""}`, [code])).rows[0];
      if (!course) {
        totals.skipped++;
        console.log(code.padEnd(12), "skipped: not in this database");
        await client.query("ROLLBACK");
        continue;
      }
      const live = await readCourse(client, course.id);
      const current = new Map((await client.query<{ id: string; texts: Record<string, unknown> }>(
        `SELECT i.id, jsonb_build_object('outline', i.topic_bullets, 'insights', i.learning_insights, 'instruction', i.instruction_markdown,
           'minutes', i.target_duration_minutes, 'prompt', a.prompt, 'rubric', a.rubric, 'readings', i.reading_resources) AS texts
         FROM module_items i JOIN modules m ON m.id = i.module_id LEFT JOIN assignments a ON a.module_item_id = i.id
         WHERE m.course_id = $1`, [course.id])).rows.map((row) => [row.id, row.texts]));
      const changes: Record<string, number> = {};
      let lessons = 0;
      for (const { item, live: row } of planCourse(bundle, live.modules, live.items).layout.flatMap((mod) => mod.items)) {
        if (!row) { totals.lessonsNotInDatabase++; continue; }
        const wanted: Record<string, unknown> = {
          outline: item.topicBullets ?? [], insights: item.learningInsights ?? null, instruction: item.instructionMarkdown ?? null,
          minutes: minutesOf(item), prompt: item.assignment?.prompt ?? null, rubric: item.assignment?.rubric ?? null,
          readings: readings.get(item.key) ?? [],
        };
        const before = current.get(row.id) ?? {};
        const changed = Object.keys(wanted).filter((field) => normalizedJson(before[field]) !== normalizedJson(wanted[field]));
        if (!changed.length) continue;
        lessons++;
        for (const field of changed) changes[field] = (changes[field] ?? 0) + 1;
        if (!apply) continue;
        await client.query(
          `UPDATE module_items SET topic_bullets = $1::jsonb, learning_insights = $2::jsonb, instruction_markdown = $3,
             target_duration_minutes = $4, reading_resources = $5::jsonb WHERE id = $6`,
          [JSON.stringify(wanted.outline), wanted.insights && JSON.stringify(wanted.insights), wanted.instruction, wanted.minutes,
            JSON.stringify(wanted.readings), row.id]);
        if (item.assignment) {
          await client.query("UPDATE assignments SET prompt = $1, rubric = $2::jsonb WHERE module_item_id = $3",
            [item.assignment.prompt, JSON.stringify(item.assignment.rubric), row.id]);
        }
      }
      await client.query(apply ? "COMMIT" : "ROLLBACK");
      totals.courses++;
      totals.lessonsChanged += lessons;
      console.log(code.padEnd(12), `${lessons} lessons changed`, Object.entries(changes).map(([field, count]) => `${field} ${count}`).join(", "));
    } catch (error) {
      // A lost connection rolls back by itself. Its message says more than the failed ROLLBACK.
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    }
  }
  console.log(apply ? "Applied:" : "Trial run, nothing written:", JSON.stringify(totals));
  return totals;
}

async function main() {
  const args = process.argv.slice(2);
  const codes = args.filter((arg) => /^PL-[A-Z0-9]+-\d+$/.test(arg));
  const unknown = args.filter((arg) => !codes.includes(arg) && !["--apply", "--dry-run", "--texts"].includes(arg));
  if (unknown.length || (args.includes("--apply") && args.includes("--dry-run"))) {
    throw new Error("Expected --dry-run or --apply, and optional course codes.");
  }
  const { bundles, issues } = validateAllCourseBundles();
  if (issues.length) throw new Error("Fix the course files first: npm run validate:content");
  const missing = codes.filter((code) => !bundles.some(({ course }) => course.code === code));
  if (missing.length) throw new Error(`No course file has the code ${missing.join(", ")}.`);
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await (args.includes("--texts") ? syncTexts : syncQuizzes)(client, codes.length ? bundles.filter(({ course }) => codes.includes(course.code)) : bundles, args.includes("--apply"));
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Course sync failed:", message.includes("://") ? "check DATABASE_URL" : message);
    process.exitCode = 1;
  });
}
