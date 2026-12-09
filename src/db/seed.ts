import "dotenv/config";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { eq } from "drizzle-orm";

async function seed() {
  const existing = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.code, "PL-DEMO-101"))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(courses).values({
      code: "PL-DEMO-101",
      title: "Introduction to PL Tutor",
      description:
        "A demo course to help students and tutors get started with the PL Tutor learning platform.",
      isPublished: true,
    });
  }

  console.info("Seed complete: PL-DEMO-101 is available.");
  await db.$client.end();
}

seed().catch(async (error: unknown) => {
  console.error("Database seed failed:", error);
  await db.$client.end();
  process.exitCode = 1;
});
