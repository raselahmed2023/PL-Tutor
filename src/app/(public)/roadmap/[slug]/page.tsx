import Link from "next/link";
import { notFound } from "next/navigation";
import { InteractiveRoadmapCanvas } from "@/components/roadmap/InteractiveRoadmapCanvas";
import { RoadmapShowcase } from "@/components/roadmap/RoadmapShowcase";
import styles from "@/components/roadmap/roadmap.module.css";
import { getPublishedRoadmap } from "@/server/public-courses";

export default async function RoadmapPage({ params }: PageProps<"/roadmap/[slug]">) {
  const { slug } = await params;
  const roadmap = await getPublishedRoadmap(slug);
  if (!roadmap) notFound();
  const { course } = roadmap;

  return (
    <main className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/#catalog">Course catalog</Link><span aria-hidden="true">/</span><span>Curriculum roadmap</span>
      </nav>
      <header className={styles.intro}>
        <p className={styles.courseCode}>{course.code}</p>
        <h1>{course.title}</h1>
        <p className={styles.summary}>{course.summary}</p>
        <ul className={styles.facts} aria-label="Course details">
          <li>{course.category}</li><li>{course.language}</li>
          <li>{course.total_hours} {course.total_hours === 1 ? "hour" : "hours"}</li>
        </ul>
      </header>
      {["PL-FIN-101", "PL-N8N-201", "PL-CSF-101", "PL-FDE-201", "PL-CYB-201", "PL-AIE-401", "PL-AISD-402", "PL-ENG-101", "PL-TUR-101", "PL-CHN-101", "PL-ARA-101"].includes(course.code)
        ? <RoadmapShowcase roadmap={roadmap} />
        : <InteractiveRoadmapCanvas key={course.id} roadmap={roadmap} />}
    </main>
  );
}
