import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { nanoid } from "nanoid";
import { Client } from "pg";
import { courseVideoHours } from "../src/lib/course-hours";

export interface PromoteOptions {
  apply: boolean;
  dryRun: boolean;
  publish: boolean;
  codes: string[];
}

export interface StagedVideoRow {
  courseCode: string;
  moduleOrder: number;
  itemOrder: number;
  itemType: string;
  itemTitle: string;
  sourcing: unknown;
  orderIndex: number;
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
  youtubeStatus: string;
  fallbackSuggestions: unknown;
  metadata: unknown;
}

export function parsePromoteOptions(args: string[]): PromoteOptions {
  let apply = false;
  let explicitDryRun = false;
  let publish = false;
  const codes: string[] = [];

  for (const arg of args) {
    if (arg === "--apply") {
      apply = true;
    } else if (arg === "--dry-run") {
      explicitDryRun = true;
    } else if (arg === "--publish") {
      publish = true;
    } else if (/^PL-[A-Z0-9]+-\d+$/.test(arg)) {
      codes.push(arg);
    } else if (arg.startsWith("--courses=")) {
      const list = arg.slice("--courses=".length).split(",").map((s) => s.trim()).filter(Boolean);
      if (!list.length || list.some((code) => !/^PL-[A-Z0-9]+-\d+$/.test(code))) {
        throw new Error("Invalid --courses filter for promote.");
      }
      codes.push(...list);
    } else {
      throw new Error(`Unsupported promote option "${arg}". Expected --dry-run, --apply, --publish, or course codes.`);
    }
  }

  if (apply && explicitDryRun) {
    throw new Error("Use either --dry-run or --apply, not both.");
  }
  if (publish && !codes.length) throw new Error("Name the courses that --publish should show to learners.");

  return {
    apply,
    dryRun: !apply,
    publish,
    codes: [...new Set(codes)],
  };
}

/** Lessons can sit at different positions in the two databases, so they are matched by course, type and title. */
export function buildSessionNaturalKey(courseCode: string, itemType: string, itemTitle: string) {
  return `${courseCode}:${itemType}:${itemTitle.trim()}`;
}

export function normalizedJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(normalizedJson).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, entryValue]) => `${JSON.stringify(key)}:${normalizedJson(entryValue)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function videosEqual(
  existing: Array<{
    order_index: number;
    title: string;
    youtube_video_id: string;
    duration_seconds: number;
    youtube_status: string;
    fallback_suggestions: unknown;
    metadata: unknown;
  }>,
  incoming: StagedVideoRow[],
) {
  if (existing.length !== incoming.length) return false;
  const sortedExisting = [...existing].sort((a, b) => a.order_index - b.order_index);
  const sortedIncoming = [...incoming].sort((a, b) => a.orderIndex - b.orderIndex);
  return sortedIncoming.every((row, index) => {
    const prior = sortedExisting[index];
    return (
      prior.order_index === row.orderIndex &&
      prior.title === row.title &&
      prior.youtube_video_id === row.youtubeVideoId &&
      prior.duration_seconds === row.durationSeconds &&
      prior.youtube_status === row.youtubeStatus &&
      normalizedJson(prior.fallback_suggestions) === normalizedJson(row.fallbackSuggestions) &&
      normalizedJson(prior.metadata) === normalizedJson(row.metadata)
    );
  });
}

async function assertTargetSchemaReady(target: Client) {
  const cols = await target.query<{ table_name: string; column_name: string }>(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('courses','missions','modules','module_items','quizzes','assignments','class_videos','enrollments')
  `);
  const have = new Set(cols.rows.map((r) => `${r.table_name}.${r.column_name}`));
  for (const required of [
    "enrollments.active_item_id",
    "module_items.sourcing",
    "module_items.reading_resources",
    "class_videos.metadata",
  ]) {
    if (!have.has(required)) {
      throw new Error(`Target DB missing ${required}. Run "npm run db:migrate" before promoting.`);
    }
  }
}

type Write = (sql: string, params: unknown[]) => Promise<unknown>;

/** Adds the courses that the target doesn't have yet. Existing ones are only published, and only when asked. */
async function copyMissingCourses(
  staging: Client,
  target: Client,
  write: Write,
  codesToEnsure: readonly string[],
  publishNew: boolean,
) {
  const summary = { added: [] as string[], publishedExisting: [] as string[], existingKept: [] as string[] };

  const stagedCourses = await staging.query<{
    id: string;
    code: string;
    slug: string;
    category: string;
    title: string;
    summary: string;
    language: string;
    total_hours: number;
    has_dual_track: boolean;
    max_playback_speed: number;
    drip_hour_local: number;
    enabled_plugins: unknown;
    roadmap_metadata: unknown;
    is_published: boolean;
  }>(`SELECT * FROM courses WHERE code = ANY($1) ORDER BY code`, [[...codesToEnsure]]);
  const unknown = codesToEnsure.filter((code) => !stagedCourses.rows.some((course) => course.code === code));
  if (unknown.length) throw new Error(`The staging database has no course ${unknown.join(", ")}.`);

  for (const course of stagedCourses.rows) {
    const existing = await target.query<{ id: string; is_published: boolean }>(
      `SELECT id, is_published FROM courses WHERE code = $1 LIMIT 1`,
      [course.code],
    );
    if (existing.rowCount && existing.rows[0]) {
      if (publishNew && !existing.rows[0].is_published) {
        await write(`UPDATE courses SET is_published = true WHERE id = $1`, [existing.rows[0].id]);
        summary.publishedExisting.push(course.code);
      } else {
        summary.existingKept.push(course.code);
      }
      continue;
    }

    const newCourseId = nanoid();
    await write(
      `INSERT INTO courses (
        id, code, slug, category, title, summary, language, total_hours,
        has_dual_track, max_playback_speed, drip_hour_local, enabled_plugins,
        roadmap_metadata, is_published, created_by_admin_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,NULL)`,
      [
        newCourseId,
        course.code,
        course.slug,
        course.category,
        course.title,
        course.summary,
        course.language,
        course.total_hours,
        course.has_dual_track,
        course.max_playback_speed,
        course.drip_hour_local,
        JSON.stringify(course.enabled_plugins ?? []),
        JSON.stringify(course.roadmap_metadata ?? {}),
        publishNew ? true : course.is_published,
      ],
    );

    const stagedMissions = await staging.query<{
      id: string;
      order_index: number;
      title: string;
      track_key: string;
      is_bonus_reward: boolean;
    }>(`SELECT id, order_index, title, track_key, is_bonus_reward FROM missions WHERE course_id = $1 ORDER BY order_index`, [course.id]);

    const missionIdMap = new Map<string, string>();
    for (const mission of stagedMissions.rows) {
      const targetMissionId = nanoid();
      missionIdMap.set(mission.id, targetMissionId);
      await write(
        `INSERT INTO missions (id, course_id, order_index, title, track_key, is_bonus_reward)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [targetMissionId, newCourseId, mission.order_index, mission.title, mission.track_key, mission.is_bonus_reward],
      );
    }

    const stagedModules = await staging.query<{
      id: string;
      mission_id: string | null;
      order_index: number;
      title: string;
      is_career_prep: boolean;
      learning_objectives: unknown;
    }>(`SELECT id, mission_id, order_index, title, is_career_prep, learning_objectives FROM modules WHERE course_id = $1 ORDER BY order_index`, [course.id]);

    const moduleIdMap = new Map<string, string>();
    for (const mod of stagedModules.rows) {
      const targetModuleId = nanoid();
      moduleIdMap.set(mod.id, targetModuleId);
      const targetMissionId = mod.mission_id ? (missionIdMap.get(mod.mission_id) ?? null) : null;
      await write(
        `INSERT INTO modules (id, course_id, mission_id, order_index, title, is_career_prep, learning_objectives)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [
          targetModuleId,
          newCourseId,
          targetMissionId,
          mod.order_index,
          mod.title,
          mod.is_career_prep,
          JSON.stringify(mod.learning_objectives ?? []),
        ],
      );
    }

    const stagedItems = await staging.query<{
      id: string;
      module_id: string;
      order_index: number;
      item_type: string;
      title: string;
      target_duration_minutes: number;
      topic_bullets: unknown;
      learning_insights: unknown;
      instruction_markdown: string | null;
      plugin_data: unknown;
      reading_resources: unknown;
      sourcing: unknown;
    }>(
      `SELECT i.*
       FROM module_items i
       JOIN modules m ON m.id = i.module_id
       WHERE m.course_id = $1
       ORDER BY m.order_index, i.order_index`,
      [course.id],
    );

    const itemIdMap = new Map<string, string>();
    for (const item of stagedItems.rows) {
      const targetItemId = nanoid();
      const targetModuleId = moduleIdMap.get(item.module_id);
      if (!targetModuleId) throw new Error(`Missing mapped module for item "${item.title}" in ${course.code}.`);
      itemIdMap.set(item.id, targetItemId);
      await write(
        `INSERT INTO module_items (
          id, module_id, order_index, item_type, title, target_duration_minutes,
          topic_bullets, learning_insights, instruction_markdown, plugin_data, reading_resources, sourcing
        ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10::jsonb,$11::jsonb,$12::jsonb)`,
        [
          targetItemId,
          targetModuleId,
          item.order_index,
          item.item_type,
          item.title,
          item.target_duration_minutes,
          JSON.stringify(item.topic_bullets ?? []),
          item.learning_insights === null ? null : JSON.stringify(item.learning_insights),
          item.instruction_markdown,
          item.plugin_data === null ? null : JSON.stringify(item.plugin_data),
          JSON.stringify(item.reading_resources ?? []),
          item.sourcing === null ? null : JSON.stringify(item.sourcing),
        ],
      );
    }

    const stagedQuizzes = await staging.query<{
      module_item_id: string;
      question_bank: unknown;
      pass_threshold: number;
    }>(
      `SELECT q.module_item_id, q.question_bank, q.pass_threshold
       FROM quizzes q
       JOIN module_items i ON i.id = q.module_item_id
       JOIN modules m ON m.id = i.module_id
       WHERE m.course_id = $1`,
      [course.id],
    );
    for (const quiz of stagedQuizzes.rows) {
      const targetItemId = itemIdMap.get(quiz.module_item_id);
      if (!targetItemId) continue;
      await write(
        `INSERT INTO quizzes (id, module_item_id, question_bank, pass_threshold)
         VALUES ($1,$2,$3::jsonb,$4)`,
        [nanoid(), targetItemId, JSON.stringify(quiz.question_bank ?? []), quiz.pass_threshold],
      );
    }

    const stagedAssignments = await staging.query<{
      module_item_id: string;
      type: string;
      prompt: string;
      rubric: unknown;
    }>(
      `SELECT a.module_item_id, a.type, a.prompt, a.rubric
       FROM assignments a
       WHERE a.course_id = $1`,
      [course.id],
    );
    for (const assignment of stagedAssignments.rows) {
      const targetItemId = itemIdMap.get(assignment.module_item_id);
      if (!targetItemId) continue;
      await write(
        `INSERT INTO assignments (id, module_item_id, course_id, type, prompt, rubric)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [nanoid(), targetItemId, newCourseId, assignment.type, assignment.prompt, JSON.stringify(assignment.rubric ?? [])],
      );
    }

    summary.added.push(course.code);
  }

  return summary;
}

export async function runPromote(
  stagingUrl: string,
  targetUrl: string,
  args: string[],
) {
  const options = parsePromoteOptions(args);
  if (!stagingUrl || !targetUrl) {
    throw new Error("Both STAGING_DATABASE_URL and TARGET_DATABASE_URL are required.");
  }
  if (stagingUrl === targetUrl) {
    throw new Error("Refusing to promote staging database onto itself.");
  }

  const staging = new Client({ connectionString: stagingUrl });
  const target = new Client({ connectionString: targetUrl });
  await staging.connect();
  await target.connect();

  try {
    await assertTargetSchemaReady(target);

    const codes = options.codes.length ? options.codes
      : (await staging.query<{ code: string }>("SELECT code FROM courses ORDER BY code")).rows.map((row) => row.code);

    // A trial run skips every write, and the database refuses any that slip through. It never locks live rows.
    const write: Write = async (sql, params) => { if (options.apply) await target.query(sql, params); };
    await target.query(options.apply ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      const courseSummary = await copyMissingCourses(staging, target, write, codes, options.publish);

      const stagedVideos = await staging.query<{
        course_code: string;
        module_order: number;
        item_order: number;
        item_type: string;
        item_title: string;
        sourcing: unknown;
        order_index: number;
        title: string;
        youtube_video_id: string;
        duration_seconds: number;
        youtube_status: string;
        fallback_suggestions: unknown;
        metadata: unknown;
      }>(
        `SELECT c.code AS course_code,
                m.order_index AS module_order,
                i.order_index AS item_order,
                i.item_type,
                i.title AS item_title,
                i.sourcing,
                v.order_index,
                v.title,
                v.youtube_video_id,
                v.duration_seconds,
                v.youtube_status,
                v.fallback_suggestions,
                v.metadata
         FROM class_videos v
         JOIN module_items i ON i.id = v.module_item_id
         JOIN modules m ON m.id = i.module_id
         JOIN courses c ON c.id = m.course_id
         WHERE v.youtube_status = 'active'
           AND COALESCE(i.sourcing->>'status', '') NOT IN ('needs_review', 'review', 'pending')
           ${options.codes.length ? "AND c.code = ANY($1)" : ""}
         ORDER BY c.code, m.order_index, i.order_index, v.order_index`,
        options.codes.length ? [options.codes] : [],
      );

      const grouped = new Map<string, StagedVideoRow[]>();
      for (const row of stagedVideos.rows) {
        const key = buildSessionNaturalKey(row.course_code, row.item_type, row.item_title);
        const list = grouped.get(key) ?? [];
        list.push({
          courseCode: row.course_code,
          moduleOrder: row.module_order,
          itemOrder: row.item_order,
          itemType: row.item_type,
          itemTitle: row.item_title,
          sourcing: row.sourcing,
          orderIndex: row.order_index,
          title: row.title,
          youtubeVideoId: row.youtube_video_id,
          durationSeconds: row.duration_seconds,
          youtubeStatus: row.youtube_status,
          fallbackSuggestions: row.fallback_suggestions,
          metadata: row.metadata,
        });
        grouped.set(key, list);
      }

      const targetItems = await target.query<{
        id: string;
        course_code: string;
        module_order: number;
        item_order: number;
        item_type: string;
        title: string;
        reading_resources: unknown;
        sourcing: unknown;
      }>(
        `SELECT i.id,
                c.code AS course_code,
                m.order_index AS module_order,
                i.order_index AS item_order,
                i.item_type,
                i.title,
                i.reading_resources,
                i.sourcing
         FROM module_items i
         JOIN modules m ON m.id = i.module_id
         JOIN courses c ON c.id = m.course_id
         WHERE i.item_type IN ('class', 'conceptual_session')`,
      );
      const targetItemByKey = new Map<string, (typeof targetItems.rows)[number]>();
      for (const row of targetItems.rows) {
        const key = buildSessionNaturalKey(row.course_code, row.item_type, row.title);
        if (targetItemByKey.has(key)) throw new Error(`Two live lessons share the title "${row.title}" in ${row.course_code}.`);
        targetItemByKey.set(key, row);
      }

      const targetVideoRows = await target.query<{
        module_item_id: string;
        order_index: number;
        title: string;
        youtube_video_id: string;
        duration_seconds: number;
        youtube_status: string;
        fallback_suggestions: unknown;
        metadata: unknown;
      }>(`SELECT module_item_id, order_index, title, youtube_video_id, duration_seconds, youtube_status, fallback_suggestions, metadata FROM class_videos`);
      const targetVideosByItem = new Map<string, typeof targetVideoRows.rows>();
      for (const row of targetVideoRows.rows) {
        const list = targetVideosByItem.get(row.module_item_id) ?? [];
        list.push(row);
        targetVideosByItem.set(row.module_item_id, list);
      }

      let sessionsMatched = 0;
      let sessionsUnchanged = 0;
      let sessionsUpdated = 0;
      let videosUpserted = 0;
      let videosRemoved = 0;
      const sessionsUnmatched: string[] = [];

      for (const [key, incomingVideos] of grouped) {
        const targetItem = targetItemByKey.get(key);
        if (!targetItem) {
          sessionsUnmatched.push(key);
          continue;
        }
        sessionsMatched++;

        const existingVideos = targetVideosByItem.get(targetItem.id) ?? [];
        const sourcingMatches =
          normalizedJson(targetItem.sourcing) === normalizedJson(incomingVideos[0].sourcing);
        if (sourcingMatches && videosEqual(existingVideos, incomingVideos)) {
          sessionsUnchanged++;
          continue;
        }

        sessionsUpdated++;
        for (const video of incomingVideos) {
          await write(
            `INSERT INTO class_videos (
              id, module_item_id, order_index, title, youtube_video_id,
              duration_seconds, youtube_status, fallback_suggestions, metadata
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb)
            ON CONFLICT (module_item_id, order_index) DO UPDATE SET
              title = excluded.title,
              youtube_video_id = excluded.youtube_video_id,
              duration_seconds = excluded.duration_seconds,
              youtube_status = excluded.youtube_status,
              fallback_suggestions = excluded.fallback_suggestions,
              metadata = excluded.metadata`,
            [
              nanoid(),
              targetItem.id,
              video.orderIndex,
              video.title,
              video.youtubeVideoId,
              video.durationSeconds,
              video.youtubeStatus,
              JSON.stringify(video.fallbackSuggestions ?? []),
              video.metadata === null ? null : JSON.stringify(video.metadata),
            ],
          );
          videosUpserted++;
        }

        videosRemoved += existingVideos.filter((old) => !incomingVideos.some((video) => video.orderIndex === old.order_index)).length;
        await write(
          `DELETE FROM class_videos WHERE module_item_id = $1 AND NOT (order_index = ANY($2::int[]))`,
          [targetItem.id, incomingVideos.map((video) => video.orderIndex)],
        );

        await write(
          `UPDATE module_items SET sourcing = $1::jsonb WHERE id = $2`,
          [
            incomingVideos[0].sourcing === null ? null : JSON.stringify(incomingVideos[0].sourcing),
            targetItem.id,
          ],
        );
      }

      // The hours on a course card are the length of the videos that learners now have.
      const lengths = new Map<string, Parameters<typeof courseVideoHours>[0]>();
      const lessonsWithOldVideos: string[] = [];
      for (const [key, item] of targetItemByKey) {
        if (!codes.includes(item.course_code)) continue;
        const incoming = grouped.get(key);
        const kept = targetVideosByItem.get(item.id) ?? [];
        if (!incoming && kept.length) lessonsWithOldVideos.push(key);
        lengths.set(item.course_code, [...(lengths.get(item.course_code) ?? []), ...(incoming
          ? incoming.map((video) => ({ durationSeconds: video.durationSeconds, metadata: video.metadata as Record<string, unknown> | null }))
          : kept.map((video) => ({ durationSeconds: video.duration_seconds, metadata: video.metadata as Record<string, unknown> | null })))]);
      }
      const hoursCorrected: string[] = [];
      const targetHours = await target.query<{ code: string; total_hours: number }>("SELECT code, total_hours FROM courses WHERE code = ANY($1)", [codes]);
      for (const { code, total_hours: before } of targetHours.rows) {
        const videos = lengths.get(code) ?? [];
        const hours = courseVideoHours(videos);
        if (!videos.length || hours === before) continue;
        hoursCorrected.push(`${code} ${before} -> ${hours}`);
        await write("UPDATE courses SET total_hours = $1 WHERE code = $2", [hours, code]);
      }

      const stagedReadings = await staging.query<{
        course_code: string;
        module_order: number;
        item_order: number;
        item_type: string;
        title: string;
        reading_resources: unknown;
      }>(
        `SELECT c.code AS course_code,
                m.order_index AS module_order,
                i.order_index AS item_order,
                i.item_type,
                i.title,
                i.reading_resources
         FROM module_items i
         JOIN modules m ON m.id = i.module_id
         JOIN courses c ON c.id = m.course_id
         WHERE i.item_type IN ('class', 'conceptual_session')
           AND jsonb_array_length(COALESCE(i.reading_resources, '[]'::jsonb)) > 0
           ${options.codes.length ? "AND c.code = ANY($1)" : ""}
         ORDER BY c.code, m.order_index, i.order_index`,
        options.codes.length ? [options.codes] : [],
      );

      let readingsMatched = 0;
      let readingsUnchanged = 0;
      let readingsUpdated = 0;
      for (const row of stagedReadings.rows) {
        const targetItem = targetItemByKey.get(buildSessionNaturalKey(row.course_code, row.item_type, row.title));
        if (!targetItem) continue;
        readingsMatched++;
        if (normalizedJson(targetItem.reading_resources) === normalizedJson(row.reading_resources)) {
          readingsUnchanged++;
          continue;
        }
        readingsUpdated++;
        await write(
          `UPDATE module_items SET reading_resources = $1::jsonb WHERE id = $2`,
          [JSON.stringify(row.reading_resources ?? []), targetItem.id],
        );
      }

      if (options.apply) {
        await target.query("COMMIT");
      } else {
        await target.query("ROLLBACK");
      }

      const report = {
        mode: options.apply ? "applied" : "dry-run",
        publishNewCourses: options.publish,
        coursesAdded: courseSummary.added,
        coursesPublished: courseSummary.publishedExisting,
        existingCoursesPreserved: courseSummary.existingKept,
        selectedSessionsInStaging: grouped.size,
        sessionsMatched,
        sessionsUnchanged,
        sessionsUpdated,
        videosUpserted,
        videosRemoved,
        readingsMatched,
        readingsUnchanged,
        readingsUpdated,
        hoursCorrected,
        sessionsUnmatchedCount: sessionsUnmatched.length,
        sessionsUnmatched: sessionsUnmatched.slice(0, 10),
        // Staging has no usable video for these lessons, so the target keeps its own.
        lessonsWithOldVideosCount: lessonsWithOldVideos.length,
        lessonsWithOldVideos: lessonsWithOldVideos.slice(0, 10),
      };
      console.log(JSON.stringify(report, null, 2));
      return report;
    } catch (error) {
      // A lost connection rolls back by itself. Its message says more than the failed ROLLBACK.
      await target.query("ROLLBACK").catch(() => undefined);
      throw error;
    }
  } finally {
    await Promise.all([staging.end(), target.end()]);
  }
}

async function main() {
  const stagingUrl = process.env.STAGING_DATABASE_URL ?? "";
  const targetUrl = process.env.TARGET_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
  await runPromote(stagingUrl, targetUrl, process.argv.slice(2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("Promote failed:", error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
