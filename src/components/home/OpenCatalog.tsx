import Link from "next/link";
import { CourseCatalogGrid } from "@/components/courses/CourseCatalogGrid";
import { getSession } from "@/server/auth-guards";
import { listActiveEnrollments } from "@/server/enrollment-service";
import { listPublishedCourses } from "@/server/public-courses";
import styles from "./home.module.css";

const disciplines = ["All", "Science", "Business", "Art"] as const;

export async function OpenCatalog({ category }: { category?: string | string[] }) {
  const selected = disciplines.find(value => value === category) ?? "All";
  const courses = await listPublishedCourses(selected === "All" ? undefined : selected).catch((error: unknown) => {
    console.error("Public course catalog could not be loaded.", error instanceof Error ? error.name : "database error");
    return null;
  });
  const session = await getSession().catch(() => null);
  const enrolledCourseIds = session
    ? (await listActiveEnrollments(session.user.id).catch(() => [])).map((enrollment) => enrollment.courseId)
    : [];

  return (
    <section id="catalog" className={styles.section} aria-labelledby="catalog-heading">
      <div className={styles.sectionHeading}>
        <h2 id="catalog-heading">Open course catalog</h2>
        <nav aria-label="Filter courses by discipline" className={styles.filters}>
          {disciplines.map(value => <Link key={value} href={value === "All" ? "/#catalog" : `/?category=${value}#catalog`}
            aria-current={value === selected ? "true" : undefined}>{value}</Link>)}
        </nav>
      </div>
      {courses === null ? <p className={styles.empty} role="status">The catalog is temporarily unavailable. Please try again shortly.</p>
        : courses.length === 0 ? <p className={styles.empty}>No published courses {selected === "All" ? "yet" : `in ${selected} yet`}.</p>
        : <CourseCatalogGrid courses={courses} enrolledCourseIds={enrolledCourseIds} />}
      <p className="mt-5 text-sm">
        <Link href="/courses" className="text-emerald-300 underline underline-offset-4 hover:text-emerald-200">
          Browse all courses with search &amp; filters →
        </Link>
      </p>
    </section>
  );
}
