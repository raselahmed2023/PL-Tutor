<div align="center">

<a href="#why-pl-academy">
  <img src="./docs/assets/readme-hero.svg" alt="PL Academy — Your Evening Classroom" width="100%" />
</a>

<br /><br />

[![CI](https://github.com/raselahmed2023/PL-Tutor/actions/workflows/ci.yml/badge.svg)](https://github.com/raselahmed2023/PL-Tutor/actions/workflows/ci.yml)
[![License: MIT + CC BY-SA 4.0](https://img.shields.io/badge/License-MIT%20%2B%20CC%20BY--SA%204.0-10B981?style=flat-square)](LICENSE)
[![Courses: 20 Structured](https://img.shields.io/badge/Courses-20%20Structured-059669?style=flat-square)](#course-catalog)
[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](package.json)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle%20ORM-4169E1?style=flat-square&logo=postgresql&logoColor=white)](package.json)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle%20ORM-0.45-C5F74F?style=flat-square)](package.json)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-10B981?style=flat-square)](CONTRIBUTING.md)

<p>
  <a href="https://pl-tutor.vercel.app"><strong>Live Site</strong></a> ·
  <a href="#why-pl-academy">Why PL Academy</a> ·
  <a href="#features">Features</a> ·
  <a href="#course-catalog">Course Catalog</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#deployment">Deployment</a> ·
  <a href="#contribute">Contribute</a> ·
  <a href="#license">License</a>
</p>

</div>

---

## Why PL Academy

Self-study fails when platforms reward endless browsing instead of steady finishing. **PL Academy (`PL-Tutor`)** is an open-source evening classroom engineered for calm, deliberate skill mastery: visitors explore clean [`roadmap.sh`-inspired](docs/curriculum_engine.md) roadmaps freely, learners commit to **at most 3 active courses** at once, and classes unlock at **9:00 PM local time on five evenings, followed by two rest days**, with curated lectures, two further reading links per class, a practice task for every class, 90%-gated timed quizzes, **Professor Tou** AI mentoring, and cryptographically verifiable certificates.

<div align="center">
  <img src="./docs/assets/learning-rhythm.svg" alt="PL Academy 4-Step Learning Rhythm" width="100%" />
</div>

---

## Features

| Area | What PL Academy Ships |
| --- | --- |
| **Course Cards & Catalog** | The homepage shows nine courses as cards: three per line on a desktop, two on a tablet and one on a phone. `/courses` lists every course with category filters and search. The hours on each card are the real length of its videos. |
| **Animated Minimalist Roadmaps** | Full-width centered `roadmap.sh`-style vertical curriculum spine at `/roadmap/[slug]` with GPU-accelerated SVG connectors, Dual-Track branching, header `EnrollButton`, and a direct GitHub contribution bar. |
| **3-Course Focus Cap, 9:00 PM Drip & Rest Days** | Learners hold at most **3 active enrollments** (`Bonus Electives` excluded; soft-cancel disabled) so finishing a course opens the next slot. A course that an admin opened for a learner doesn't use a slot. Five classes unlock on five evenings at `9:00 PM` local time, then two rest days give time for practice. A **20-Gem Vault** opens tomorrow's class two or three hours early. |
| **Distraction-Free Classroom** | Inline workspace at `/courses/[slug]` using `controls=0&rel=0&modestbranding=1` YouTube embeds, a custom React player bar, Obsidian pause/end resume overlays masking `"More videos"` shelves, up to **8 video parts per class** (`7.1`, `7.2`, …) matched to the points of its outline, and **1–2** beginner-friendly reading guides per class. |
| **Anti-Cheat Inline Assessments** | Optional but strongly encouraged homework and required projects, both reviewed by an admin, **90%-gated** module quizzes (`20` different MCQs, `20`-min timer, server-stripped `correctIndex`), and `GlobalIntegrityGuard` focus-blur/copy deterrence with a smart `data-allow-copy="true"` allowlist for notes, readings, code sandboxes, and submission boxes. |
| **Professor Tou (Live AI & Voice)** | On-demand floating mentor (`text` + **Gemini Multimodal Live** voice mock interviews) built on Vercel AI SDK across Gemini, OpenAI, and Anthropic with strictly client-side **BYOK** request headers. |
| **Verifiable Credentials (`/verify`)** | On-the-fly borderless cotton-paper (`#FAF9F6`) PDF certificates (`@react-pdf/renderer`), Islamic girih watermark, corner QR code, SHA-256 verification hash, **Open Badges 3.0** assertions, and public lookup at `/verify/[trackingNo]`. |
| **Light & Dark Theme** | Icon-only switch in the slim, see-through `PublicNavbar`. The choice is saved as `pl-theme` (`dark` obsidian by default, or `light` paper) and applied before the first paint by the script in `src/app/layout.tsx`. |
| **Analytics, News Wire & Unified Blog** | `/analytics` attendance heatmap + Gem ledger, `/news` daily RSS briefing (Bangladesh finance and tech, international, `Business`, `Tech`, `Science`, `Art`), and a single `/blog` feed with isolated **Student** and **Admin** tabs (`?tab=student` / `?tab=admin`). Signed-in readers can **like** and **comment** on every article. |
| **Admin Control Room (`/admin`)** | **Course Studio** (curriculum builder, plugin toggles, multilingual video swapper, publication checks), assignment review, dead-link queue, blog moderation, student analytics, **Students & Notices** (per-course progress, Active/Inactive status, and targeted announcements), and **Course Access**, which opens every lesson of one course for one person. Admins can open every course themselves. |
| **Extensible Plugin Registry** | Typed `CoursePluginDefinition` registry in [`src/components/plugins/registry.ts`](src/components/plugins/registry.ts) lazy-loading opt-in per-course tools (`leetcode`, `dsa_visualizer`, `monaco`, `excalidraw`, `fde_roleplay`) via `next/dynamic`. |

---

## Course Catalog

All **20 courses** live as version-controlled JSON bundles under [`content/courses/`](content/courses):

| Courses | Modules | Classes | Videos | Video hours | Homework | Projects & capstones | Reading links | Module quizzes |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 20 | 165 | 665 | 3,569 | 1,268 | 700 (optional) | 84 (required) | 2,898 | 165 (20 questions each) |

**Video hours** are the real length of a course's videos, rounded to a whole hour. The two courses with a choice of path (`PL-AIML-301` and `PL-PDM-201`) count the videos of both paths. Every module has an open quiz. AI reviewers checked the questions, but no teacher has reviewed them yet. The [project status](docs/implementation_tracker.md) lists what is open.

<details>
<summary><strong>Browse All 20 Structured Courses (Engineering &amp; AI · Data, Product &amp; Business · Languages &amp; Visual Arts)</strong></summary>

### Engineering, AI & Security (11 Courses)

| Code | Course Title | Classes | Video hours | Language | Bundle |
| --- | --- | :---: | :---: | --- | --- |
| `PL-DEMO-101` | Relational Data for a Lending Library | 2 | 3h | English | [`content/courses/pl-demo-101`](content/courses/pl-demo-101) |
| `PL-CSF-101` | CS Foundation Track: C, C++, Data Structures & Algorithms | 18 | 43h | English | [`content/courses/cs-foundation-c-cpp-dsa`](content/courses/cs-foundation-c-cpp-dsa) |
| `PL-DSA-101` | Data Structures & Algorithms Mastery | 8 | 19h | English | [`content/courses/data-structures-algorithms-mastery`](content/courses/data-structures-algorithms-mastery) |
| `PL-LC-201` | LeetCode Coding Interview Mastery | 13 | 36h | English | [`content/courses/leetcode-interview-mastery`](content/courses/leetcode-interview-mastery) |
| `PL-FDE-201` | Forward Deployed & AI-Native Engineering | 33 | 97h | English | [`content/courses/forward-deployed-engineering`](content/courses/forward-deployed-engineering) |
| `PL-FSAI-201` | Next-Level Full-Stack & AI Engineering | 12 | 29h | English | [`content/courses/next-level-full-stack-ai-engineering`](content/courses/next-level-full-stack-ai-engineering) |
| `PL-N8N-201` | AI Agent & Automation Engineering Bootcamp with n8n | 24 | 56h | English | [`content/courses/ai-agent-automation-n8n`](content/courses/ai-agent-automation-n8n) |
| `PL-AIML-301` | AI & Machine Learning Engineering | 9 | 34h | English | [`content/courses/ai-machine-learning-engineering`](content/courses/ai-machine-learning-engineering) |
| `PL-AISD-402` | AI System Design Mastery | 42 | 95h | English | [`content/courses/ai-system-design`](content/courses/ai-system-design) |
| `PL-AIE-401` | Complete AI Engineering Course | 76 | 209h | English | [`content/courses/complete-ai-engineering-course`](content/courses/complete-ai-engineering-course) |
| `PL-CYB-201` | Cyber Security and Ethical Hacking | 52 | 133h | English | [`content/courses/cyber-security-ethical-hacking`](content/courses/cyber-security-ethical-hacking) |

### Data, Product & Business (4 Courses)

| Code | Course Title | Classes | Video hours | Language | Bundle |
| --- | --- | :---: | :---: | --- | --- |
| `PL-DA-101` | Full Stack Data Analytics Bootcamp | 9 | 28h | English | [`content/courses/full-stack-data-analytics-bootcamp`](content/courses/full-stack-data-analytics-bootcamp) |
| `PL-BI-201` | Business Intelligence (BI) Analyst | 8 | 26h | English | [`content/courses/bi-analyst-bootcamp`](content/courses/bi-analyst-bootcamp) |
| `PL-FIN-101` | Financial Modelling | 12 | 34h | English | [`content/courses/financial-modelling`](content/courses/financial-modelling) |
| `PL-PDM-201` | Product Design & Management Mastery | 13 | 27h | English | [`content/courses/product-design-management-mastery`](content/courses/product-design-management-mastery) |

### Languages & Visual Arts (5 Courses)

| Code | Course Title | Classes | Video hours | Language | Bundle |
| --- | --- | :---: | :---: | --- | --- |
| `PL-ENG-101` | Natural Spoken English & All-Round Fluency Bootcamp | 60 | 94h | English | [`content/courses/natural-english-fluency`](content/courses/natural-english-fluency) |
| `PL-ARA-101` | আরবি ভাষা শিক্ষা — বাংলা থেকে সাবলীল কথোপকথন (Primary to Mid-Level B1+) | 90 | 113h | Bangla | [`content/courses/arabic-fluency-bangla`](content/courses/arabic-fluency-bangla) |
| `PL-CHN-101` | চাইনিজ (মান্দারিন) ভাষা শিক্ষা — বাংলা মাধ্যম (Primary to HSK 3–4 / B1+) | 90 | 85h | Bangla | [`content/courses/mandarin-chinese-bangla`](content/courses/mandarin-chinese-bangla) |
| `PL-TUR-101` | তুর্কি (Turkish) ভাষা শিক্ষা — বাংলা মাধ্যম (Primary to Mid-Level B1+) | 90 | 96h | Bangla | [`content/courses/turkish-fluency-bangla`](content/courses/turkish-fluency-bangla) |
| `PL-ART-102` | Visual Composition & Architectural Design | 4 | 12h | English | [`content/courses/visual-composition-architectural-design`](content/courses/visual-composition-architectural-design) |

</details>

---

## Architecture

```mermaid
flowchart LR
  subgraph Content["Open-Source Curriculum (CC BY-SA 4.0)"]
    C["content/courses/<slug>/\n(course, videos, readings, quizzes JSON)"]
    S["content/schemas/course.schema.json"]
    V["npm run validate:content"]
    C --> V
    S --> V
  end

  subgraph Data["Persistence & Pacing"]
    Seed["src/db/seed.ts (Idempotent Loader)"]
    PG[("PostgreSQL + Drizzle ORM")]
    V --> Seed --> PG
  end

  subgraph App["Next.js App Router (MIT)"]
    Public["Public Showcase\n/, /courses, /roadmap/[slug], /news, /blog, /verify"]
    Work["Workspace (/courses/[slug])\nDistraction-Free Player + Quizzes + Reading"]
    Plug["Lazy Plugin Registry\n(leetcode, dsa_visualizer, monaco, excalidraw, fde_roleplay)"]
    Admin["Portal & Admin\n/dashboard, /analytics, /admin"]
    PG <--> Public
    PG <--> Work
    Work --> Plug
    PG <--> Admin
  end

  subgraph Async["AI & Background Services"]
    Tou["Professor Tou Router\nVercel AI SDK (BYOK / Server) + Gemini Live"]
    Inngest["Inngest Jobs + Resend\nCourse Requests, Welcome Mail"]
  end

  Work <--> Tou
  Admin <--> Inngest
  PG <--> Inngest
```

Further reading in [`docs/`](docs/):

- **Design:** [product requirements](docs/pl_academy_prd.md) · [system design](docs/system_design_document.md) · [database](docs/database_design.md) · [API](docs/api_documentation.md) · [project structure](docs/project_structure.md) · [curriculum engine](docs/curriculum_engine.md)
- **Operations:** [environment setup](docs/environment_setup.md) · [database migrations](docs/database_migration_guide.md) · [deployment](docs/deployment_guide.md)
- **Status:** [what is done and open](docs/implementation_tracker.md) · [test results](docs/testing_report.md)

---

## Quick Start

Preview PL Academy locally in **under 5 minutes** using **Node.js 24+** and **npm 11+** — **zero paid API keys required** thanks to the bundled `embedded-postgres` fixture:

```powershell
git clone https://github.com/raselahmed2023/PL-Tutor.git
cd PL-Tutor
npm install
npm run test:fixture
```

Open in your browser:
- Demo Workspace: `http://127.0.0.1:3174/courses/pl-demo-101`
- Animated Roadmap: `http://127.0.0.1:3174/roadmap/pl-demo-101`
- Verified Certificate: `http://127.0.0.1:3174/verify/PLA-2026-DEMO-00101`

For persistent local PostgreSQL development (see [environment setup](docs/environment_setup.md)):

```powershell
Copy-Item .env.example .env.local   # Set DATABASE_URL, BETTER_AUTH_SECRET, etc.
npm run db:migrate
npm run db:seed                     # Seeds PL-DEMO-101 + demo certificate PLA-2026-DEMO-00101
npm run db:seed -- --drafts         # Optionally seeds all 19 draft courses as well
npm run dev
```

<details>
<summary><strong>Environment Variables (<code>.env.example</code>) &amp; Verification Gate Commands</strong></summary>

| Variable Group | Keys in [`.env.example`](.env.example) | Purpose |
| --- | --- | --- |
| **Core & DB** | `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `ADMIN_EMAIL`, `DATABASE_URL`, `PG_POOL_MAX` | App origin, Better Auth signing secret, primary PostgreSQL connection, and Admin bootstrap email. |
| **OAuth Providers** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | Social login buttons on `/login`. |
| **YouTube Sourcing** | `YOUTUBE_API_KEY`, `YOUTUBE_SEARCH_BUDGET`, `YOUTUBE_DETAILS_BUDGET`, `SERPER_API_KEY`, `TAVILY_API_KEY` | Staging video metadata verification & optional web discovery (`search.list` quota guards included). |
| **Jobs & Email** | `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `INNGEST_ENABLE_JOBS`, `CRON_SECRET` | Welcome emails, course generation in the background, and protection of the nightly video check. |
| **AI & Live Voice** | `GOOGLE_GENERATIVE_AI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_MODEL`, `GEMINI_LIVE_MODEL`, `GEMINI_LIVE_API_VERSION`, `ANTHROPIC_MODEL`, `OPENAI_MODEL` | Optional server-side Professor Tou keys (learners can also pass client-only BYOK headers). |

**Verification Gate (the same five checks run in [`.github/workflows/ci.yml`](.github/workflows/ci.yml)):**

```powershell
npm run validate:content
npm run typecheck
npm run lint
npm test
npm run build
```

Also run `npm run test:migrations` when you change the database schema. The [testing report](docs/testing_report.md) lists the browser checks.

</details>

---

## Deployment

The site runs on **Vercel** with a **Neon PostgreSQL** database at [pl-tutor.vercel.app](https://pl-tutor.vercel.app). Every push to `main` builds and publishes a new version.

Run new database migrations on the live database **before** you push code that needs them, because the build does not run migrations. The [deployment guide](docs/deployment_guide.md) has the full steps, and [environment setup](docs/environment_setup.md) lists the settings and sign-in callback addresses.

---

## Contribute

PL Academy embraces a `roadmap.sh`-style open curriculum workflow — you don't have to touch backend code to make a meaningful improvement:

| Pathway | How to Contribute | Links |
| --- | --- | --- |
| **Suggest a Better Video or Reading** | Upgrade any class in `content/courses/<slug>/videos.json` or `readings.json`. A class holds up to `8` videos of `6m–5h` that together cover its outline, and at most `2` beginner-friendly reading links. Set `totalHours` to the new video total; `npm run validate:content` tells you the right number. | [`suggest-video.md`](.github/ISSUE_TEMPLATE/suggest-video.md) · [`broken-link.md`](.github/ISSUE_TEMPLATE/broken-link.md) |
| **Add or Refine a Course** | Add a folder under `content/courses/<new-slug>/` matching [`content/schemas/course.schema.json`](content/schemas/course.schema.json) (exactly `20` different MCQs per module quiz, interleaved `class -> assignment` pairs) and run `npm run validate:content`. | [`new-course.md`](.github/ISSUE_TEMPLATE/new-course.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) |
| **Build an Opt-In Workspace Plugin** | Implement `CoursePluginProps`, wrap inputs in `data-allow-copy="true"`, and lazy-register in `COURSE_PLUGIN_REGISTRY` without touching `LearningWorkspace.tsx`. | [`src/components/plugins/registry.ts`](src/components/plugins/registry.ts) · [`CONTRIBUTING.md`](CONTRIBUTING.md) |
| **Report Bugs or Vulnerabilities** | File UI/backend issues with reproduction steps, or privately report security findings via GitHub Security Advisories. | [`bug-report.md`](.github/ISSUE_TEMPLATE/bug-report.md) · [`SECURITY.md`](SECURITY.md) |

All contributors follow our [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) and submit PRs against [`PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md).

---

## License

`PL-Tutor` is dual-licensed (see [`LICENSE`](LICENSE)):
- **Platform Source Code** (`src/`, `scripts/`, `tests/`, configuration): **MIT License**
- **Curriculum Content** (`content/courses/**`, `content/schemas/**`): **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**

---

<div align="center">
  <strong>If PL Academy helps your evening study routine or open-source teaching work, please consider starring the repository!</strong>
</div>
