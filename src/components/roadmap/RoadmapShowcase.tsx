import { InteractiveRoadmapCanvas } from "./InteractiveRoadmapCanvas";
import type { PublicRoadmap } from "./types";
import styles from "./roadmap.module.css";

interface FacultyShowcase {
  part: string;
  accent: "sky" | "emerald" | "rose";
  name: string;
  role?: string;
  focus: string;
}

interface ShowcaseConfig {
  eyebrow: string;
  portfolioIntro: string;
  /** The name of the live talk with Professor Tou. */
  mockLabel?: string;
  faculty: FacultyShowcase[];
}

/** Language courses teach a language, not a job. Their page shows the teachers and the outline only. */
const LANGUAGE_COURSES = ["PL-ARA-101", "PL-CHN-101", "PL-TUR-101", "PL-ENG-101"];

function languageShowcase(language: string): ShowcaseConfig {
  return {
    eyebrow: `${language.toUpperCase()} ROADMAP`,
    portfolioIntro: "",
    faculty: [
      {
        part: `Missions 1–2 · ${language} script, sounds and first conversations`,
        accent: "sky",
        name: "Professor YT",
        role: `Curated ${language} Language Foundations Faculty`,
        focus: "Script, pronunciation, core grammar, survival dialogues and daily routines",
      },
      {
        part: "Missions 3–4 · Tenses, stories and opinions",
        accent: "emerald",
        name: `Professor YT & ${language} Fluency Studio`,
        focus: "Past and future structures, storytelling, polite requests, opinions and intermediate conversation",
      },
      {
        part: "Missions 5–6 · Advanced fluency and capstone",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Fluency Coach & Live Voice Assessor",
        focus: "Complex clauses, authentic listening, debate, error audit, capstone rehearsal and mock assessment",
      },
    ],
  };
}

const SHOWCASES: Record<string, ShowcaseConfig> = {
  "PL-ARA-101": languageShowcase("Arabic"),
  "PL-CHN-101": languageShowcase("Mandarin Chinese"),
  "PL-TUR-101": languageShowcase("Turkish"),
  "PL-ENG-101": {
    eyebrow: "ENGLISH ROADMAP",
    portfolioIntro: "",
    faculty: [
      {
        part: "Missions 1–2 · Pronunciation, rhythm and social fluency",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Spoken English, Pronunciation & Storytelling Faculty",
        focus: "Thinking in English, shadowing, pronunciation, spontaneous conversation, storytelling, opinions & listening",
      },
      {
        part: "Missions 3–4 · Professional English, writing and presenting",
        accent: "emerald",
        name: "Professor YT & Fluency Studio",
        focus: "Phone calls, meetings, idioms, cultural nuance, persuasive writing, presentations, interviews & spontaneous Q&A",
      },
      {
        part: "All missions · Speaking practice",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Fluency Coach & Live Voice Assessor",
        focus: "Spoken fluency assessment, confidence coaching and the final 10-minute showcase",
      },
    ],
  },
  "PL-FIN-101": {
    eyebrow: "CURRICULUM ROADMAP",
    portfolioIntro: "Graded finance models showcased on",
    faculty: [
      {
        part: "Module 1 · Foundations",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Corporate Finance & Excel Faculty",
        focus: "Banks, NBFIs, 3-Statement Modelling",
      },
      {
        part: "Module 2 · Valuation",
        accent: "emerald",
        name: "Professor YT & DSE Valuation Case Labs",
        focus: "DCF, Bangladesh WACC, Football Field & Market Multiples",
      },
      {
        part: "Module 3 · FP&A",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Finance Mentor & Mock Interviewer",
        focus: "Variance Analysis, Capex Feasibility & Annual Budget Capstone",
      },
    ],
  },
  "PL-N8N-201": {
    eyebrow: "CURRICULUM ROADMAP",
    portfolioIntro: "Production AI automation projects showcased on",
    faculty: [
      {
        part: "Modules 1–2 · AI Foundations & Orchestration",
        accent: "sky",
        name: "Professor YT",
        role: "Curated AI Engineering & n8n Faculty",
        focus: "LLMs, prompt engineering, structured outputs, APIs, n8n workflows & reliable orchestration",
      },
      {
        part: "Modules 3–4 · Agents, RAG & MCP",
        accent: "emerald",
        name: "Professor YT & Agent Engineering Labs",
        focus: "Tool calling, agent memory, RAG evaluation, Model Context Protocol & multi-agent systems",
      },
      {
        part: "Modules 5–6 · Business Automation & Production",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand AI Mentor & Mock Interviewer",
        focus: "Support/sales automation, voice agents, deployment, security, evals & career finale",
      },
    ],
  },
  "PL-CSF-101": {
    eyebrow: "MILESTONE ROADMAP",
    portfolioIntro: "Production-ready CS projects showcased on",
    faculty: [
      {
        part: "Milestones 1–2 · C & C++ Foundations",
        accent: "sky",
        name: "Professor YT",
        role: "Curated C, C++ & Systems Faculty",
        focus: "Control flow, arrays, strings, pointers, dynamic memory, OOP & custom comparators",
      },
      {
        part: "Milestone 3 · Data Structures",
        accent: "emerald",
        name: "Professor YT & DSA Visualizer Labs",
        focus: "Complexity, vectors, linked lists, stacks, queues, binary trees, BST, heaps & STL",
      },
      {
        part: "Milestone 4 + Bonus · Graphs & Algorithms",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand DSA Mentor & Mock Interviewer",
        focus: "Graph traversal, shortest paths, DSU, dynamic programming, advanced algorithms & mock interview",
      },
    ],
  },
  "PL-FDE-201": {
    eyebrow: "FDE MILESTONE ROADMAP",
    portfolioIntro: "Client-ready engineering deliverables showcased on",
    mockLabel: "Mock Defense",
    faculty: [
      {
        part: "Milestones 0–4 · Foundation: Software & AI-Native Engineering",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Software Engineering & AI-Native Faculty",
        focus: "Engineering mindset, JavaScript, TypeScript, React, agentic development & specification-driven delivery",
      },
      {
        part: "Milestones 5–8 · Core Track: Full-Stack, Backend & AI",
        accent: "emerald",
        name: "Professor YT & Applied AI Engineering Labs",
        focus: "Next.js, shadcn/ui, BetterAuth, FastAPI, PostgreSQL, Supabase, security, RAG, tool calling & n8n",
      },
      {
        part: "Milestones 9–10 · Discovery, Architecture & Delivery",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Client Discovery & Technical Architecture Mentor",
        focus: "Discovery calls, requirements, solution scoping, MVP planning, client communication & mock defense",
      },
    ],
  },
  "PL-CYB-201": {
    eyebrow: "SECURITY MILESTONE ROADMAP",
    portfolioIntro: "Security engagement deliverables showcased on",
    faculty: [
      {
        part: "Milestones 1–4 · Cyber Foundations & Scripting",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Cyber Foundations & Offensive Security Faculty",
        focus: "Cyber law, Linux, networking, OS/database/cloud basics, Python, Bash & SQL investigations",
      },
      {
        part: "Milestones 5–8 · Offensive Security, Web & VAPT",
        accent: "emerald",
        name: "Professor YT & Cyber Range Labs",
        focus: "Network hardening, OWASP Top 10, Burp Suite, recon, bug bounty, exploitation & VAPT reporting",
      },
      {
        part: "Milestones 9–14 · Defense, Cloud, AI Security & GRC",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Blue Team, AI Security & Mock Interviewer",
        focus: "SOC/SIEM/EDR, incident response, purple teaming, cloud/DevSecOps, agentic AI security, GRC & career",
      },
    ],
  },
  "PL-AIE-401": {
    eyebrow: "AI ENGINEERING ROADMAP",
    portfolioIntro: "Production AI engineering deliverables showcased on",
    faculty: [
      {
        part: "Missions 1–2 · ML/DL Foundations & Transformer Internals",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Machine Learning & LLM Architecture Faculty",
        focus: "ML/DL foundations, transformers, decoding, modern LLM architectures, inference engineering",
      },
      {
        part: "Missions 3–4 · Fine-Tuning, RAG & Autonomous Agents",
        accent: "emerald",
        name: "Professor YT & AI Systems Labs",
        focus: "Post-training, alignment, context engineering, vector search, advanced RAG, MCP, multi-agent systems & LangGraph",
      },
      {
        part: "Missions 5–6 · Production AI, Voice Agents & Interviews",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand AI Systems & Interview Mentor",
        focus: "Inference serving, evals, AI safety, multimodal systems, infrastructure, realtime voice agents, frontier AI & mock interview",
      },
    ],
  },
  "PL-AISD-402": {
    eyebrow: "AI SYSTEM DESIGN ROADMAP",
    portfolioIntro: "Production AI architecture case studies showcased on",
    faculty: [
      {
        part: "Missions 1–2 · Infrastructure, Caching, Routing & RAG",
        accent: "sky",
        name: "Professor YT",
        role: "Curated AI Infrastructure & Search Faculty",
        focus: "Inference engines, GPU/hardware, prefill/decode scaling, estimation, caching, routing, vector DBs, embeddings, hybrid/Graph/vectorless RAG",
      },
      {
        part: "Mission 3 · Serving, Gateway & Multi-Agent Systems",
        accent: "emerald",
        name: "Professor YT & AI Platform Labs",
        focus: "Streaming, async queues, TPM/RPM rate limits, AI gateway, MCP/skills/memory, multi-agent orchestration, sub-agents & A2A",
      },
      {
        part: "Missions 4–5 · Voice, Safety, Compliance, Observability & Interviews",
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand AI Architecture & Mock Interviewer",
        focus: "Multimodal/edge/voice systems, guardrails & red teaming, GDPR/HIPAA multi-tenancy, OpenTelemetry/evals, cost optimization & interview mastery",
      },
    ],
  },
};

const DEFAULT_SHOWCASE: ShowcaseConfig = {
  eyebrow: "CURRICULUM ROADMAP",
  portfolioIntro: "Graded deliverables showcased on",
  faculty: [
    {
      part: "Course Faculty",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Course Faculty",
      focus: "Structured video classes, guided practice and project mentorship",
    },
    {
      part: "On-Demand Support",
      accent: "emerald",
      name: "Professor Tou",
      role: "On-Demand AI Mentor & Interviewer",
      focus: "Doubt solving, Socratic hints, mock interviews and portfolio defense",
    },
  ],
};

/** Courses with their own page texts. The roadmap page shows the outline alone for all others. */
export function hasShowcase(code: string) {
  return code in SHOWCASES;
}

function count(total: number, one: string, many = one + "s") {
  return `${total} ${total === 1 ? one : many}`;
}

export interface RoadmapShowcaseProps {
  roadmap: PublicRoadmap;
}

export function RoadmapShowcase({ roadmap }: RoadmapShowcaseProps) {
  const { code, title } = roadmap.course;
  const config = SHOWCASES[code] ?? DEFAULT_SHOWCASE;
  const isLanguageCourse = LANGUAGE_COURSES.includes(code);
  // The mastery headline suits the "… Mastery" programs only. Art and bootcamps get the plain heading.
  const isMasteryProgram = /\bmastery\b/i.test(title);

  const items = roadmap.stages.flatMap((stage) => stage.items);
  const total = (...types: string[]) => items.filter((item) => types.includes(item.item_type)).length;
  const classes = total("class", "conceptual_session");
  const homework = total("assignment");
  const quizzes = total("quiz");
  const projects = total("project");
  const mock = total("mock_interview") > 0 ? (config.mockLabel ?? "Mock Interview") : null;
  const portfolio = items.filter((item) => item.item_type === "project" || item.item_type === "capstone");

  return (
    <div className={styles.showcase}>
      {!isLanguageCourse && (
        <section className={styles.showcaseSection} aria-labelledby="what-you-get-title">
          <header className={styles.showcaseHeader}>
            {isMasteryProgram && <p className={styles.eyebrow}>WHAT YOU GET</p>}
            <h2 id="what-you-get-title">{isMasteryProgram ? "Built for structured mastery" : "What you get"}</h2>
          </header>
          <div className={styles.benefitGrid}>
            <article className={styles.benefitCard}>
              <div className={styles.benefitTop}>
                <span className={styles.benefitLabel}>Curated Classes</span>
                <strong className={styles.benefitValue}>{count(classes, "Class", "Classes")}</strong>
              </div>
              <p className={styles.benefitText}>
                Five evenings with a new class at 9:00 PM, then two rest days to practice and recharge. Every class has
                curated videos, reading guides and a practice task.
              </p>
            </article>
            <article className={styles.benefitCard}>
              <div className={styles.benefitTop}>
                <span className={styles.benefitLabel}>Portfolio</span>
                <strong className={styles.benefitValue}>
                  {projects ? `${count(projects, "Project")} + Capstone` : "Capstone"}
                </strong>
              </div>
              <p className={styles.benefitText}>
                {config.portfolioIntro} <code>/verify/[trackingNo]</code>:
              </p>
              <ul className={styles.portfolioList}>
                {portfolio.map((item) => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ul>
            </article>
            <article className={styles.benefitCard}>
              <div className={styles.benefitTop}>
                <span className={styles.benefitLabel}>Practice &amp; Quizzes</span>
                <strong className={styles.benefitValue}>
                  {count(homework, "Homework Task")} + {count(quizzes, "Quiz", "Quizzes")}
                </strong>
              </div>
              <p className={styles.benefitText}>
                Homework is optional, but it is the best way to get good at this. A module quiz opens the next module at
                90%. The projects and the capstone are required for the certificate.
              </p>
            </article>
            <article className={styles.benefitCard}>
              <div className={styles.benefitTop}>
                <span className={styles.benefitLabel}>Certificate</span>
                <strong className={styles.benefitValue}>
                  {mock ? `Certificate + Badge & ${mock}` : "Certificate + Badge"}
                </strong>
              </div>
              <p className={styles.benefitText}>
                MIT-style verifiable completion certificate with Tracking Number (
                <code>PLA-YYYY-{code.split("-")[1] ?? "CERT"}-XXXXX</code>) + Admin-verified{" "}
                <strong>Hands-On Experience Badge</strong>
                {mock ? ` & Professor Tou Live Voice ${mock}.` : "."}
              </p>
            </article>
          </div>
        </section>
      )}

      <section className={styles.showcaseSection} aria-labelledby="mentors-faculty-title">
        <header className={styles.showcaseHeader}>
          <p className={styles.eyebrow}>MENTORS &amp; FACULTY</p>
          <h2 id="mentors-faculty-title">{isLanguageCourse ? "Your teachers and speaking coach" : "Learn from people who do the job"}</h2>
        </header>
        <div className={styles.facultyGrid}>
          {config.faculty.map((member) => (
            <article key={member.part} className={styles.facultyCard} data-accent={member.accent}>
              <p className={styles.facultyModule}>{member.part}</p>
              <h3>{member.name}</h3>
              {member.role && <p className={styles.facultyRole}>({member.role})</p>}
              <p className={styles.facultyFocus}>{member.focus}</p>
            </article>
          ))}
        </div>
      </section>

      <InteractiveRoadmapCanvas
        key={roadmap.course.id}
        roadmap={roadmap}
        embedded
        eyebrow={config.eyebrow}
        heading={`${roadmap.stages.length}-Module, ${classes}-Class Roadmap`}
      />
    </div>
  );
}
