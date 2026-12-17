import Link from "next/link";
import { CourseCatalogGrid } from "@/components/courses/CourseCatalogGrid";
import { getSession } from "@/server/auth-guards";
import { listActiveEnrollments } from "@/server/enrollment-service";
import { listPublishedCourses, type PublishedCourse } from "@/server/public-courses";
import styles from "./home.module.css";

const disciplines = ["All", "Science", "Business", "Art"] as const;
const HOMEPAGE_COURSE_LIMIT = 6;

function selectFeaturedPreview(courses: PublishedCourse[], selected: (typeof disciplines)[number]) {
  if (courses.length <= HOMEPAGE_COURSE_LIMIT) return courses;
  if (selected !== "All") return courses.slice(0, HOMEPAGE_COURSE_LIMIT);

  // Pick a balanced preview across Science, Business, and Art before filling remaining slots.
  const buckets = new Map<string, PublishedCourse[]>([
    ["Science", []],
    ["Business", []],
    ["Art", []],
  ]);
  for (const course of courses) {
    const bucket = buckets.get(course.category);
    if (bucket) bucket.push(course);
  }
  const featured: PublishedCourse[] = [];
  const chosen = new Set<string>();
  for (let round = 0; featured.length < HOMEPAGE_COURSE_LIMIT; round++) {
    let added = false;
    for (const category of ["Science", "Business", "Art"]) {
      const candidate = buckets.get(category)?.[round];
      if (candidate && !chosen.has(candidate.id)) {
        featured.push(candidate);
        chosen.add(candidate.id);
        added = true;
        if (featured.length >= HOMEPAGE_COURSE_LIMIT) break;
      }
    }
    if (!added) break;
  }
  for (const course of courses) {
    if (featured.length >= HOMEPAGE_COURSE_LIMIT) break;
    if (!chosen.has(course.id)) featured.push(course);
  }
  return featured;
}

export async function OpenCatalog({ category }: { category?: string | string[] }) {
  const selected = disciplines.find((value) => value === category) ?? "All";
  const allCourses = await listPublishedCourses(selected === "All" ? undefined : selected).catch((error: unknown) => {
    console.error("Public course catalog could not be loaded.", error instanceof Error ? error.name : "database error");
    return null;
  });
  const previewCourses = allCourses ? selectFeaturedPreview(allCourses, selected) : null;
  const session = await getSession().catch(() => null);
  const enrolledCourseIds = session
    ? (await listActiveEnrollments(session.user.id).catch(() => [])).map((enrollment) => enrollment.courseId)
    : [];

  return (
    <section id="catalog" className={styles.section} aria-labelledby="catalog-heading">
      <div className={styles.sectionHeading}>
        <h2 id="catalog-heading">Open course catalog</h2>
        <nav aria-label="Filter courses by discipline" className={styles.filters}>
          {disciplines.map((value) => (
            <Link
              key={value}
              href={value === "All" ? "/#catalog" : `/?category=${value}#catalog`}
              aria-current={value === selected ? "true" : undefined}
            >
              {value}
            </Link>
          ))}
        </nav>
      </div>
      {previewCourses === null ? (
        <p className={styles.empty} role="status">The catalog is temporarily unavailable. Please try again shortly.</p>
      ) : previewCourses.length === 0 ? (
        <p className={styles.empty}>No published courses {selected === "All" ? "yet" : `in ${selected} yet`}.</p>
      ) : (
        <CourseCatalogGrid courses={previewCourses} enrolledCourseIds={enrolledCourseIds} />
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {allCourses && allCourses.length > (previewCourses?.length ?? 0) && (
          <p className="text-xs text-zinc-400">
            Showing {previewCourses?.length ?? 0} featured of {allCourses.length} published courses
          </p>
        )}
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/50 bg-[#14532d]/40 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:border-emerald-400 hover:bg-[#14532d]/70"
        >
          View all courses →
        </Link>
      </div>
    </section>
  );
}
