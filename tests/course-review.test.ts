import assert from "node:assert/strict";
import test from "node:test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "../src/db/schema";
import { courseQuality, curriculumRevision } from "../src/server/course-quality";

test("Course review serializes reads on one pg client and stops immediately for missing courses", async t => {
  // This client is never connected. Return rows in the order selected by Drizzle.
  const client = new Client();
  const executor = drizzle(client, { schema });
  let pending = false;
  let count = 0;
  let missing = false;
  t.mock.method(client, "query", async (query: { text: string }) => {
    assert.equal(pending, false, "two statements overlapped on one client");
    pending = true;
    count++;
    await new Promise(resolve => setImmediate(resolve));
    pending = false;
    assert.match(query.text, /^select /i);
    if (missing) return { rows: [] };
    if (query.text.includes('from "courses"')) return {
      rows: [["course", "SQL", "PL-SQL-101", "sql", "Science", "An introduction", 8, "English", false, [], 2, null, false, 21]],
    };
    if (query.text.includes('from "modules"')) return { rows: [["mod", "course", null, 1, "Queries", false, ["Use joins"]]] };
    if (query.text.includes('from "module_items"')) return {
      rows: [1, 2].map(index => ["q" + index, "mod", "Queries", index, "Checkpoint", "quiz", [], 20, null, null,
        null, null, [], 90, null, null, null, null]),
    };
    return { rows: [] };
  });
  const { revision, issues, ...data } = await courseQuality("course", executor);
  assert.equal(count, 5);
  assert.ok(issues.some(issue => issue.includes("one checkpoint per module")));
  assert.equal(revision, curriculumRevision(data));
  assert.notEqual(revision, curriculumRevision({ ...data, course: { ...data.course, language: "Bangla" } }));
  missing = true;
  await assert.rejects(courseQuality("missing", executor), /COURSE_NOT_FOUND/);
  assert.equal(count, 6);
});
