import "dotenv/config";
import { db } from "@/db";
import { courses } from "@/db/schema";
async function seed() {
  await db.insert(courses).values({
    code: "PL-DEMO-101", slug: "pl-demo-101", title: "Introduction to PL Tutor",
    summary: "An introduction to the PL Academy learning workspace.",
    category: "Science", language: "English", totalHours: 2, isPublished: true,
  }).onConflictDoNothing({ target: courses.code });
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$client.end());
