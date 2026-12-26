# System Design Document (SDD): PL Academy

Updated 26 December 2026.

## 1. System Architecture Overview

PL Academy uses a **Modular Monolith + Async Worker** architecture built in **100% TypeScript**:

* **Application & API Layer (Next.js App Router on Vercel):**
  * **Public Route Group `(public)`:**
    * Dedicated Homepage (`/`) with hero, study rhythm, 9 featured course cards, syllabus callout, highlights, and FAQ. The full catalog with filters (`Science`, `Business`, `Art`) is at `/courses`.
    * Public Interactive Visual Roadmaps (`/roadmap/[slug]`) supporting Mission blocks, Dual-Track branches, and Bonus Electives.
    * Strictly separated News & Blog feeds (zero cross-mixing, no pinned Admin Notice banner):
      * Daily News (`/news`) — automated daily briefing across `BD Finance & Tech`, `International`, `Business`, `Tech`, `Science`, and `Art`.
      * Blog (`/blog`) — one page with two separate tabs: **Student** (`?tab=student`, learner articles + compact `+ Write Post` form for logged-in learners) and **Admin** (`?tab=admin`, official platform articles authored by Admin only).
      * Detailed Article Page (`/blog/[slug]`) — full article view, copyable share URL, likes, authenticated comments, and Admin permanent delete.
    * Public Tracking-Number Verification (`/verify` & `/verify/[trackingNo]`) rendered in the MIT-inspired off-white (`#FAF9F6`) theme.
  * **Auth Route Group `(auth)`:** Single minimalist Sign In page (`/login` only — no separate `/register` page) supporting **Google (Gmail)**, **GitHub**, and **Facebook** OAuth via Better Auth, with automatic first-login account provisioning and Welcome Email dispatch.
  * **Portal Route Group `(portal)`:**
    * Hidden Student Portal (`/dashboard` — omitted from the public front page and public navbar; accessible via authenticated profile menu or direct URL) managing the 3-course focus cap and Google Drive/Docs course requests.
    * Actionable Analytics Dashboard (`/analytics`) with streak tracking, On-Time/Late heatmap, 5-tab telemetry, and 20-Gem early-access vault.
    * **Unified Inline Course Workspace (`/courses/[slug]`)** handling YouTube classes in up to 8 numbered parts, text instructions, conceptual deep-dive sessions, inline anti-cheat quizzes, inline assignments/projects/capstone, and mock interviews/defenses (no separate `/arena` page).
  * **Admin Route Group `(admin)`:** Control Room (`/admin`, `role === 'admin'` strictly enforced) with seven tabs: Course Requests & Studio, Assignment Review, Dead-Link Audit, Blog Moderation, Student Analytics, Students & Notices, and Course Access.
  * **Global Protection Layer (`GlobalIntegrityGuard`):** Mounted in `src/app/layout.tsx`. Inside protected content (`data-protected-content="true"`, the classroom) it shows the learner's email as a watermark, covers the page when it loses focus, and blocks copy, paste and right-click. Copy and paste stay allowed everywhere else and inside `data-allow-copy="true"` regions (**Assignment submission boxes**, **Keep Notes**, reading links and plugins).
  * **Custom Error Boundary (`not-found.tsx`):** Animated boiling beaker 404 page with horizontal `PL` monogram, animated water waves, and **"Go to Home Page"** CTA.
* **Database Layer:** **PostgreSQL** (Neon on the live site) with **Drizzle ORM** (`30` tables, NanoID `text` primary keys).
* **Async Background Workers (Inngest):** Two-pass Curriculum Engine (reading public view-only Google Drive/Docs links ephemerally + assembling classes from several YouTube parts + optional Missions/Dual-Track/Bonus Electives). The nightly video check at `03:00 UTC` runs with Vercel Cron, and with Inngest when its keys are set.
* **Zero-Storage Ephemeral Design:** Zero binary uploads (Google Drive/Docs links only), on-the-fly certificate PDFs (`@react-pdf/renderer`), and client-only 1-hour TTL for Professor Tou chat.

---

## 2. Architectural Decisions

| # | Decision Area | Choice | Rationale |
| :--- | :--- | :--- | :--- |
| **1** | **Inline Workspace Model** | **Unified `/courses/[slug]` Stage + `Previous / Next`** | Videos, instructions, conceptual sessions, interleaved assignments, 90% quizzes, projects, capstone, and mock interviews all run inline inside one unbroken sequence. |
| **2** | **Curriculum Hierarchy** | **Course → `missions` (opt.) → `modules` → `module_items` → `class_videos`** | Supports simple 3-module courses and 6-month bootcamp hierarchies (Missions, Dual-Track branches, Conceptual Sessions, Bonus Electives). |
| **3** | **Content Feed Separation** | **`/news` + `/blog` with two isolated tabs + `/blog/[slug]`** | Keeps automated Daily News, Admin articles, and Student articles strictly separated with zero cross-mixing and dedicated full-article detail pages. |
| **4** | **Global Integrity Scope** | **Whole-Web Guard, Copy Block Only in the Classroom** | Protects videos, insights, and quiz prompts (`PrintScreen`, focus-blur, watermark, copy block) while allowing copy/paste in Assignment submission boxes, Daily News/Blogs, and utility inputs. |
| **5** | **Pacing & Drip Schedule** | **Five Evenings at 9:00 PM, Two Rest Days, Computed On-Read** | Computed dynamically in learner's timezone (`-2h` or `-3h` when 20 Gems redeemed). Zero per-user cron jobs. Homework is optional and closes nothing. A project or capstone has to be handed in before the next lesson opens. |
| **6** | **Enrollment Focus Cap** | **Max 3 Active Courses, No Student Cancel** | Transactionally enforced on enroll. A learner frees a slot by finishing a course. Bonus Elective modules and courses with full access never count toward the 3-course cap. Admins have no limit. |
| **7** | **BYOK API Key Storage** | **Client-Only (`sessionStorage` + HTTPS Headers)** | Zero user API keys stored in PostgreSQL. The key is cleared at logout and when the tab closes. |
| **8** | **Opt-In Plugin Loading** | **Strict Lazy Plugin Registry (`next/dynamic`)** | Heavy tools (`dsa_visualizer`, `monaco`, `excalidraw`) only bundle/mount on courses that enable them. |

---

## 3. Key Engineering Pipelines

### A. Two-Pass Curriculum Engine (see `docs/curriculum_engine.md`)
1. Learner submits `course_requests` with a Google Drive/Docs view-only link, raw outline, or topic (plus optional `enable_dual_track` preference).
2. Admin triggers **Generate Draft** → Inngest worker runs:
   * **Ephemeral Link Reader:** Reads view-only Drive/Docs content in memory (zero file storage).
   * **Pass 1 (Architect):** Generates `missions` (including `shared`, branch, and `bonus` tracks if applicable), tool/domain-pillar `modules`, and sequential `module_items` (`class` with 6–10 `topic_bullets` + `learning_insights`, `conceptual_session`, interleaved `assignment`, `quiz`, `project`, `capstone`, and `mock_interview`).
   * **Pass 2 (Builder & YouTube Sourcer):** Selects one or more YouTube videos for each `class` / `conceptual_session` (Hindi, English and Bangla count equally, every video is checked with the YouTube Data API), saves them in `class_videos`, and generates quiz banks of 20 questions + assignment rubrics.
3. Admin reviews in Studio, adds or swaps parts (up to 8 per class), approves videos and quizzes, configures plugins/speed cap, and publishes. Publishing runs the quality report first and stops on any open issue.

### B. Dual-Track & Bonus Elective Resolution
* For dual-track courses (`courses.has_dual_track = true`), all `missions.track_key = 'shared'` modules load first. Once Foundation is completed, the learner selects `enrollments.selected_track` (`'industry' | 'thesis'` or `'product_management' | 'product_design'`) via `PATCH /api/courses/[slug]/track`, dynamically filtering the Right Syllabus Rail and `Previous`/`Next` sequence to their chosen specialization.
* `missions.is_bonus_reward = true` modules appear in a separate collapsible **Bonus Electives** section and never block course completion or certificate issuance.

### C. GlobalIntegrityGuard & Inline Quiz Lock
* Mounted globally in `src/app/layout.tsx`:
  * Blocks `copy`, `paste`, `cut` and `contextmenu` only inside `data-protected-content="true"`, which wraps the classroom.
  * `data-allow-copy="true"` lifts the block inside the classroom for Assignment/Project/Capstone submission boxes, Keep Notes, reading links and plugins. Public pages also carry it on `/news`, `/blog/*`, Tracking Number search and the BYOK dialog.
* When the inline workspace stage switches to `item_type === 'quiz'` in active state:
  * Right Syllabus Rail, Keep Notes, and Professor Tou drawer are temporarily locked.
  * `visibilitychange` and `window.blur` immediately call `POST /api/quizzes/attempts/[id]/terminate` (+10-minute cooldown).

### D. Five Classes, Two Rest Days, 9:00 PM Drip & 20-Gem Early Unlock
* Class 1 of Module 1 unlocks immediately on enrollment.
* Class `k >= 2` unlocks at `21:00` local time (`-2h` or `-3h` if 20 Gems redeemed via atomic `POST /api/gems/redeem-early-access`). After every fifth class come two days without a new class (`src/lib/class-rhythm.ts`): class 6 opens 7 days after class 1.
* Homework never closes a lesson. A project or capstone keeps the lessons after it closed until it is handed in. A module quiz keeps the next module closed until the learner passes it. Bonus electives ignore the quiz lock.
* **Full access** (an admin account, or `enrollments.full_access_at`) skips all of these locks. `getWorkspace` and `getItemSchedule` still compute the nightly time, because it decides whether a class counts as on time.
* Completing a class before the next one opens logs `completed_on_time = true`, increments `current_streak` (rest days don't break it), and credits `+10 Gems`. Passing a Module Quiz (`>= 90%`) credits `+25 Gems` and unlocks the next module.

### E. Daily Dead-Link Audit & On-The-Fly Certificates
* Vercel Cron (`0 3 * * *`, `/api/cron/video-check`) checks all `class_videos.youtube_video_id` records, marks unavailable ones as `broken` and returning ones as `active`, and keeps up to 3 replacement suggestions for the admin. New suggestions need YouTube searches, which are switched off on the live site (`YOUTUBE_SEARCH_BUDGET=0`).
* Certificates render on-the-fly via `GET /api/certificates/[trackingNo]/pdf` with small corner QR code, Islamic geometric girih watermark, Tracking Number, and dual signatures (**Professor YT**, **Professor Tou**), verified publicly at `/verify/[trackingNo]`.
* A certificate is issued when all required classes are complete, every quiz is passed with at least 90%, and all module projects and the one final capstone are approved. Bonus electives and the other branch don't count.

### F. Hosting & Releases
* Vercel builds every push to `main` and serves the functions from `cle1` (`vercel.json`). The database is Neon PostgreSQL.
* `next.config.ts` sends security headers: HSTS, no framing by other sites, no MIME sniffing, a strict referrer policy, and microphone access only for this site.
* Migrations run by hand before a release. See the [deployment guide](deployment_guide.md).