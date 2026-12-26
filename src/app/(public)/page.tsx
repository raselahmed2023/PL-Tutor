import Image from "next/image";
import Link from "next/link";
import { OpenCatalog } from "@/components/home/OpenCatalog";
import { StudyIcon } from "@/components/home/StudyIcon";
import styles from "@/components/home/home.module.css";

export const metadata = { alternates: { canonical: "/" } };

const rhythm = [
  { icon: "book", title: "Pick ≤ 3 Courses", text: "Explore open roadmaps first, then commit to up to three active enrollments for deep focus." },
  { icon: "clock", title: "5 Classes, 2 Rest Days", text: "Your first class opens at once, the next ones at 9:00 PM. After five classes come two free days to practice and recharge." },
  { icon: "pencil", title: "Homework & 90% Quiz Gate", text: "Homework is optional, but it helps you most. Each module ends with a timed 20-question quiz that you pass at 90%." },
  { icon: "award", title: "Verified Certificate", text: "Finish the required projects and your capstone to earn a QR-verifiable Tracking Number." },
] as const;

const faqs = [
  {
    q: "Why is there a strict 3-active-course limit?",
    a: "Real mastery comes from steady evening practice, not endless course hoarding. Completing an active course opens a new slot automatically so you finish what you start.",
  },
  {
    q: "When do new classes open, and when can I rest?",
    a: "Your first class opens the moment you enroll. The next ones open at 9:00 PM in your timezone, five evenings in a row. Then come two rest days without a new class, so you can practice, do your homework and recharge. Rest days never break your streak.",
  },
  {
    q: "How do assessments and Verified Certificates work?",
    a: "Each module ends with a timed quiz that you pass at 90%. The projects and the final capstone are reviewed by an instructor. Finish all of them to get a verifiable certificate with a public Tracking Number on /verify.",
  },
  {
    q: "Do I have to do the homework?",
    a: "No. Homework is optional and never locks a class, but we strongly recommend it, because practice is what makes a lesson stay. The module projects and the capstone are required. If an instructor approves all your homework, you also earn the Hands-On Experience Badge.",
  },
] as const;

export default async function HomePage() {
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
            <Link href="/roadmap" className={styles.secondary}>View roadmaps <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>
      <div className={styles.statsStrip} aria-label="Academy overview">
        <div className={styles.statsInner}>
          <span><strong>20</strong> Structured Courses</span>
          <span className={styles.statsDot} aria-hidden="true">·</span>
          <span><strong>660+</strong> Guided Classes</span>
          <span className={styles.statsDot} aria-hidden="true">·</span>
          <span><strong>Free</strong> to Study</span>
          <span className={styles.statsDot} aria-hidden="true">·</span>
          <span><strong>Verifiable</strong> Certificates</span>
        </div>
      </div>
      <div className={styles.body}>
        <section className={styles.section} aria-labelledby="rhythm-title">
          <div className={styles.sectionHeading}><h2 id="rhythm-title">A calm study rhythm</h2></div>
          <ol className={styles.rhythm}>
            {rhythm.map(step => <li key={step.title}><StudyIcon name={step.icon} /><h3>{step.title}</h3><p>{step.text}</p></li>)}
          </ol>
        </section>
        <OpenCatalog />
        <section className={styles.section} aria-labelledby="course-help-title">
          <div className={styles.sectionHeading}>
            <h2 id="course-help-title">
              How PL Academy Courses Help You Succeed
            </h2>
          </div>
          <div className={styles.helpGrid}>
            <article className={styles.helpCard}>
              <StudyIcon name="clock" />
              <h3>Steady Pace with Rest Days</h3>
              <p>One focused class opens at 9:00 PM in your timezone, five evenings in a row. Then you have two free days, so you stay on track without burning out.</p>
            </article>
            <article className={styles.helpCard}>
              <StudyIcon name="pencil" />
              <h3>Hands-On Homework</h3>
              <p>Every class has a task to practice, with clear steps, helpful links and a rubric. It is optional. Do all of it well and you earn the Hands-On Experience Badge.</p>
            </article>
            <article className={styles.helpCard}>
              <StudyIcon name="layers" />
              <h3>Real-World Projects</h3>
              <p>Build the required module projects and a final capstone for your portfolio. They show what you can do, not just what you remember.</p>
            </article>
            <article className={styles.helpCard}>
              <StudyIcon name="book" />
              <h3>Professor Tou Mentorship</h3>
              <p>Use the on-demand AI mentor and live voice mock interviews for doubt solving, architecture defense, and interview practice.</p>
            </article>
            <article className={styles.helpCard}>
              <StudyIcon name="award" />
              <h3>Verified Tracking Number Certificates</h3>
              <p>Earn an MIT-inspired verifiable certificate with a public Tracking Number, QR verification page, and shareable Open Badge credential.</p>
            </article>
            <article className={styles.helpCard}>
              <StudyIcon name="globe" />
              <h3>Focus-Friendly Learning System</h3>
              <p>Track streaks, Gems, progress bars, and next unlock countdowns from your dedicated dashboard while staying within three active courses.</p>
            </article>
          </div>
        </section>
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
        <section className={styles.section} aria-labelledby="faq-title">
          <div className={styles.sectionHeading}><h2 id="faq-title">Frequently asked questions</h2></div>
          <div className={styles.faqList}>
            {faqs.map((faq) => (
              <details key={faq.q} className={styles.faqItem}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
