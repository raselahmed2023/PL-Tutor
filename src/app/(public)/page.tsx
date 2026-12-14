import Image from "next/image";
import Link from "next/link";
import { OpenCatalog } from "@/components/home/OpenCatalog";
import { StudyIcon } from "@/components/home/StudyIcon";
import styles from "@/components/home/home.module.css";

const rhythm = [
  { icon: "book", title: "Choose your path", text: "Explore a course roadmap before you sign in." },
  { icon: "clock", title: "Settle in at nine", text: "Start today. Each new class opens at 9 PM in your timezone." },
  { icon: "pencil", title: "Put it into practice", text: "Work through assignments and pass each module quiz." },
  { icon: "award", title: "Share your work", text: "Complete a capstone and earn a verifiable certificate." },
] as const;

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { category } = await searchParams;
  return (
    <main className={styles.home}>
      <section className={styles.hero} aria-labelledby="home-title">
        <Image src="/images/evening-study.webp" alt="" fill sizes="100vw" preload className={styles.heroImage} />
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={styles.heroInner}>
          <h1 id="home-title">Your evening<br /><em>classroom.</em></h1>
          <p>Guided courses in science, business, and art. Make time for a focused class, hands-on practice, and a project of your own.</p>
          <div className={styles.actions}>
            <Link href="#catalog" className={styles.primary}>Explore courses <StudyIcon name="arrow" /></Link>
            <Link href="/roadmap/pl-demo-101" className={styles.secondary}>View roadmap <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>
      <div className={styles.body}>
        <section className={styles.section} aria-labelledby="rhythm-title">
          <div className={styles.sectionHeading}><h2 id="rhythm-title">A calm study rhythm</h2></div>
          <ol className={styles.rhythm}>
            {rhythm.map(step => <li key={step.title}><StudyIcon name={step.icon} /><h3>{step.title}</h3><p>{step.text}</p></li>)}
          </ol>
        </section>
        <OpenCatalog category={category} />
        <section id="syllabus" className={styles.callout}>
          <StudyIcon name="quill" />
          <div><h2>Bring your own syllabus</h2><p>Share an outline or a view-only Google Drive or Docs link to request a course around your learning goals.</p></div>
          <Link href="/login?intent=syllabus" className={styles.secondary}>Request a course <StudyIcon name="arrow" /></Link>
        </section>
        <section className={styles.section} aria-labelledby="highlights">
          <div className={styles.sectionHeading}><h2 id="highlights">Academy highlights</h2></div>
          <div className={styles.highlights} data-allow-copy="true">
            <Link href="/news"><StudyIcon name="globe" /><h3>Daily News <span>↗</span></h3><p>Read the briefing across business, art, tech, and science.</p></Link>
            <Link href="/blog?tab=admin"><StudyIcon name="book" /><h3>Admin Blog <span>↗</span></h3><p>Articles and updates from the academy.</p></Link>
            <Link href="/blog?tab=student"><StudyIcon name="quill" /><h3>Student Blog <span>↗</span></h3><p>Projects, reflections, and field notes from fellow learners.</p></Link>
          </div>
        </section>
      </div>
    </main>
  );
}
