# System Design Document (SDD): PL Academy (v6.1 — Locked)

## 1. System Architecture Overview

PL Academy uses a **Modular Monolith + Async Worker** architecture built in **100% TypeScript**:

* **Application & API Layer (Next.js App Router on Vercel):**
  * **Public Route Group `(public)`:**
    * Dedicated Homepage (`/`) with Cozy Animated Hero, 4-Step Rhythm, Open Course Catalog (`Science`, `Business`, `Art`), Custom Syllabus Callout, and Highlights.
    * Public Interactive Visual Roadmaps (`/roadmap/[slug]`) supporting Mission blocks, Dual-Track branches, and Bonus Electives.
    * Strictly separated News & Blog routes (zero cross-mixing, no pinned Admin Notice banner):
      * Daily News (`/news`) — automated daily briefing across `Business`, `Art`, `Tech`, and `Science`.
      * Admin Blog (`/blog/admin`) — official platform articles authored by Admin only.
      * Student Blog (`/blog/student`) — learner articles + compact `+ Write Post` form for logged-in learners.
      * Detailed Article Page (`/blog/[slug]`) — full article view, copyable share URL, authenticated comments, and Admin permanent delete.
    * Public Tracking-Number Verification (`/verify` & `/verify/[trackingNo]`) rendered in the MIT-inspired off-white (`#FAF9F6`) theme.
  * **Auth Route Group `(auth)`:** Single minimalist Sign In page (`/login` only — no separate `/register` page) supporting **Google (Gmail)**, **GitHub**, and **Facebook** OAuth via Better Auth, with automatic first-login account provisioning and Welcome Email dispatch.
  * **Portal Route Group `(portal)`:**
    * Hidden Student Portal (`/dashboard` — omitted from the public front page and public navbar; accessible via authenticated profile menu or direct URL) managing the 3-course focus cap, soft cancel, and Google Drive/Docs course requests.
    * Actionable Analytics Dashboard (`/analytics`) with streak tracking, On-Time/Late heatmap, 5-tab telemetry, and 20-Gem early-access vault.
    * **Unified Inline Course Workspace (`/courses/[slug]`)** handling ~2-hour sequenced YouTube classes, text instructions, conceptual deep-dive sessions, inline anti-cheat quizzes, inline assignments/projects/capstone, and mock interviews/defenses (no separate `/arena` page).
  * **Admin Route Group `(admin)`:** 4-Tab Operational Control Room (`/admin`, `role === 'admin'` strictly enforced).
  * **Global Protection Layer (`GlobalIntegrityGuard`):** Mounted in `src/app/layout.tsx` to enforce site-wide screenshot deterrence, email watermarking, and protected-content copy/paste blocking while explicitly permitting copy/paste inside `data-allow-copy="true"` regions (**Assignment submission boxes**, **Daily News & Blog pages/links**, **Keep Notes**, and utility inputs).
  * **Custom Error Boundary (`not-found.tsx`):** Animated boiling beaker 404 page with horizontal `PL` monogram, animated water waves, and **"Go to Home Page"** CTA.
* **Database Layer:** **PostgreSQL (Neon / Supabase)** with **Drizzle ORM** (`21` core tables, uniform CUID2/NanoID `text` primary keys).
* **Async Background Workers (Inngest):** Two-pass Curriculum Engine (reading public view-only Google Drive/Docs links ephemerally + assembling ~2-hour sequenced YouTube classes + optional Missions/Dual-Track/Bonus Electives) and daily `03:00 UTC` dead-link audit cron.
* **Zero-Storage Ephemeral Design:** Zero binary uploads (Google Drive/Docs links only), on-the-fly certificate PDFs (`@react-pdf/renderer`), and client-only 1-hour TTL for Professor Tou chat.

---

## 2. Locked Architectural Decisions

| # | Decision Area | Locked Choice | Rationale |
| :--- | :--- | :--- | :--- |
| **1** | **Inline Workspace Model** | **Unified `/courses/[slug]` Stage + `Previous / Next`** | Videos, instructions, conceptual sessions, interleaved assignments, 90% quizzes, projects, capstone, and mock interviews all run inline inside one unbroken sequence. |
| **2** | **Curriculum Hierarchy** | **Course → `missions` (opt.) → `modules` → `module_items` → `class_videos`** | Supports simple 3-module courses and 6-month bootcamp hierarchies (Missions, Dual-Track Industry vs. Thesis branches, Conceptual Sessions, Bonus Electives). |
| **3** | **Content Feed Separation** | **Isolated `/news`, `/blog/admin`, `/blog/student` + `/blog/[slug]`** | Keeps automated Daily News, Admin articles, and Student articles strictly separated with zero cross-mixing and dedicated full-article detail pages. |
| **4** | **Global Integrity Scope** | **Whole-Web Guard with Smart Allowlist (`data-allow-copy="true"`)** | Protects videos, insights, and quiz prompts site-wide (`PrintScreen`, focus-blur, watermark, copy block) while explicitly allowing copy/paste in Assignment submission boxes, Daily News/Blogs, and utility inputs. |
| **5** | **Pacing & Drip Schedule** | **Day 1 Instant · Day 2+ 9:00 PM Computed On-Read** | Computed dynamically in learner's timezone (`-2h` or `-3h` when 20 Gems redeemed). Zero per-user cron jobs. |
| **6** | **Enrollment Focus Cap** | **Max 3 Active Courses + Soft Cancel** | Transactionally enforced on enroll; soft cancel frees a slot and resets progress to Day 1 if re-enrolled later. Bonus Elective modules never count toward the 3-course cap. |
| **7** | **BYOK API Key Storage** | **Client-Only (`localStorage` + HTTPS Headers)** | Zero user API keys stored in PostgreSQL. |
| **8** | **Opt-In Plugin Loading** | **Strict Lazy Plugin Registry (`next/dynamic`)** | Heavy tools (`dsa_visualizer`, `monaco`, `excalidraw`) only bundle/mount on courses that enable them. |

---

## 3. Key Engineering Pipelines

### A. Two-Pass Curriculum Engine (see `docs/curriculum_engine.md`)
1. Learner submits `course_requests` with a Google Drive/Docs view-only link, raw outline, or topic (plus optional `enable_dual_track` preference).
2. Admin triggers **Generate Draft** → Inngest worker runs:
   * **Ephemeral Link Reader:** Reads view-only Drive/Docs content in memory (zero file storage).
   * **Pass 1 (Architect):** Generates `missions` (including `shared`, `industry`, `thesis`, and `bonus` tracks if applicable), tool/domain-pillar `modules`, and sequential `module_items` (`class` with 6–10 `topic_bullets` + `learning_insights`, `conceptual_session`, interleaved `assignment`, `quiz`, `project`, `capstone`, and `mock_interview`).
   * **Pass 2 (Builder & Option A YouTube Sourcer):** Stitches 1 deep lecture or 3–6 sub-videos totaling ~1.5–2.0 hours per `class` / `conceptual_session` (Tier 1 native credible educators → Tier 2 MIT/Stanford/Harvard/UC Berkeley/CMU/Princeton + `videoEmbeddable=true`) into `class_videos`, and generates 90% quiz banks + assignment rubrics.
3. Admin reviews in Studio, swaps any sub-videos, configures plugins/speed cap, and publishes. (During Phases 1–4 of buildout, only 1 seed course `PL-DEMO-101` is populated; full courses are added in Phase 5.)

### B. Dual-Track & Bonus Elective Resolution
* For dual-track courses (`courses.has_dual_track = true`), all `missions.track_key = 'shared'` modules load first. Once Foundation is completed, the learner selects `enrollments.selected_track` (`'industry' | 'thesis'`) via `PATCH /api/courses/[slug]/track`, dynamically filtering the Right Syllabus Rail and `Previous`/`Next` sequence to their chosen specialization.
* `missions.is_bonus_reward = true` modules appear in a separate collapsible **Bonus Electives** section and never block course completion or certificate issuance.

### C. GlobalIntegrityGuard & Inline Quiz Lock
* Mounted globally in `src/app/layout.tsx`:
  * Checks `event.target.closest('[data-allow-copy="true"]')` before blocking `copy`, `paste`, `cut`, or `contextmenu`.
  * `data-allow-copy="true"` is placed on: Assignment/Project/Capstone submission boxes, `/news` and `/blog/*` routes, Keep Notes editor, Drive/Docs request input, Tracking Number search, and BYOK modal.
* When the inline workspace stage switches to `item_type === 'quiz'` in active state:
  * Right Syllabus Rail, Keep Notes, and Professor Tou drawer are temporarily locked.
  * `visibilitychange` and `window.blur` immediately call `POST /api/quizzes/attempts/[id]/terminate` (+10-minute cooldown).

### D. Day 1 Instant + Day 2+ 9:00 PM Drip & 20-Gem Early Unlock
* Class 1 of Module 1 unlocks immediately on enrollment.
* Class `k >= 2` unlocks at `21:00` local time (`-2h` or `-3h` if 20 Gems redeemed via atomic `POST /api/gems/redeem-early-access`).
* Completing today's class within 24h logs `completed_on_time = true`, increments `current_streak`, and credits `+10 Gems`. Passing a Module Quiz (`>= 90%`) credits `+25 Gems` and unlocks the next module.

### E. Daily Dead-Link Audit & On-The-Fly Certificates
* Inngest daily cron (`0 3 * * *`) checks all active `class_videos.youtube_video_id` records and auto-populates 3 academic replacements for broken links.
* Certificates render on-the-fly via `GET /api/certificates/[trackingNo]/pdf` with small corner QR code, Islamic geometric girih watermark, Tracking Number, and dual signatures (**Professor YT**, **Professor Tou**), verified publicly at `/verify/[trackingNo]`.