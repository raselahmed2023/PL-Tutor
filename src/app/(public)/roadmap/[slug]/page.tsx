import Link from "next/link";
import { notFound } from "next/navigation";
import { EnrollButton } from "@/components/courses/EnrollButton";
import { InteractiveRoadmapCanvas } from "@/components/roadmap/InteractiveRoadmapCanvas";
import { RoadmapShowcase } from "@/components/roadmap/RoadmapShowcase";
import styles from "@/components/roadmap/roadmap.module.css";
import { getSession } from "@/server/auth-guards";
import { countActiveEnrollments, findActiveEnrollment } from "@/server/enrollment-service";
import { getPublishedRoadmap } from "@/server/public-courses";

const SHOWCASE_CODES = [
  "PL-FIN-101",
  "PL-N8N-201",
  "PL-CSF-101",
  "PL-FDE-201",
  "PL-CYB-201",
  "PL-AIE-401",
  "PL-AISD-402",
  "PL-ENG-101",
  "PL-TUR-101",
  "PL-CHN-101",
  "PL-ARA-101",
];

export default async function RoadmapPage({ params }: PageProps<"/roadmap/[slug]">) {
  const { slug } = await params;
  const roadmap = await getPublishedRoadmap(slug);
  if (!roadmap) notFound();
  const { course } = roadmap;

  const session = await getSession().catch(() => null);
  const enrollment = session
    ? await findActiveEnrollment(session.user.id, course.id).catch(() => null)
    : null;
  const activeCount = session && !enrollment
    ? await countActiveEnrollments(session.user.id).catch(() => 0)
    : 0;
  const slotsFull = Boolean(session && !enrollment && activeCount >= 3);
  const enrolled = Boolean(enrollment);

  return (
    <main className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/#catalog">Course catalog</Link>
        <span aria-hidden="true">/</span>
        <span>Curriculum roadmap</span>
      </nav>
      <header className={styles.intro}>
        <p className={styles.courseCode}>{course.code}</p>
        <h1>{course.title}</h1>
        <p className={styles.summary}>{course.summary}</p>
        <ul className={styles.facts} aria-label="Course details">
          <li>{course.category}</li>
          <li>{course.language}</li>
          <li>
            {course.total_hours} {course.total_hours === 1 ? "hour" : "hours"} of video
          </li>
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <EnrollButton
            slug={course.slug}
            enrolled={enrolled}
            slotsFull={slotsFull}
            enrolledLabel="Continue in Workspace ↗"
          />
        </div>
      </header>
      {SHOWCASE_CODES.includes(course.code) ? (
        <RoadmapShowcase roadmap={roadmap} enrolled={enrolled} slotsFull={slotsFull} />
      ) : (
        <InteractiveRoadmapCanvas
          key={course.id}
          roadmap={roadmap}
          enrolled={enrolled}
          slotsFull={slotsFull}
        />
      )}
    </main>
  );
}
