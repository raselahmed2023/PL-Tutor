# AGENTS.md — PL Academy Engineering & Product Guardrails

## 1. Source of Truth & Architecture
Before creating or modifying any code, always review the specification documents inside `/docs/` alongside the modular curriculum repository structure:
- `/docs/pl_academy_prd.md` — Product requirements, roles, user journeys, and visual rules.
- `/docs/system_design_document.md` — System architecture, 9:00 PM drip math, integrity guard, and caching.
- `/docs/database_design.md` — PostgreSQL + Drizzle ORM schema (`nanoid` `text` primary keys).
- `/docs/api_documentation.md` — Next.js App Router REST API contracts and standard error shapes.
- `/docs/project_structure.md` — Separation of Frontend (`src/app/(public|auth|portal|admin)`, `src/components`, `src/hooks`) and Backend (`src/db`, `src/server`, `src/app/api`, `src/inngest`).
- `/docs/curriculum_engine.md` — 6-layer course architecture, Dual-Track branching, and Bonus Electives.
- `content/courses/<slug>/` & `content/schemas/course.schema.json` — Open-source per-course JSON bundles (`course.json`, `videos.json`, `readings.json`, `quizzes.json`) loaded idempotently by `src/db/seed.ts` and validated via `npm run validate:content`.

### Core Tech Stack
- **Framework:** Next.js (App Router, TypeScript), Tailwind CSS and CSS modules, no component library
- **Auth:** Better Auth (Google, GitHub, Facebook OAuth + Signed JWT Cookie Cache)
- **Database:** PostgreSQL (Neon / Supabase / embedded local PG) + Drizzle ORM
- **AI & Voice:** Vercel AI SDK (Gemini, OpenAI, Anthropic with client-only BYOK headers) + Gemini Multimodal Live API
- **Background Jobs & Email:** Inngest (async course generation), Vercel Cron (nightly video check at `03:00 UTC`, `/api/cron/video-check`) + Resend (Welcome Emails)

### Global Quality-First & Topic-Discussion-First YouTube Sourcing Policy
- Treat **Hindi, English, and Bangla** as equal eligible high-quality pools; never force any single language as a rigid primary tier for general courses (Bangla-medium language courses `PL-ARA-101`, `PL-CHN-101`, and `PL-TUR-101` prioritize Bangla explanations).
- Search/verify public, embeddable (`embeddable=true`), region-unrestricted YouTube videos covering each class or conceptual session's `topic_bullets`.
- Prioritize **topical concept coverage & teaching clarity** over rigid `45m`/`2h` duration buckets: accept educational videos between **6 minutes (`360`s) and 5 hours (`18000`s)**.
- **Class parts:** a class holds as many videos as its outline needs, **up to 8** (`MAX_CLASS_PARTS` in `src/lib/class-parts.ts`). They are numbered `7.1`, `7.2`, … and each one covers named outline points. Never add a video only to fill time.
- **Playlist-Spine First + Basic → Advanced:** try one cohesive playlist per module before any one-off video. Missions 1–2 favor step-by-step foundations over conference talks and crash recaps; Mission 3+ favors intermediate, advanced and university lectures over videos for absolute beginners.
- **Teaching language:** a video needs an audio tag. There are two exceptions: an untagged video inside a `scripts/course-playlists.json` playlist where at least 90% of tagged videos match the declared language, and a proposal in `scripts/academic-proposals.json` where a reviewer names the language and the reason. Neither exception overrides an existing audio tag.
- **Language lessons (Arabic, Chinese, Turkish):** the video's title must name the lesson's topic. A description or an episode number is never enough. Topic words come from `scripts/language-topics.json` and `languageConcepts` in `scripts/review-topics.ts`.
- **Real hours:** `totalHours` is the real length of a course's videos, rounded to a whole hour. Never estimate it. `npm run validate:content` rejects any other number, and publishing in Course Studio recalculates it.
- **Rejected matches:** add a wrong lesson/video pair to `src/server/blocked-matches.ts`. The video stays available to other lessons.
- Populate `fallback_suggestions` with up to 3 runner-up academic backups spanning Hindi, English, and Bangla.

---

## 2. Strict UI, Routing & Content Separation Rules

1. **Theme & Dual Aesthetic:**
   - **All Public, Auth, Portal, Workspace & Admin Routes:** Distraction-free dark theme by default (`#09090B` Obsidian Charcoal background, `#111113` surface cards, `#14532D` / `#10B981` Deep Forest Green accents, `#F59E0B` Amber highlights). Readers can switch to a light paper theme. The choice is saved as `pl-theme`. Check every new screen in both themes.
   - **Certificates & Public Verification (`/verify` & `/verify/[trackingNo]`):** Ultra-minimalist off-white cotton paper (`#FAF9F6`) inspired by MIT Professional Education & Stanford Online, with borderless landscape layout, Islamic geometric girih watermark, small bottom-right QR code, Tracking Number (`PLA-2026-DEMO-00101` etc.), and dual signatures (**Professor YT**, **Professor Tou**).

2. **Authentication (`/login` Only — No Separate Register Page):**
   - Provide a single minimalist Sign In page at `/login` featuring only the **PL Academy** emblem/title and OAuth buttons for **Google (Gmail)**, **GitHub**, and **Facebook**.
   - First-time OAuth logins automatically create the learner record, generate a unique `student_code` (e.g., `PLA-2026-0412`), sync browser IANA timezone, and dispatch a Welcome Email.

3. **Hidden Student Portal (`/dashboard`) & Unified Navbar:**
   - **Never** expose `Student Portal` or `Dashboard` prominently on the public homepage or public front navigation (`Open course catalog` on `/` shows 9 featured courses as cards without category filter pills: three per line on a desktop, two on a tablet, one on a phone. Full filtering lives on `/courses`).
   - Keep the navbar slim (`60px`, `56px` on small screens) and see-through with a blur. The theme switch is an icon-only button without a text label.
   - Keep `/dashboard` protected behind authentication and accessible via `ProfileDropdown` or direct URL, without duplicate Logout/Gems header clutter. `/admin` shares the same unified top navbar and includes a **Students & Notices** monitoring + announcement tab (`POST /api/admin/notices`).

4. **Strictly Separated News & Blog Feeds (`/news` + Unified `/blog` with 2 Isolated Tabs):**
   - Do **NOT** render any pinned `Admin Notice` banner on public feeds.
   - **Daily News (`/news`):** Automated daily briefing filtered by `All`, `BD Finance & Tech`, `International`, `Business`, `Tech`, `Science`, and `Art`.
   - **Blog (`/blog`):** Single unified route with two completely separate tabs — **Student** (`/blog?tab=student`, featuring learner essays + compact `+ Write Post` composer for logged-in users) and **Admin** (`/blog?tab=admin`, official platform articles written by Admin only); `/blog/student` and `/blog/admin` redirect cleanly to `/blog?tab=...`.
   - **Detailed Blog Pages (`/blog/[slug]`):** Full article view with tags, copyable share link, a like button (one like per signed-in reader), and authenticated comments thread (Admin permanent delete capability). Feed cards show the like and comment counts.

5. **Full-Width Animated Minimalist Roadmap (`/roadmap/[slug]`):**
   - Render a centered full-width `roadmap.sh`-style vertical spine & alternating branch pills (`max-width: 1160px`) with GPU-accelerated SVG connector animations (`prefers-reduced-motion` respected) and a header `EnrollButton`. The GitHub repository is linked once, in the page footer (`Source on GitHub`). No right-side `StageInspector` drawer.
   - The heading `Built for structured mastery` belongs only to courses with "Mastery" in their title. Every other course uses `What you get`. The language courses (Arabic, Chinese, Turkish, English) show neither, because they aren't job programs.
   - Never name a course length (days, weeks or months) in titles, summaries or pages. Titles count classes (`Class 01: …`).

6. **Unified Inline Workspace (`/courses/[slug]` — No Separate `/arena` Page):**
   - **Distraction-Free YouTube Player:** Uses `controls=0&rel=0&modestbranding=1&iv_load_policy=3`, a custom React control bar, and an Obsidian Resume Overlay when `paused`/`ended` to mask native `"More videos"` recommendations.
   - **Recommended Blogs & Reading:** Displays **1–2 curated Further Reading links** (`blog`, `docs`, or `guide`) directly below the video player (`data-allow-copy="true"`).
   - **Extensible Plugin Registry (`src/components/plugins/registry.ts`):** Opt-in per-course tools (`leetcode`, `dsa_visualizer`, `monaco`, `excalidraw`, `fde_roleplay`) load lazily via `next/dynamic` using `CoursePluginDefinition`.
   - **Right Collapsible Syllabus Rail:** Displays `Running Module` progress, `Search Lesson`, optional Dual-Track selector, stacked non-squished module lock badges, 3-level `Mission → Module → Items` tree, and collapsible `Bonus Electives`.

7. **Whole-Web Integrity Guard with Smart Copy/Paste Allowlist:**
   - Mount `GlobalIntegrityGuard` in `src/app/layout.tsx` to deter copy, paste, cut, right-click, and screen capture across protected course videos, Learning Insights, instructions, and quizzes, with focus-blur and a subtle user-email watermark.
   - Explicitly allow copy/paste inside containers with `data-allow-copy="true"` (**Assignment/Project/Capstone submission boxes**, **Recommended Blogs & Reading**, **Daily News & Blog pages**, **Keep Notes**, **Workspace plugins**, **Drive/Docs course-request input**, **Tracking Number search**, and **BYOK settings**).

8. **Strict 3-Active-Course Focus Cap (No Student Soft-Cancel):**
   - Enforce a maximum of **3 active enrolled courses** per learner (`Bonus Electives` excluded).
   - Student-initiated soft-cancel is disabled (`403 SOFT_CANCEL_DISABLED`). Learners must complete/finish one active course to free a slot before enrolling in a fourth course.
   - **Full access:** An admin opens every published course with all lessons unlocked. In `/admin` → **Course Access** an admin can open one course completely for one person (`enrollments.full_access_at`). Such a course has no nightly wait, rest days, project lock or quiz lock, and doesn't count toward the 3 courses. Quiz rules, homework review and certificate rules stay the same. Check it with `hasFullAccess` in `src/server/enrollment-service.ts`.
   - **Rhythm:** Classes open on five evenings in a row, then come two rest days without a new class (`src/lib/class-rhythm.ts`). Courses that started before `REST_DAYS_SINCE` keep every class that was already open. Gems can't open a class on a rest day.
   - **Homework:** `optional_assignment` never locks anything and doesn't count toward progress. All of it approved gives the Hands-On Experience Badge. `module_project` and `final_capstone` are required: what follows them opens once they are handed in, and the certificate needs their approval.

---

## 3. Verification Gate Before Completing Any Task
Before finishing any pull request or task:
1. Run `npm run validate:content` and ensure all `content/courses/*` bundles pass cleanly.
2. Run `npm run typecheck` and ensure zero TypeScript errors.
3. Run `npm run lint` and ensure zero lint errors or warnings.
4. Run `npm test` and ensure all tests pass.
5. Run `npm run build` and ensure the production build succeeds cleanly.

Every push to `main` publishes the live site. If a change adds a migration, run it on the live database (with the owner's approval and a fresh backup) **before** pushing the code. See `/docs/deployment_guide.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
