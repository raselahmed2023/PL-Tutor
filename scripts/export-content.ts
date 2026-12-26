import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { getCoursesContentRoot, validateAllCourseBundles } from "../src/lib/course-content";
import { courseVideoHours } from "../src/lib/course-hours";
import { sanitizeReadingResources } from "../src/lib/reading-resources";

interface ExportOptions {
  dryRun: boolean;
  codes: string[];
}

export function parseExportContentOptions(args: string[]): ExportOptions {
  let dryRun = false;
  const codes: string[] = [];
  for (const arg of args) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (/^PL-[A-Z0-9]+-\d+$/.test(arg)) {
      codes.push(arg);
    } else if (arg.startsWith("--courses=")) {
      const list = arg.slice("--courses=".length).split(",").map((s) => s.trim()).filter(Boolean);
      if (!list.length || list.some((c) => !/^PL-[A-Z0-9]+-\d+$/.test(c))) {
        throw Error("Invalid --courses filter for export-content.");
      }
      codes.push(...list);
    } else {
      throw Error(`Unsupported export-content option "${arg}".`);
    }
  }
  return { dryRun, codes: [...new Set(codes)] };
}

/** YouTube descriptions often hold creators' contact details and are not used by the app, so exports leave them blank. */
export function withoutDescriptions<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutDescriptions) as T;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) =>
    [key, key === "description" && typeof entry === "string" ? "" : withoutDescriptions(entry)])) as T;
}

function keyOf(moduleOrder: number, itemOrder: number) {
  return `${moduleOrder}:${itemOrder}`;
}

async function runExport(args: string[]) {
  const options = parseExportContentOptions(args);
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const url = new URL(databaseUrl);
  if (url.hostname !== "127.0.0.1" || url.port !== "55438" || url.pathname !== "/postgres" || url.search) {
    throw Error("export-content runs against local staging Postgres only.");
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const courseRows = await client.query<{ id: string; code: string; slug: string }>(
      `SELECT id, code, slug FROM courses ${options.codes.length ? "WHERE code = ANY($1)" : ""} ORDER BY code`,
      options.codes.length ? [options.codes] : [],
    );

    const itemRows = await client.query<{
      course_code: string;
      module_order: number;
      item_order: number;
      item_type: string;
      sourcing: Record<string, unknown> | null;
      reading_resources: unknown;
    }>(
      `SELECT c.code AS course_code, m.order_index AS module_order, i.order_index AS item_order,
              i.item_type, i.sourcing, i.reading_resources
       FROM module_items i
       JOIN modules m ON m.id = i.module_id
       JOIN courses c ON c.id = m.course_id
       WHERE i.item_type IN ('class', 'conceptual_session')
         ${options.codes.length ? "AND c.code = ANY($1)" : ""}
       ORDER BY c.code, m.order_index, i.order_index`,
      options.codes.length ? [options.codes] : [],
    );

    const videoRows = await client.query<{
      course_code: string;
      module_order: number;
      item_order: number;
      order_index: number;
      title: string;
      youtube_video_id: string;
      duration_seconds: number;
      youtube_status: "active" | "broken";
      fallback_suggestions: unknown;
      metadata: Record<string, unknown> | null;
    }>(
      `SELECT c.code AS course_code, m.order_index AS module_order, i.order_index AS item_order,
              v.order_index, v.title, v.youtube_video_id, v.duration_seconds, v.youtube_status,
              v.fallback_suggestions, v.metadata
       FROM class_videos v
       JOIN module_items i ON i.id = v.module_item_id
       JOIN modules m ON m.id = i.module_id
       JOIN courses c ON c.id = m.course_id
       WHERE v.youtube_status = 'active'
         ${options.codes.length ? "AND c.code = ANY($1)" : ""}
       ORDER BY c.code, m.order_index, i.order_index, v.order_index`,
      options.codes.length ? [options.codes] : [],
    );

    const videosByCourseItem = new Map<string, Map<string, typeof videoRows.rows>>();
    for (const row of videoRows.rows) {
      let byItem = videosByCourseItem.get(row.course_code);
      if (!byItem) {
        byItem = new Map();
        videosByCourseItem.set(row.course_code, byItem);
      }
      const k = keyOf(row.module_order, row.item_order);
      const list = byItem.get(k) ?? [];
      list.push(row);
      byItem.set(k, list);
    }

    const itemsByCourse = new Map<string, Map<string, (typeof itemRows.rows)[number]>>();
    for (const row of itemRows.rows) {
      let byItem = itemsByCourse.get(row.course_code);
      if (!byItem) {
        byItem = new Map();
        itemsByCourse.set(row.course_code, byItem);
      }
      byItem.set(keyOf(row.module_order, row.item_order), row);
    }

    const root = getCoursesContentRoot();
    let coursesUpdated = 0;
    let videoItemsExported = 0;
    let readingItemsExported = 0;
    const lessonsWithOldVideos: string[] = [];

    for (const course of courseRows.rows) {
      const dir = join(root, course.slug);
      const videosPath = join(dir, "videos.json");
      const readingsPath = join(dir, "readings.json");
      if (!existsSync(videosPath) || !existsSync(readingsPath)) continue;

      const videosJson = JSON.parse(readFileSync(videosPath, "utf8")) as {
        courseCode: string;
        items: Array<{
          itemKey: string;
          moduleOrder: number;
          itemOrder: number;
          title: string;
          sourcing?: Record<string, unknown> | null;
          videos: unknown[];
          fallbackSuggestions: unknown[];
        }>;
      };
      const readingsJson = JSON.parse(readFileSync(readingsPath, "utf8")) as {
        courseCode: string;
        items: Array<{
          itemKey: string;
          moduleOrder: number;
          itemOrder: number;
          title: string;
          resources: unknown[];
        }>;
      };

      const stagedItems = itemsByCourse.get(course.code);
      const stagedVideos = videosByCourseItem.get(course.code);
      let changed = false;

      for (const entry of videosJson.items) {
        const k = keyOf(entry.moduleOrder, entry.itemOrder);
        const rows = stagedVideos?.get(k) ?? [];
        const stagedMeta = stagedItems?.get(k);
        if (rows.length) {
          const backups = Array.isArray(rows[0].fallback_suggestions)
            ? rows[0].fallback_suggestions
              .map((b) => {
                if (!b || typeof b !== "object") return null;
                const rec = b as Record<string, unknown>;
                const youtubeVideoId = typeof rec.youtubeVideoId === "string"
                  ? rec.youtubeVideoId
                  : typeof rec.videoId === "string"
                    ? rec.videoId
                    : "";
                const title = typeof rec.title === "string" ? rec.title : "";
                if (!/^[\w-]{11}$/.test(youtubeVideoId) || !title.trim()) return null;
                return {
                  youtubeVideoId,
                  title: title.trim(),
                  ...(typeof rec.durationSeconds === "number" ? { durationSeconds: rec.durationSeconds } : {}),
                  ...(typeof rec.language === "string" ? { language: rec.language } : {}),
                };
              })
              .filter(Boolean)
            : [];

          entry.videos = rows.map((r) => ({
            orderIndex: r.order_index,
            youtubeVideoId: r.youtube_video_id,
            title: r.title,
            durationSeconds: r.duration_seconds,
            youtubeStatus: r.youtube_status,
            metadata: withoutDescriptions(r.metadata),
          }));
          entry.fallbackSuggestions = backups;
          if (stagedMeta?.sourcing) entry.sourcing = withoutDescriptions(stagedMeta.sourcing);
          videoItemsExported++;
          changed = true;
        } else if (stagedMeta && entry.videos.length) {
          // Staging has no usable video for this lesson, so the file keeps its own.
          lessonsWithOldVideos.push(`${course.code} ${entry.title}`);
        }
      }

      for (const entry of readingsJson.items) {
        const k = keyOf(entry.moduleOrder, entry.itemOrder);
        const stagedMeta = stagedItems?.get(k);
        const cleanReadings = sanitizeReadingResources(stagedMeta?.reading_resources).slice(0, 2);
        if (cleanReadings.length) {
          entry.resources = cleanReadings;
          readingItemsExported++;
          changed = true;
        }
      }

      if (changed) {
        coursesUpdated++;
        if (!options.dryRun) {
          writeFileSync(videosPath, JSON.stringify(videosJson, null, 2) + "\n", "utf8");
          const coursePath = join(dir, "course.json");
          const courseJson = JSON.parse(readFileSync(coursePath, "utf8")) as { totalHours: number };
          courseJson.totalHours = courseVideoHours(videosJson.items.flatMap((entry) =>
            entry.videos as { durationSeconds: number; metadata?: Record<string, unknown> }[]));
          writeFileSync(coursePath, JSON.stringify(courseJson, null, 2) + "\n", "utf8");
          writeFileSync(readingsPath, JSON.stringify(readingsJson, null, 2) + "\n", "utf8");
        }
      }
    }

    if (!options.dryRun) {
      const { issues } = validateAllCourseBundles();
      if (issues.length) {
        throw Error(`Exported content failed validation: ${issues[0].course}/${issues[0].file}: ${issues[0].message}`);
      }
    }

    console.log(JSON.stringify({
      dryRun: options.dryRun,
      coursesScanned: courseRows.rows.length,
      coursesUpdated,
      videoItemsExported,
      readingItemsExported,
      lessonsWithOldVideosCount: lessonsWithOldVideos.length,
      lessonsWithOldVideos: lessonsWithOldVideos.slice(0, 10),
    }));
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runExport(process.argv.slice(2)).catch((error) => {
    console.error("export-content failed:", error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
