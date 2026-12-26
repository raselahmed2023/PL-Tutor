import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { asc, eq, inArray } from "drizzle-orm";
import { courses, db, moduleItems, modules } from "../src/db";
import { sanitizeReadingResources, type ReadingResource } from "../src/lib/reading-resources";
import { classRequest } from "../src/server/video-job";
import type { ClassSourcingRequest } from "../src/server/youtube-sourcer";
import { matchCuratedReadings } from "./curated-readings";
import { createRoadmapReadingIndex, type RoadmapReadingIndex } from "./roadmap-source";

export interface EnrichReadingsOptions {
  dryRun: boolean;
  courses: string[];
  roadmapDir: string;
}

export function parseEnrichOptions(args: string[]): EnrichReadingsOptions {
  let dryRun = false;
  let courseCodes: string[] = [];
  let roadmapDir = process.env.ROADMAP_REPO_DIR?.trim() ?? "";

  for (const arg of args) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--courses=")) {
      const value = arg.slice("--courses=".length).trim();
      courseCodes = value ? value.split(",").map(c => c.trim().toUpperCase()).filter(Boolean) : [];
    } else if (arg.startsWith("--roadmap-dir=")) {
      roadmapDir = arg.slice("--roadmap-dir=".length).trim();
    } else if (/^PL-[A-Z0-9]+-\d+$/.test(arg)) {
      courseCodes.push(arg);
    } else {
      throw Error("Expected --dry-run, --courses=CODE1,CODE2, --roadmap-dir=PATH, or PL-CODE arguments");
    }
  }
  return { dryRun, courses: [...new Set(courseCodes)], roadmapDir };
}

/** Merge top roadmap reference URLs with domain-curated docs/blogs (max 1-2 links per class). */
export function buildReadingResourcesForLesson(
  request: ClassSourcingRequest,
  roadmapIndex?: Pick<RoadmapReadingIndex, "match">,
): ReadingResource[] {
  const fromRoadmap = roadmapIndex ? roadmapIndex.match(request).slice(0, 1) : [];
  const fromCurated = matchCuratedReadings(request);
  const merged = sanitizeReadingResources([...fromRoadmap, ...fromCurated]);
  return merged.slice(0, 2);
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  if (url.hostname !== "127.0.0.1" || url.port !== "55438" || url.pathname !== "/postgres" || url.search) {
    throw Error("Local staging only");
  }

  const options = parseEnrichOptions(process.argv.slice(2));
  const stagingDir = join(process.env.LOCALAPPDATA || homedir(), "PL-Academy", "staging");
  const roadmapIndex = createRoadmapReadingIndex(stagingDir, options.roadmapDir || undefined);

  const rows = await db
    .select({ course: courses, mod: modules, item: moduleItems })
    .from(moduleItems)
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .where(inArray(moduleItems.itemType, ["class", "conceptual_session"]))
    .orderBy(asc(courses.code), asc(modules.orderIndex), asc(moduleItems.orderIndex), asc(moduleItems.id));

  const scope = options.courses.length
    ? rows.filter(r => options.courses.includes(r.course.code))
    : rows;

  if (!scope.length) throw Error("No matching class or conceptual session items found in staging.");

  let updated = 0;
  let unchanged = 0;
  let totalLinks = 0;
  const touchedCourses = new Set<string>();

  await db.transaction(async tx => {
    for (const { course, mod, item } of scope) {
      // The links in the course files are chosen by hand. This tool only fills lessons that have none.
      if (sanitizeReadingResources(item.readingResources).length) { unchanged++; continue; }
      const request = classRequest(course, mod, item);
      const next = buildReadingResourcesForLesson(request, roadmapIndex);
      if (next.length < 1 || next.length > 2) {
        throw Error(`Expected 1-2 reading links for ${course.code} / ${item.title} (got ${next.length})`);
      }
      totalLinks += next.length;
      touchedCourses.add(course.code);
      const prevJson = JSON.stringify(sanitizeReadingResources(item.readingResources));
      const nextJson = JSON.stringify(next);
      if (prevJson === nextJson) {
        unchanged++;
        continue;
      }
      updated++;
      if (!options.dryRun) {
        await tx
          .update(moduleItems)
          .set({ readingResources: next })
          .where(eq(moduleItems.id, item.id));
      }
    }
  });

  console.log(JSON.stringify({
    dryRun: options.dryRun,
    courses: touchedCourses.size,
    lessonsScanned: scope.length,
    updated,
    unchanged,
    totalLinksAttached: totalLinks,
    roadmap: roadmapIndex.stats,
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch(error => {
      console.error("enrich-readings failed:", error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    })
    .finally(() => db.$client.end());
}
