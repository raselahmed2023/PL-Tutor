# Product Requirements Document (PRD): PL Academy (Final v6.1 — Locked)

## 1. Executive Summary & Vision
* **Product Name:** **PL Academy** (*Problem Lab — Professional Education*)
* **Vision:** A disciplined, distraction-free, AI-assisted Learning Management System (LMS) built for deep mastery across **Science, Business, and Art**. PL Academy converts shared syllabi, outlines, or researched topics into structured courses backed by ~2-hour curated YouTube classes, nightly 9:00 PM pacing, inline anti-cheat assessments, an on-demand AI mentor (**Professor Tou**), actionable habit analytics, and MIT/Stanford-inspired verifiable credentials.
* **Design Direction:**
  * **Public Site, Auth, Portal, Workspace & Admin:** Distraction-free dark mode (`#09090B` Obsidian Charcoal + `#14532D` / `#10B981` Deep Forest Green + `#F59E0B` Amber).
  * **Certificates & Verification Portal (`/verify` & `/verify/[trackingNo]`):** Timeless, ultra-minimalist light/off-white academic design (`#FAF9F6` cotton paper) inspired by MIT Professional Education and Stanford Online.

---

## 2. Branding, Public Experience & 404 Identity
* **Institutional Emblem:** Standalone minimalist **Lightbulb + P + L + Erlenmeyer Flask** monogram in deep forest green and obsidian charcoal (strictly without any enclosing circle or ring).
* **Animated Navbar Logo:** Compact animated PL Academy emblem in the sticky public navigation bar with pulsing lightbulb rays, gently waving emerald liquid, and a rising micro-bubble.
* **Dual Faculty Identity:**
  * **Professor YT:** Credits curated YouTube-sourced video instruction across courses and certificates.
  * **Professor Tou:** Unified name for the platform's strictly on-demand AI Voice & Text Mentor and certificate co-signer.
* **Dedicated Public Homepage (`/`):**
  * Sticky Navbar exposing public routes (`Home`, `Roadmap`, `Daily News`, `Admin Blog`, `Student Blog`, `Verify`).
  * **Hidden Student Portal (`/dashboard`):** Never placed prominently on the public front page or public navbar; accessible only after login via the user profile menu or direct URL (`/dashboard`).
  * Sections: **Cozy Animated Hero**, **4-Step Rhythm**, **Open Course Catalog (Science / Business / Art)**, **Custom Syllabus Request Callout**, **Highlights**, and a **Multi-Column Institutional Footer**.
* **Custom 404 / Error Page:**
  * Large animated boiling beaker logo where **P** and **L** sit close side-by-side horizontally above animated flowing water waves inside the flask, emitting bubbles, steam/smoke, code symbols (`</>`, `{ }`), and numbers (`404`, `0101`), paired with a **"Go to Home Page"** CTA.

---

## 3. Authentication, Welcome Email & Admin Governance
* **Isolated Authentication (Better Auth — `/login` Only):**
  * Single minimalist Sign In page at `/login` featuring only the **PL Academy** logo/title and OAuth buttons for **Google (Gmail)**, **GitHub**, and **Facebook** (no separate `/register` page).
  * First-time OAuth logins automatically create the learner account, assign a unique **Student ID** (e.g., `PLA-2026-0412`), sync browser IANA timezone, and dispatch an automated **Welcome Email**.
* **Admin-Gated Course Creation & 4-Tab Control Room:**
  * **Learners:** Submit a **Course Request Form** (cannot directly publish courses).
  * **Admin Control Room (`/admin`):**
    1. **Course Request & Studio Queue:** Review requests, trigger the Curriculum Engine, preview/swap YouTube links, configure Missions, Dual-Track branching, Bonus Electives, opt-in plugins, and playback speed caps, and publish.
    2. **Assignment Review Queue:** Inspect submitted assignments and approve them to award the **Hands-On Experience Badge**.
    3. **Dead-Link Audit Queue:** Review daily link health reports and swap broken YouTube links.
    4. **Blog Moderation Queue:** Permanently delete inappropriate or outdated blog posts.

---

## 4. Course Categories, Public Visual Roadmap & 3-Course Focus Cap
* **Three Disciplines:** Every course belongs to **Science**, **Business**, or **Art**.
* **Public Interactive Curriculum Roadmap (`/roadmap/[slug]`):** Accessible **without login** for every published course, featuring an interactive node-graph pipeline with clickable stage inspection, effort allocation bars, optional Dual-Track fork diagrams, and Bonus Electives.
* **Maximum 3 Active Enrollments (Focus Cap):**
  * Any learner can hold at most **3 active enrolled courses** simultaneously.
  * Once at `3/3`, all other **Enroll** buttons are disabled and display a focus reminder to finish or soft-cancel an active course first.
  * **Bonus Elective / Reward Modules** inside an enrolled course never count against the 3-course cap.
* **Soft Cancel Anytime:** Learners may soft-cancel an enrolled course at any time to free a slot, with an explicit warning before confirming that **re-enrolling resets progression and starts fresh from Day 1, Module 1**.
* **Courses Added Last:** During Phases 1–4 of development, a single lightweight demo seed course (`PL-DEMO-101`) is used; full production courses are added in Phase 5.

---

## 5. Curriculum Engine (6-Layer Architecture) & Zero-Storage Requests
* **Zero-Storage Input Policy (No PDF/Image File Uploads):**
  * Raw PDF/image file uploads are disabled. Learners submit a **Google Drive (PDF)** or **Google Docs** share link with `"Anyone with the link can view"` confirmed, paste a raw outline, or request Auto-Research.
* **6-Layer Curriculum Architecture (see `docs/curriculum_engine.md`):**
  1. **Category:** `Science`, `Business`, or `Art`.
  2. **Missions / Milestones:** Top-level collapsible blocks grouping related modules in bootcamp-scale courses (simple courses may remain flat).
  3. **Tool & Domain-Pillar Modules + Optional Dual-Track Branching:** Every major tool or domain pillar is its own Module. Long/advanced courses may offer a shared **Foundation Phase** followed by a learner-selectable specialization branch (**Track A: Industry / Production Engineering** vs. **Track B: Academic / Research & Thesis**).
  4. **~2-Hour Structured Classes + Conceptual Deep-Dive Sessions:** Core classes (~2 hours each, assembled from 1 deep YouTube lecture or 3–6 sequenced sub-videos) with 6–10 syllabus bullets, paired with 1–3 **Conceptual Deep-Dive Sessions** per Mission focusing on mental models, debugging production failures, or guided mini-projects.
  5. **Interleaved Assignments, Inline Module Quizzes & Tiered Projects:** Hands-on assignments every 2–3 classes (or dedicated Mission-End Assignment Modules), inline **90% Module Quizzes**, Foundation/Module Projects, and ONE **Enterprise Final Capstone Project** (or **Thesis Manuscript**).
  6. **Bonus Elective Modules & Career / Defense Finale:** Optional deep-dive Bonus/Reward Modules (e.g., *System Design*, *Testing & Quality*, *AWS Deployment*) that never block graduation, plus a closing **Interview Cracking Week** (Portfolio/CV/LinkedIn + Live Voice Mock Interview or Mock Thesis Defense with **Professor Tou**).
* **Multi-Model AI Brain + Client-Only BYOK:** Built on Vercel AI SDK supporting **Gemini, ChatGPT (OpenAI), and Claude (Anthropic)** with automatic failover and **client-only BYOK** (`localStorage` only).
* **Option A Language-First YouTube Sourcing:** Tier 1 native credible educators (**Bangla, English, Hindi, Urdu**, etc.) → Tier 2 English university lectures (**MIT, Stanford, Harvard, UC Berkeley, CMU, Princeton**) with `videoEmbeddable=true`.

---

## 6. Unified Inline Workspace, Pacing, Streaks & Gems
* **Unified Inline Workspace (`/courses/[slug]` — No Separate `/arena` Page):**
  * **Left-to-Mid Main Stage:** Renders the active sequential item inline — **~2-Hour Video Player** (with sub-video pills `1-1`, `1-2`, `1-3` & `2x`/`2.5x` max speed cap), **Text Instructions**, **Conceptual Deep-Dive Sessions**, **Inline Anti-Cheat Module Quiz**, **Inline Assignment / Project / Capstone Submission** (with `Awesome!!!`, `My Submission` / `Re-Submit` state), or **Mock Interview / Mock Defense** — with **`Previous`** and **`Next`** buttons directly underneath.
  * **Mid-Section Tabs Below Stage:** **Learning Insights** (default), **Keep Notes** (timestamped), conditional **Opt-In Plugin**, **Bookmarks**, and **Copyright Warning**.
  * **Right Collapsible Syllabus Rail (3-Level Tree):** `Running Module` progress bar, `Search Lesson` filter, optional **Track Selector** (for dual-track courses), and collapsible **Mission → Module → Sequential Items** tree (plus collapsible **Bonus Elective Modules**).
* **Day 1 Instant · Day 2+ 9:00 PM Drip Schedule:**
  * **Day 1:** Immediate start at any time upon enrollment.
  * **Day 2 Onward:** Next class unlocks nightly at **9:00 PM** local time (even if the prior video is unfinished). Passing the **Module Quiz (90%+)** strictly gates the next module.
* **Actionable Analytics Dashboard (`/analytics`), Streaks & 20-Gem Vault:**
  * **Daily Streak & Heatmap:** Completing today's unlocked class within 24 hours logs an **Emerald (On-Time)** square; late completions log **Amber (Late)**.
  * **5-Tab Analytics Bar:** `Course Progress`, `Module Details`, `Assignment Marks`, `Quiz Marks`, and `Video Watch History`.
  * **Gems Economy:** **+10 Gems** per on-time daily class, **+25 Gems** per passed Module Quiz (`>= 90%`). Spend **20 Gems** to pull **tomorrow's 9:00 PM unlock** forward by 2–3 hours (**6:00 PM** or **7:00 PM** local time; max 1 redemption per cycle).

---

## 7. Whole-Web Integrity Guard & Smart Copy/Paste Allowlist
* **Global Integrity Protection (Site-Wide):**
  * Copy/paste and right-click blocking, `PrintScreen` key deterrence, instant blur on window focus loss, subtle floating **user-email watermark** across the workspace, and a **Copyright Warning** indicator apply across protected course content, videos, insights, instructions, and quizzes.
  * **Smart Copy/Paste Allowlist (`data-allow-copy="true"` — Explicitly Allowed):**
    1. **Assignment / Project / Capstone Submission Boxes:** Learners can freely copy/paste GitHub URLs, live demo links, code snippets, and written answers inside the submission form.
    2. **Daily News & Blog Pages (`/news`, `/blog/admin`, `/blog/student`, `/blog/[slug]`):** Visitors and learners can freely copy/paste article links, text, and comments.
    3. **Utility Inputs:** Google Drive/Docs course-request link, Keep Notes, Certificate Tracking Number search, and BYOK API keys.
* **Strict Quiz Rules (Inline):**
  * Mandatory **90%+** pass gate; failing triggers a **10-minute cooldown** and reshuffled questions.
  * Active quizzes temporarily lock **Keep Notes**, **Right Syllabus Rail**, and **Professor Tou**, and immediately terminate the attempt on tab-switch (`visibilitychange` / `blur`).
* **Hands-On Experience Badge:** Awarded per course once **ALL** optional/interleaved assignments in that course are approved by the Admin.

---

## 8. Daily Maintenance, Opt-In Plugins & Professor Tou
* **Daily Dead-Link Audit:** Automated `03:00 UTC` cron audits all active YouTube IDs and surfaces 3 academic replacements for broken videos.
* **Per-Course Opt-In Plugins (Lazy Loaded):** `dsa_visualizer`, `leetcode`, `monaco`, `excalidraw`, `fde_roleplay` — only loaded when enabled for that course.
* **Professor Tou (Strictly On-Demand):** Never auto-opens; activates only on explicit click (*"Explain with Professor Tou"*) with **Live Voice** and **Text Chat** (`Doubt Solver`, `Socratic Hint`, `Roleplay / Interview / Mock Defense`). Ephemeral client-only history with **1-hour TTL** (zero DB storage).

---

## 9. Strictly Separated Daily News, Admin Blog & Student Blog
* **Zero Mixing & No Pinned Admin Notice:** Each feed lives on its own dedicated route with zero cross-mixing:
  1. **Daily News (`/news`):** Automated daily briefing filtered across **Business, Art, Tech, and Science** via free APIs and authentic sources.
  2. **Admin Blog (`/blog/admin`):** Official platform articles authored by Admin only.
  3. **Student Blog (`/blog/student`):** Articles authored by learners + compact `+ Write Post` tab/form for logged-in learners.
* **Detailed Article Pages (`/blog/[slug]`):** Every Admin and Student blog card links to a dedicated full-article detail page (`/blog/[slug]`) with tags, copyable share URL, authenticated comments, and Admin permanent delete capability.

---

## 10. Certification, Tracking Number & Public Coursework Verification
* **Certificate Face (MIT-Inspired Borderless Landscape PDF):** Off-white cotton paper (`#FAF9F6`), standalone PL Academy logo + `PROFESSIONAL EDUCATION`, full-page ultra-faint Islamic geometric girih watermark, **small bottom-right corner QR code**, `Course Code · Total Hours · Start Date – Finished Date · Tracking No: PLA-YYYY-CODE-XXXXX`, and dual signatures of **Professor YT** and **Professor Tou** (rendered on-the-fly, zero permanent file storage).
* **Public Verification Portal (`/verify` & `/verify/[trackingNo]`):** Lookup by **Tracking Number** or QR code; displays SHA-256 hash, Open Badges 3.0 JSON, LinkedIn Add button, **Hands-On Experience Badge**, selected Specialization Track (if dual-track), and verified course-specific **Quiz Average**, **Assignment Submissions**, **Foundation/Module Projects**, and **Final Capstone / Thesis Showcase**.

---

## 11. Technical Stack
* **Framework & Styling:** TypeScript, Next.js (App Router), Tailwind CSS, shadcn/ui
* **Auth & Database:** Better Auth (Google, GitHub, Facebook OAuth + Signed JWT Cookie Cache), PostgreSQL (Neon / Supabase), Drizzle ORM
* **AI, Email & Jobs:** Vercel AI SDK (Gemini, OpenAI, Anthropic + client-only BYOK), Gemini Multimodal Live API, Resend (Welcome Emails), Inngest (async Curriculum Engine & daily dead-link cron)
* **Video, PDF & Hosting:** YouTube Data API v3, YouTube IFrame Player API, `@react-pdf/renderer`, Vercel