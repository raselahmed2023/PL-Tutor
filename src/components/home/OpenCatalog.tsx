import Link from "next/link";
import { listPublishedCourses } from "@/server/public-courses";
import { StudyIcon } from "./StudyIcon";
import styles from "./home.module.css";

const disciplines = ["All", "Science", "Business", "Art"] as const;

export async function OpenCatalog({ category }: { category?: string | string[] }) {
  const selected = disciplines.find(value => value === category) ?? "All";
  const courses = await listPublishedCourses(selected === "All" ? undefined : selected).catch((error: unknown) => {
    console.error("Public course catalog could not be loaded.", error instanceof Error ? error.name : "database error");
    return null;
  });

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
        : <div className={styles.courses}>{courses.map(course => (
          <Link className={styles.course} key={course.id} href={`/roadmap/${encodeURIComponent(course.slug)}`}>
            <div className={styles.courseArt} aria-hidden="true"><StudyIcon name="layers" /></div>
            <div className={styles.courseInfo}>
              <p className={styles.courseMeta}>{course.category} <span> / </span> {course.code}</p>
              <h3>{course.title}</h3><p>{course.summary}</p>
              <span className={styles.courseFacts}>{course.totalHours} hours <span>·</span> {course.language}</span>
            </div>
            <span className={styles.courseLink}>View roadmap <StudyIcon name="arrow" /></span>
          </Link>
        ))}</div>}
    </section>
  );
}
