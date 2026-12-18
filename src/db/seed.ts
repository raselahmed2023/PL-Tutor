import "./load-env";
import { createHash } from "node:crypto";
import { eq, or, sql } from "drizzle-orm";
import { validateAllCourseBundles, type CourseBundle } from "../lib/course-content";
import { defaultMinutes } from "./seed-builders";
import {
  assignments, badges, certificates, classVideos, courses, db,
  missions, moduleItems, modules, quizzes, user,
} from "./index";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DEMO_CODE = "PL-DEMO-101";
const DEMO_STUDENT_CODE = "PLA-2026-0412";
const DEMO_LEARNER_NAME = "Demo Learner";
const DEMO_LEARNER_EMAIL = "demo.learner@pl-academy.example";
const DEMO_TRACKING_NUMBER = "PLA-2026-DEMO-00101";
const DEMO_PROOF_URLS = [
  "https://github.com/pl-academy/pl-demo-101-capstone",
  "https://pl-academy-demo.github.io/pl-demo-101-capstone/",
];

async function seedCourseBundle(tx: Tx, bundle: CourseBundle) {
  const { course, videos, readings, quizzes: quizBundle } = bundle;
  const courseValues = {
    code: course.code,
    slug: course.slug,
    category: course.category,
    title: course.title,
    summary: course.summary,
    language: course.language,
    totalHours: course.totalHours,
    hasDualTrack: course.hasDualTrack,
    maxPlaybackSpeed: course.maxPlaybackSpeed,
    dripHourLocal: course.dripHourLocal,
    enabledPlugins: course.enabledPlugins,
    roadmapMetadata: course.roadmapMetadata ?? {},
    isPublished: course.isPublished,
  } satisfies typeof courses.$inferInsert;

  const [dbCourse] = await tx.insert(courses).values(courseValues)
    .onConflictDoNothing({ target: courses.code })
    .returning({ id: courses.id });
  if (!dbCourse) return null;

  const missionValues = course.missions.map((mission, index) => ({
    courseId: dbCourse.id,
    orderIndex: index + 1,
    title: mission.title,
    trackKey: mission.trackKey,
    isBonusReward: mission.isBonusReward,
  }));
  const missionRows = await tx.insert(missions).values(missionValues)
    .onConflictDoUpdate({
      target: [missions.courseId, missions.trackKey, missions.orderIndex],
      set: { title: sql`excluded.title`, isBonusReward: sql`excluded.is_bonus_reward` },
    })
    .returning({ id: missions.id, trackKey: missions.trackKey, orderIndex: missions.orderIndex });

  const missionIdByKey = new Map(missionRows.map((row) => [`${row.trackKey}:${row.orderIndex}`, row.id]));
  const missionKeyByTitle = new Map(course.missions.map((m, i) => [m.title, `${m.trackKey}:${i + 1}`]));

  const moduleValues = course.modules.map((mod) => {
    const missionKey = missionKeyByTitle.get(mod.mission);
    const missionId = missionKey ? missionIdByKey.get(missionKey) : undefined;
    if (!missionId) throw new Error(`Unknown mission "${mod.mission}" in ${course.code}.`);
    return {
      courseId: dbCourse.id,
      missionId,
      orderIndex: mod.orderIndex,
      title: mod.title,
      isCareerPrep: mod.isCareerPrep,
      learningObjectives: mod.learningObjectives,
    };
  });
  const moduleRows = await tx.insert(modules).values(moduleValues)
    .onConflictDoUpdate({
      target: [modules.courseId, modules.orderIndex],
      set: {
        missionId: sql`excluded.mission_id`,
        title: sql`excluded.title`,
        isCareerPrep: sql`excluded.is_career_prep`,
        learningObjectives: sql`excluded.learning_objectives`,
      },
    })
    .returning({ id: modules.id, orderIndex: modules.orderIndex });
  const moduleIdByOrder = new Map(moduleRows.map((row) => [row.orderIndex, row.id]));

  const videosByKey = new Map(videos.items.map((entry) => [entry.itemKey, entry]));
  const readingsByKey = new Map(readings.items.map((entry) => [entry.itemKey, entry.resources]));
  const quizzesByKey = new Map(quizBundle.quizzes.map((entry) => [entry.itemKey, entry]));

  const flatItems = course.modules.flatMap((mod) => {
    const moduleId = moduleIdByOrder.get(mod.orderIndex);
    if (!moduleId) throw new Error(`Missing module ${mod.orderIndex} in ${course.code}.`);
    return mod.items.map((item) => ({ moduleId, item }));
  });

  if (flatItems.length) {
    const itemValues = flatItems.map(({ moduleId, item }) => ({
      moduleId,
      orderIndex: item.orderIndex,
      itemType: item.itemType,
      title: item.title,
      targetDurationMinutes: item.targetDurationMinutes ?? defaultMinutes(item.itemType),
      topicBullets: item.topicBullets ?? [],
      learningInsights: item.learningInsights ?? null,
      instructionMarkdown: item.instructionMarkdown ?? null,
      pluginData: item.pluginData ?? null,
      readingResources: readingsByKey.get(item.key) ?? [],
      sourcing: videosByKey.get(item.key)?.sourcing ?? null,
    }));
    const insertedItems = await tx.insert(moduleItems).values(itemValues)
      .onConflictDoUpdate({
        target: [moduleItems.moduleId, moduleItems.orderIndex],
        set: {
          itemType: sql`excluded.item_type`,
          title: sql`excluded.title`,
          targetDurationMinutes: sql`excluded.target_duration_minutes`,
          topicBullets: sql`excluded.topic_bullets`,
          learningInsights: sql`excluded.learning_insights`,
          instructionMarkdown: sql`excluded.instruction_markdown`,
          pluginData: sql`excluded.plugin_data`,
          readingResources: sql`excluded.reading_resources`,
          sourcing: sql`excluded.sourcing`,
        },
      })
      .returning({ id: moduleItems.id, moduleId: moduleItems.moduleId, orderIndex: moduleItems.orderIndex });
    const itemIdByKey = new Map(insertedItems.map((row) => [`${row.moduleId}:${row.orderIndex}`, row.id]));

    const quizRows: Array<typeof quizzes.$inferInsert> = [];
    const assignmentRows: Array<typeof assignments.$inferInsert> = [];
    const videoRows: Array<typeof classVideos.$inferInsert> = [];

    for (const { moduleId, item } of flatItems) {
      const moduleItemId = itemIdByKey.get(`${moduleId}:${item.orderIndex}`);
      if (!moduleItemId) throw new Error(`Missing item "${item.title}" in ${course.code}.`);

      if (item.itemType === "quiz") {
        const quizData = quizzesByKey.get(item.key);
        if (!quizData) throw new Error(`Missing quiz data for "${item.key}" in ${course.code}.`);
        quizRows.push({
          moduleItemId,
          questionBank: quizData.questions,
          passThreshold: quizData.passThreshold,
        });
      }
      if (item.assignment) {
        assignmentRows.push({
          moduleItemId,
          courseId: dbCourse.id,
          type: item.assignment.type,
          prompt: item.assignment.prompt,
          rubric: item.assignment.rubric,
        });
      }
      const videoData = videosByKey.get(item.key);
      if (videoData?.videos.length) {
        for (const video of videoData.videos) {
          videoRows.push({
            moduleItemId,
            orderIndex: video.orderIndex,
            title: video.title,
            youtubeVideoId: video.youtubeVideoId,
            durationSeconds: video.durationSeconds,
            youtubeStatus: video.youtubeStatus,
            fallbackSuggestions: videoData.fallbackSuggestions,
            metadata: video.metadata ?? null,
          });
        }
      }
    }

    if (quizRows.length) {
      await tx.insert(quizzes).values(quizRows).onConflictDoUpdate({
        target: quizzes.moduleItemId,
        set: { questionBank: sql`excluded.question_bank`, passThreshold: sql`excluded.pass_threshold` },
      });
    }
    if (assignmentRows.length) {
      await tx.insert(assignments).values(assignmentRows).onConflictDoNothing({ target: assignments.moduleItemId });
    }
    if (videoRows.length) {
      await tx.insert(classVideos).values(videoRows)
        .onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });
    }
  }

  return dbCourse.id;
}

async function seedDemoLearnerAndCertificate(tx: Tx, courseId: string) {
  const [existingUser] = await tx.select({ id: user.id }).from(user)
    .where(or(eq(user.studentCode, DEMO_STUDENT_CODE), eq(user.email, DEMO_LEARNER_EMAIL))).limit(1);
  if (existingUser) return;

  const [demoUser] = await tx.insert(user).values({
    studentCode: DEMO_STUDENT_CODE, name: DEMO_LEARNER_NAME, email: DEMO_LEARNER_EMAIL,
    emailVerified: true, role: "learner",
  }).returning({ id: user.id });
  const [demoCourse] = await tx.select().from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!demoUser || !demoCourse) throw new Error("Failed to resolve demo learner or demo course.");

  const startDate = "2026-12-01", finishedDate = "2026-12-10";
  const issuedAt = new Date("2026-12-10T12:00:00.000Z");
  const awardedAt = new Date("2026-12-10T12:05:00.000Z");
  const sha256Hash = createHash("sha256").update(JSON.stringify({
    tracking_number: DEMO_TRACKING_NUMBER, user_id: demoUser.id, course_id: demoCourse.id,
    course_code: demoCourse.code, start_date: startDate, finished_date: finishedDate,
    quiz_avg_percent: 95, on_time_rate_percent: 100,
  })).digest("hex");

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}`;
  const openBadgeJson = {
    "@context": ["https://www.w3.org/ns/credentials/v2", "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json"],
    id: `${baseUrl}/api/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}/badge.json`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    name: demoCourse.title, description: demoCourse.summary, validFrom: issuedAt.toISOString(),
    issuer: { id: `${baseUrl}/`, type: ["Profile"], name: "PL Academy", url: baseUrl },
    credentialSubject: {
      id: verifyUrl, type: ["AchievementSubject"], name: DEMO_LEARNER_NAME,
      identifier: [{ type: "IdentityObject", identityHash: sha256Hash, identityType: "sha256Hash", hashed: true }],
      achievement: {
        id: `${verifyUrl}#achievement`, type: ["Achievement"], name: demoCourse.title, description: demoCourse.summary,
        criteria: { narrative: "Completed all required modules, passed every module quiz at 90% or above, and completed the final capstone project." },
        creator: { id: `${baseUrl}/`, type: ["Profile"], name: "PL Academy" },
      },
    },
  };

  await tx.insert(certificates).values({
    trackingNumber: DEMO_TRACKING_NUMBER, userId: demoUser.id, courseId: demoCourse.id,
    courseCode: demoCourse.code, selectedTrack: null, totalHours: demoCourse.totalHours,
    startDate, finishedDate, quizAvgPercent: 95, onTimeRatePercent: 100,
    sha256Hash, openBadgeJson, capstoneProofUrls: DEMO_PROOF_URLS, issuedAt,
  }).onConflictDoUpdate({
    target: certificates.trackingNumber,
    set: { sha256Hash, openBadgeJson, issuedAt },
  });

  const [admin] = await tx.select({ id: user.id }).from(user).where(eq(user.role, "admin")).limit(1);
  const awardedByAdminId = admin?.id ?? demoUser.id;
  await tx.insert(badges).values({
    userId: demoUser.id, courseId: demoCourse.id, badgeType: "hands_on_experience", awardedByAdminId, awardedAt,
  }).onConflictDoUpdate({
    target: [badges.userId, badges.courseId, badges.badgeType],
    set: { awardedByAdminId, awardedAt },
  });
}

async function seed() {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL ?? "").hostname);
  if (!local || process.env.NODE_ENV === "production") throw Error("Use an isolated local development database.");

  const { bundles, issues } = validateAllCourseBundles();
  if (issues.length) {
    throw new Error(`Invalid course content bundles (${issues[0].course}/${issues[0].file}: ${issues[0].message})`);
  }

  const coursesFlag = process.argv.find((arg) => arg.startsWith("--courses="));
  const selectedCodes = coursesFlag
    ? new Set(coursesFlag.slice("--courses=".length).split(",").map((c) => c.trim()).filter(Boolean))
    : undefined;
  if (selectedCodes) {
    const knownCodes = new Set(bundles.map((b) => b.course.code));
    for (const code of selectedCodes) {
      if (!knownCodes.has(code)) throw new Error(`Unknown course code "${code}"`);
    }
  }

  const includeDrafts = process.argv.includes("--drafts");
  await db.transaction(async (tx) => {
    for (const bundle of bundles) {
      const { code, isPublished } = bundle.course;
      const shouldSeed = selectedCodes
        ? selectedCodes.has(code)
        : isPublished || includeDrafts;
      if (!shouldSeed) continue;

      const insertedId = await seedCourseBundle(tx, bundle);
      if (insertedId && code === DEMO_CODE) {
        await seedDemoLearnerAndCertificate(tx, insertedId);
      }
    }
  });
  console.log("Local seed complete. Existing courses preserved.");
}

seed().catch((error) => {
  console.error("Local seed failed.", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}).finally(() => db.$client.end());
