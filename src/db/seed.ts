import "./load-env";
import { assignments, classVideos, courses, db, missions, moduleItems, modules, quizzes } from "./index";

function question(id: string, prompt: string, options: string[], correctIndex: number) {
  return { id, prompt, options, correctIndex };
}

const questionBank = [
  question("q1", "Two books have the same title. Which value identifies one edition?", ["Its year", "Its primary key", "Its author"], 1),
  question("q2", "Which table models books with multiple authors?", ["A duplicate books table", "One row for every title", "A book_authors junction table"], 2),
  question("q3", "Which join includes books with no loan records?", ["Books LEFT JOIN loans", "Books INNER JOIN loans", "Loans LEFT JOIN books"], 0),
  question("q4", "Which clause filters groups after counting their books?", ["WHERE", "HAVING", "ORDER BY"], 1),
  question("q5", "A book has two matching loan rows. How many joined rows does it produce?", ["Zero", "One", "Two"], 2),
  question("q6", "Which operator combines lists and removes duplicate rows?", ["UNION", "INTERSECT", "EXCEPT"], 0),
  question("q7", "Which expression counts books only once across repeated loans?", ["COUNT(*)", "SUM(book_id)", "COUNT(DISTINCT book_id)"], 2),
  question("q8", "What does a foreign key constraint validate?", ["Column display order", "A reference to an existing key", "Uniqueness of every child row"], 1),
  question("q9", "Which operator finds readers on both lists?", ["INTERSECT", "UNION ALL", "EXCEPT"], 0),
  question("q10", "How can a query return only readers with no loans?", ["Sort loans by date", "Count all readers", "Use NOT EXISTS with a correlated subquery"], 2),
  question("q11", "How can two copies of a title have separate loan histories?", ["Use the title as the loan key", "Give each copy its own key", "Store just the most recent loan"], 1),
  question("q12", "Which query groups loans for each reader?", ["GROUP BY reader_id", "ORDER BY reader_id", "LIMIT 1"], 0),
];

async function seed() {
  await db.transaction(async (tx) => {
    const course = {
      code: "PL-DEMO-101",
      slug: "pl-demo-101",
      title: "Relational Data for a Lending Library",
      summary: "Join a library catalog to its loan history and build a reproducible circulation report.",
      category: "Science",
      language: "English",
      totalHours: 5,
      isPublished: true,
    } satisfies typeof courses.$inferInsert;
    // Upsert by code so an existing course-only seed keeps its enrollments and ID.
    const [demo] = await tx.insert(courses).values(course)
      .onConflictDoUpdate({ target: courses.code, set: course }).returning({ id: courses.id });
    const mission = { courseId: demo.id, orderIndex: 1, title: "Build a library circulation report" };
    const [stage] = await tx.insert(missions).values(mission)
      .onConflictDoUpdate({ target: [missions.courseId, missions.trackKey, missions.orderIndex], set: mission })
      .returning({ id: missions.id });

    async function putModule(orderIndex: number, title: string, learningObjectives: string[]) {
      const values = { courseId: demo.id, missionId: stage.id, orderIndex, title, learningObjectives };
      const [row] = await tx.insert(modules).values(values)
        .onConflictDoUpdate({ target: [modules.courseId, modules.orderIndex], set: values })
        .returning({ id: modules.id });
      return row.id;
    }
    async function putItem(values: typeof moduleItems.$inferInsert) {
      const [row] = await tx.insert(moduleItems).values(values)
        .onConflictDoUpdate({ target: [moduleItems.moduleId, moduleItems.orderIndex], set: values })
        .returning({ id: moduleItems.id });
      return row.id;
    }

    const reading = await putModule(1, "Read relational data", ["Trace keys across tables", "Aggregate loan histories"]);
    const relating = await putItem({
      moduleId: reading, orderIndex: 1, itemType: "class", title: "Relate books, readers and loans",
      targetDurationMinutes: 120,
      topicBullets: ["Entity relationships", "Primary keys", "Foreign keys", "Nested queries", "Outer joins", "Set operations", "Grouped counts"],
      learningInsights: {
        whyLearn: "Joining on a title can silently double-count books that share a name.",
        practicalConnection: "A lending library needs to distinguish a title from each circulating copy.",
        applications: ["Circulation reports", "Inventory reconciliation", "Readership analysis"],
        outcome: "Join catalog and loan records without losing unborrowed books.",
      },
    });
    const gate = await putItem({
      moduleId: reading, orderIndex: 2, itemType: "quiz", title: "Relational query checkpoint", targetDurationMinutes: 15,
    });
    const quiz = { moduleItemId: gate, questionBank, passThreshold: 90 };
    await tx.insert(quizzes).values(quiz).onConflictDoUpdate({ target: quizzes.moduleItemId, set: quiz });

    const writing = await putModule(2, "Maintain the catalog", ["Update related records safely", "Reproduce a circulation report"]);
    const maintaining = await putItem({
      moduleId: writing, orderIndex: 1, itemType: "class", title: "Maintain a changing library catalog",
      targetDurationMinutes: 120,
      topicBullets: ["INSERT statements", "CSV import", "Foreign-key constraints", "Targeted updates", "Deletes", "Soft deletion", "Triggers"],
      learningInsights: {
        whyLearn: "Deleting a catalog record can orphan a loan and erase the evidence behind a report.",
        practicalConnection: "A library retires damaged copies while retaining their circulation histories.",
        applications: ["Catalog imports", "Audit logs", "Record retirement"],
        outcome: "Load new records and update a catalog while preserving its history.",
      },
    });

    // CS50 SQL (Carter Zenke), single-lecture assembly. Keep any later admin video replacements.
    await tx.insert(classVideos).values([
      { moduleItemId: relating, orderIndex: 1, title: "CS50 SQL — Relating", youtubeVideoId: "_2t18Hy9Z0Y", durationSeconds: 6100 },
      { moduleItemId: maintaining, orderIndex: 1, title: "CS50 SQL — Writing", youtubeVideoId: "BD08USRd2M8", durationSeconds: 6190 },
    ]).onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });

    const practice = await putItem({
      moduleId: writing, orderIndex: 2, itemType: "assignment", title: "Track a returned book", targetDurationMinutes: 25,
    });
    const capstone = await putItem({
      moduleId: writing, orderIndex: 3, itemType: "capstone", title: "Publish a library circulation report", targetDurationMinutes: 60,
    });
    await tx.insert(assignments).values([
      {
        moduleItemId: practice, courseId: demo.id, type: "optional_assignment",
        prompt: "Create sample books and loans tables, record a return, and submit the SQL and before/after query results.",
        rubric: [{ criterion: "Valid sample records", points: 30 }, { criterion: "Targeted update", points: 40 }, { criterion: "Verifiable results", points: 30 }],
      },
      {
        moduleItemId: capstone, courseId: demo.id, type: "final_capstone",
        prompt: "Submit a repository or written SQL script that recreates a catalog, loads loan records, and reports totals for every book, including books never borrowed.",
        rubric: [{ criterion: "Reproducible setup", points: 30 }, { criterion: "Correct circulation totals", points: 50 }, { criterion: "Documented edge cases", points: 20 }],
      },
    ]).onConflictDoNothing({ target: assignments.moduleItemId });
  });
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$client.end());
