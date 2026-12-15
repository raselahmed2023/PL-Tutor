# AGENTS.md — PL Academy Engineering & Product Guardrails

## 1. Source of Truth & Architecture
Before creating or modifying any code, always read the locked specification documents inside `/docs/`:
- `/docs/pl_academy_prd.md` — Product requirements, roles, user journeys, and visual rules.
- `/docs/system_design_document.md` — System architecture, 9:00 PM drip math, integrity guard, and caching.
- `/docs/database_design.md` — 21-table PostgreSQL + Drizzle ORM schema (CUID2/NanoID `text` primary keys).
- `/docs/api_documentation.md` — Next.js App Router REST API contracts and standard error shapes.
- `/docs/project_structure.md` — Clean separation of Frontend (`src/app/(public|auth|portal|admin)`, `src/components`, `src/hooks`) and Backend (`src/db`, `src/server`, `src/app/api`, `src/inngest`).
- `/docs/curriculum_engine.md` — 6-layer course architecture, ~2-hour YouTube class assembly, Dual-Track branching, and Bonus Electives.

### Core Tech Stack
- **Framework:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui
- **Auth:** Better Auth (Google, GitHub, Facebook OAuth + Signed JWT Cookie Cache)
- **Database:** PostgreSQL (Neon / Supabase) + Drizzle ORM
- **AI & Voice:** Vercel AI SDK (Gemini, OpenAI, Anthropic with client-only BYOK headers) + Gemini Multimodal Live API
- **Background Jobs & Email:** Inngest (async course generation & daily `03:00 UTC` dead-link cron) + Resend (Welcome Emails)

### Global Quality-First YouTube Sourcing Policy
- Treat **Hindi, English, and Bangla** as equal eligible high-quality pools; never force any single language as a rigid primary tier.
- Search YouTube Data API v3 (`videoEmbeddable=true`) across Hindi, English, and Bangla candidate queries for each class/conceptual session's `topic_bullets`.
- Score candidates by **syllabus topic-bullet coverage, educator/university rigor (MIT OCW, Stanford, Harvard, CMU, Princeton, and vetted Hindi/Bangla/English educators), clarity, and recency**—never by view count alone.
- Pick the **best-fit language per class** (1 deep `90–120 min` lecture or `3–6` sequenced sub-videos totaling `~1.5–2.0 hours`). If the winning language covers the topic bullets well, do not append redundant videos from another language; combine languages only when a specific sub-topic lacks quality coverage in the winning language.
- Populate `fallback_suggestions` with 3 highest-scoring runner-up academic backups spanning Hindi, English, and Bangla.

---

## 2. Strict UI, Routing & Content Separation Rules

1. **Theme & Dual Aesthetic:**
   - **All Public, Auth, Portal, Workspace & Admin Routes:** Distraction-free dark theme (`#09090B` Obsidian Charcoal background, `#111113` surface cards, `#14532D` / `#10B981` Deep Forest Green accents, `#F59E0B` Amber highlights).
   - **Certificates & Public Verification (`/verify` & `/verify/[trackingNo]`):** Ultra-minimalist off-white cotton paper (`#FAF9F6`) inspired by MIT Professional Education & Stanford Online, with borderless landscape layout, Islamic geometric girih watermark, small bottom-right QR code, Tracking Number, and dual signatures (**Professor YT**, **Professor Tou**).

2. **Authentication (`/login` Only — No Separate Register Page):**
   - Provide a single minimalist Sign In page at `/login` featuring only the **PL Academy** emblem/title and OAuth buttons for **Google (Gmail)**, **GitHub**, and **Facebook**.
   - First-time OAuth logins automatically create the learner record, generate a unique `student_code` (e.g., `PLA-2026-0412`), sync browser IANA timezone, and dispatch a Welcome Email.

3. **Hidden Student Portal (`/dashboard`):**
   - **Never** expose `Student Portal` or `Dashboard` prominently on the public homepage or public front navigation.
   - Keep `/dashboard` protected behind authentication and accessible only via the authenticated user's profile menu or direct URL (`/dashboard`).

4. **Strictly Separated News & Blog Feeds (Zero Mixing + No Pinned Admin Notice):**
   - Do **NOT** render any pinned `Admin Notice` banner anywhere.
   - Keep the three feeds completely isolated on separate routes—never mix posts from one feed into another:
     - **Daily News (`/news`):** Automated daily briefing filtered by `All`, `Business`, `Art`, `Tech`, and `Science`.
     - **Admin Blog (`/blog/admin`):** Official platform articles written by Admin only.
     - **Student Blog (`/blog/student`):** Articles written by learners + compact `+ Write Post` tab/form for logged-in learners.
   - **Detailed Blog Pages (`/blog/[slug]`):** Every Admin and Student blog card must link to a full detail page (`/blog/[slug]`) showing the complete article, tags, copyable share link, and authenticated comments thread (with Admin permanent delete capability).

5. **Unified Inline Workspace (`/courses/[slug]` — No Separate `/arena` Page):**
   - Videos (`~2-hour` sequenced YouTube classes), Text Instructions, Conceptual Deep-Dive Sessions, Inline Anti-Cheat Module Quizzes (`90%` pass gate), Inline Interleaved Assignments, Module/Mission Projects, Final Capstone, and Mock Interviews/Defenses all render inline in the main stage with `Previous` / `Next` navigation.
   - Right Collapsible Syllabus Rail displays `Running Module` progress, `Search Lesson`, optional Dual-Track selector (`Industry` vs. `Thesis`), 3-level `Mission → Module → Items` tree, and collapsible `Bonus Electives`.

6. **Whole-Web Integrity Guard with Smart Copy/Paste Allowlist:**
   - Mount `GlobalIntegrityGuard` in `src/app/layout.tsx` to block copy, paste, cut, and right-click across protected course videos, Learning Insights, instructions, and quizzes, plus `PrintScreen` deterrence, focus-blur, and a subtle floating user-email watermark.
   - Explicitly allow copy/paste inside any container with `data-allow-copy="true"` (**Assignment/Project/Capstone submission boxes**, **Daily News & Blog pages/links**, **Keep Notes**, **Drive/Docs course-request input**, **Tracking Number search**, and **BYOK settings**).

7. **3-Course Focus Cap & Soft Cancel:**
   - Enforce a maximum of **3 active enrolled courses** per learner (`Bonus Electives` inside an enrolled course do not count toward the 3-course cap).
   - Allow soft-cancelling an active course at any time with an explicit confirmation warning that re-enrolling resets progression to **Day 1, Module 1**.

8. **Courses Added Last (Demo Seed Only During Development):**
   - During Phases 1–4, seed and use only **1 lightweight demo course (`PL-DEMO-101`)** so all platform workflows can be tested end-to-end quickly. Full production courses are added in Phase 5 via the Admin Control Room.

---

## 3. Verification Gate Before Completing Any Task
Before finishing any pull request or task:
1. Run `npm run typecheck` and ensure zero TypeScript errors.
2. Run `npm run build` and ensure the production build succeeds cleanly.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
