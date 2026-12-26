import Link from "next/link";
import { notFound } from "next/navigation";
import { EnrollButton } from "@/components/courses/EnrollButton";
import { RoadmapShowcase } from "@/components/roadmap/RoadmapShowcase";
import styles from "@/components/roadmap/roadmap.module.css";
import { pageMetadata } from "@/lib/site";
import { getSession } from "@/server/auth-guards";
import { slotsAreFull } from "@/server/enrollment-service";
import { getWorkspace } from "@/server/workspace";
import { LearningWorkspace } from "@/components/workspace/LearningWorkspace";
import { getPublishedRoadmap, getPublishedSummary } from "@/server/public-courses";

export async function generateMetadata({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const course = await getPublishedSummary(slug);
  if (!course) notFound();
  return pageMetadata(course.title, course.summary, "/courses/" + encodeURIComponent(slug));
}

export default async function CourseDetailPage({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const session = await getSession();
  if (session) {
    const workspace = await getWorkspace(session.user.id,slug);
    if (workspace.status === "ok") return <LearningWorkspace key={workspace.data.enrollment.id} data={workspace.data}/>;
  }
  const roadmap = await getPublishedRoadmap(slug);
  if (!roadmap) notFound();
  const { course } = roadmap;

  const slotsFull = session !== null && await slotsAreFull(session.user);
  return (
    <main className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/courses">Courses</Link><span aria-hidden="true">/</span><span>{course.code}</span>
      </nav>
      <header className={styles.intro}>
        <p className={styles.courseCode}>{course.code}</p>
        <h1>{course.title}</h1>
        <p className={styles.summary}>{course.summary}</p>
        <ul className={styles.facts} aria-label="Course details">
          <li>{course.category}</li>
          <li>{course.language}</li>
          <li>{course.total_hours} {course.total_hours === 1 ? "hour" : "hours"} of video</li>
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <EnrollButton slug={course.slug} slotsFull={slotsFull} />
          <Link href={`/roadmap/${encodeURIComponent(course.slug)}`} className="text-sm text-zinc-400 underline underline-offset-4 hover:text-zinc-200">
            Open roadmap view
          </Link>
        </div>
      </header>
      <RoadmapShowcase roadmap={roadmap} enrolled={false} slotsFull={slotsFull} />
    </main>
  );
}
