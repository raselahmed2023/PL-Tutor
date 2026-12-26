# Product Requirements Document (PRD): PL Academy

Updated 26 December 2026.

## 1. Executive Summary & Vision
* **Product Name:** **PL Academy** (*Problem Lab — Professional Education*)
* **Vision:** A disciplined, distraction-free, AI-assisted Learning Management System (LMS) built for deep mastery across **Science, Business, and Art**. PL Academy converts shared syllabi, outlines, or researched topics into structured courses backed by curated YouTube classes in numbered parts, nightly 9:00 PM pacing, inline anti-cheat assessments, an on-demand AI mentor (**Professor Tou**), actionable habit analytics, and MIT/Stanford-inspired verifiable credentials.
* **Design Direction:**
  * **Public Site, Auth, Portal, Workspace & Admin:** Distraction-free dark mode by default (`#09090B` Obsidian Charcoal + `#14532D` / `#10B981` Deep Forest Green + `#F59E0B` Amber). An icon button in the navbar switches to a light paper theme and remembers the choice.
  * **Certificates & Verification Portal (`/verify` & `/verify/[trackingNo]`):** Timeless, ultra-minimalist light/off-white academic design (`#FAF9F6` cotton paper) inspired by MIT Professional Education and Stanford Online.

---

## 2. Branding, Public Experience & 404 Identity
* **Institutional Emblem:** Standalone minimalist **Lightbulb + P + L + Erlenmeyer Flask** monogram in deep forest green and obsidian charcoal (strictly without any enclosing circle or ring).
* **Animated Navbar Logo:** Compact animated PL Academy emblem in the sticky public navigation bar with pulsing lightbulb rays, gently waving emerald liquid, and a rising micro-bubble.
* **Dual Faculty Identity:**
  * **Professor YT:** Credits curated YouTube-sourced video instruction across courses and certificates.
  * **Professor Tou:** Unified name for the platform's strictly on-demand AI Voice & Text Mentor and certificate co-signer.
* **Dedicated Public Homepage (`/`):**
  * Slim, see-through sticky Navbar exposing public routes (`Home`, `Courses`, `Daily News`, `Blog`, `Verify`).
  * **Hidden Student Portal (`/dashboard`):** Never placed prominently on the public front page or public navbar; accessible only after login via the user profile menu or direct URL (`/dashboard`).
  * Sections: **Hero**, **Study Rhythm**, **Open Course Catalog** (9 featured courses as cards: three per line on a desktop, two on a tablet, one on a phone), **How Courses Help**, **Custom Syllabus Request Callout**, **Highlights**, **FAQ**, and a **Multi-Column Institutional Footer**.
  * The full catalog with category filters is at `/courses`.
* **Custom 404 / Error Page:**
  * Large animated boiling beaker logo where **P** and **L** sit close side-by-side horizontally above animated flowing water waves inside the flask, emitting bubbles, steam/smoke, code symbols (`</>`, `{ }`), and numbers (`404`, `0101`), paired with a **"Go to Home Page"** CTA.

---

## 3. Authentication, Welcome Email & Admin Governance
* **Isolated Authentication (Better Auth — `/login` Only):**
  * Single minimalist Sign In page at `/login` featuring only the **PL Academy** logo/title and OAuth buttons for **Google (Gmail)**, **GitHub**, and **Facebook** (no separate `/register` page).
  * First-time OAuth logins automatically create the learner account, assign a unique **Student ID** (e.g., `PLA-2026-0412`), sync browser IANA timezone, and dispatch an automated **Welcome Email**.
* **Admin-Gated Course Creation & 7-Tab Control Room:**
  * **Learners:** Submit a **Course Request Form** (cannot directly publish courses).
  * **Admin Control Room (`/admin`):**
    1. **Course Request & Studio Queue:** Review requests, trigger the Curriculum Engine, preview/swap YouTube links, configure Missions, Dual-Track branching, Bonus Electives, opt-in plugins, and playback speed caps, and publish.
    2. **Assignment Review Queue:** Inspect submitted assignments and approve them to award the **Hands-On Experience Badge**.
    3. **Dead-Link Audit Queue:** Review daily link health reports and swap broken YouTube links.
    4. **Blog Moderation Queue:** Permanently delete inappropriate or outdated blog posts.
    5. **Student Analytics:** Learners per course with progress, streak and last activity.
    6. **Students & Notices:** Find inactive learners and send a notice to a whole course, to its inactive learners or to one learner. Notices appear on `/notifications`.
    7. **Course Access:** Open every lesson of one course for one person, found by email or student ID, and end that access again.

---

## 4. Course Categories, Public Visual Roadmap & 3-Course Focus Cap
* **Three Disciplines:** Every course belongs to **Science**, **Business**, or **Art**.
* **Public Interactive Curriculum Roadmap (`/roadmap/[slug]`):** Accessible **without login** for every published course, featuring an animated vertical pipeline, optional Dual-Track forks, and Bonus Electives. The heading `Built for structured mastery` appears only on courses with "Mastery" in their title. Language courses show no job-program section. No page names a course length in days, weeks or months.
* **Real Course Hours:** Every course shows the real length of its videos, rounded to a whole hour.
* **Maximum 3 Active Enrollments (Focus Cap):**
  * Any learner can hold at most **3 active enrolled courses** simultaneously.
  * Once at `3/3`, **Enroll** shows a reminder to finish an active course first.
  * **Bonus Elective / Reward Modules** inside an enrolled course never count against the 3-course cap.
* **Full Access:**
  * An admin can open every published course, with every lesson unlocked and no course limit.
  * An admin can give one person full access to one course. That course has no nightly wait, rest days, project lock or quiz lock, and doesn't use one of the three slots. The person gets a notice.
  * When the access ends, the person stays enrolled, keeps all progress and follows the normal schedule again.
  * Certificates keep the same rules for everyone: every quiz passed with at least 90%, projects and capstone approved.
* **No Student Cancel:** Learners can't cancel a course themselves. Finishing a course frees its slot.

---

## 5. Curriculum Engine (6-Layer Architecture) & Zero-Storage Requests
* **Zero-Storage Input Policy (No PDF/Image File Uploads):**
  * Raw PDF/image file uploads are disabled. Learners submit a **Google Drive (PDF)** or **Google Docs** share link with `"Anyone with the link can view"` confirmed, paste a raw outline, or request Auto-Research.
* **6-Layer Curriculum Architecture (see `docs/curriculum_engine.md`):**
  1. **Category:** `Science`, `Business`, or `Art`.
  2. **Missions / Milestones:** Top-level collapsible blocks grouping related modules in bootcamp-scale courses (simple courses may remain flat).
  3. **Tool & Domain-Pillar Modules + Optional Dual-Track Branching:** Every major tool or domain pillar is its own Module. Long/advanced courses may offer a shared **Foundation Phase** followed by a learner-selectable specialization branch (**Track A: Industry / Production Engineering** vs. **Track B: Academic / Research & Thesis**, or **Product Management** vs. **Product Design**).
  4. **Structured Classes + Conceptual Deep-Dive Sessions:** Core classes with 6–10 syllabus bullets, assembled from up to 8 numbered YouTube parts (`7.1`, `7.2`, …) that together cover every bullet, paired with 1–3 **Conceptual Deep-Dive Sessions** per Mission focusing on mental models, debugging production failures, or guided mini-projects.
  5. **Interleaved Assignments, Inline Module Quizzes & Tiered Projects:** A practice task or homework after every class, inline **90% Module Quizzes**, Foundation/Module Projects, and ONE **Enterprise Final Capstone Project** (or **Thesis Manuscript**).
  6. **Bonus Elective Modules & Career / Defense Finale:** Optional deep-dive Bonus/Reward Modules (e.g., *System Design*, *Testing & Quality*, *AWS Deployment*) that never block graduation, plus a closing **Interview Cracking Week** (Portfolio/CV/LinkedIn + Live Voice Mock Interview or Mock Thesis Defense with **Professor Tou**).
* **Multi-Model AI Brain + Client-Only BYOK:** Built on Vercel AI SDK supporting **Gemini, ChatGPT (OpenAI), and Claude (Anthropic)** with automatic failover and **client-only BYOK** (`sessionStorage` only, cleared at logout).
* **Quality-First YouTube Sourcing:** Hindi, English and Bangla count equally. The best fit for the outline wins. The Arabic, Chinese and Turkish courses prefer explanations in Bangla. Every video must be public and embeddable.

---

## 6. Unified Inline Workspace, Pacing, Streaks & Gems
* **Unified Inline Workspace (`/courses/[slug]` — No Separate `/arena` Page):**
  * **Left-to-Mid Main Stage:** Renders the active sequential item inline — **Video Player** (with part buttons `1.1`, `1.2`, `1.3` & `2x`/`2.5x` max speed cap), **Text Instructions**, **Conceptual Deep-Dive Sessions**, **Inline Anti-Cheat Module Quiz**, **Inline Assignment / Project / Capstone Submission** (with `Awesome!!!`, `My Submission` / `Re-Submit` state), or **Mock Interview / Mock Defense** — with **`Previous`** and **`Next`** buttons directly underneath.
  * **Below the Stage:** **Recommended Blogs & Reading**, **Today's Plan** (which part covers which outline point), **Learning Insights**, **Bookmark**, **Keep Notes** (timestamped), **Professor Tou**, conditional **Opt-In Plugin**, and a **Copyright Notice**.
  * **Right Collapsible Syllabus Rail (3-Level Tree):** `Running Module` progress bar, `Search Lesson` filter, optional **Track Selector** (for dual-track courses), and collapsible **Mission → Module → Sequential Items** tree (plus collapsible **Bonus Elective Modules**).
* **Five Classes, Two Rest Days (9:00 PM Schedule):**
  * **First class:** Immediate start at any time upon enrollment.
  * **Next classes:** One class unlocks per evening at **9:00 PM** local time (even if the prior video is unfinished).
  * **Rest days:** After five classes come two days without a new class, for practice and rest. The sixth class opens seven days after the first one. Passing the **Module Quiz (90%+)** strictly gates the next module.
  * **Homework:** Optional but strongly encouraged. It never closes a lesson and doesn't count toward progress.
  * **Projects and capstone:** Required. The lessons after them open once the work is handed in. The certificate needs their approval.
* **Actionable Analytics Dashboard (`/analytics`), Streaks & 20-Gem Vault:**
  * **Daily Streak & Heatmap:** Completing a class before the next one opens logs an **Emerald (On-Time)** square, and rest days don't break the streak; late completions log **Amber (Late)**.
  * **5-Tab Analytics Bar:** `Course Progress`, `Module Details`, `Assignment Marks`, `Quiz Marks`, and `Video Watch History`.
  * **Gems Economy:** **+10 Gems** per on-time daily class, **+25 Gems** per passed Module Quiz (`>= 90%`). Spend **20 Gems** to pull **tomorrow's 9:00 PM unlock** forward by 2–3 hours (**6:00 PM** or **7:00 PM** local time; max 1 redemption per cycle).

---

## 7. Whole-Web Integrity Guard & Smart Copy/Paste Allowlist
* **Global Integrity Protection (Site-Wide):**
  * Copy/paste and right-click blocking and `PrintScreen` deterrence apply inside the classroom (videos, insights, instructions, and quizzes). The classroom also shows a subtle **user-email watermark** and is covered when the page loses focus. These are deterrents and can't stop every capture.
  * **Smart Copy/Paste Allowlist (`data-allow-copy="true"` — Explicitly Allowed):**
    1. **Assignment / Project / Capstone Submission Boxes:** Learners can freely copy/paste GitHub URLs, live demo links, code snippets, and written answers inside the submission form.
    2. **Daily News & Blog Pages (`/news`, `/blog`, `/blog/[slug]`):** Visitors and learners can freely copy/paste article links, text, and comments.
    3. **Utility Inputs:** Google Drive/Docs course-request link, Keep Notes, Certificate Tracking Number search, and BYOK API keys.
* **Strict Quiz Rules (Inline):**
  * 20 questions in 20 minutes with a mandatory **90%+** pass gate; failing triggers a **10-minute cooldown** and reshuffled questions. A quiz opens only after a reviewer approved its questions.
  * Active quizzes temporarily lock **Keep Notes**, **Right Syllabus Rail**, and **Professor Tou**, and immediately terminate the attempt on tab-switch (`visibilitychange` / `blur`).
* **Hands-On Experience Badge:** Awarded per course once **ALL** interleaved assignments in that course are approved by the Admin.

---

## 8. Daily Maintenance, Opt-In Plugins & Professor Tou
* **Daily Dead-Link Audit:** Automated `03:00 UTC` job checks all active YouTube IDs and puts broken videos in the admin queue with up to 3 replacement suggestions. Learners can also report a video that doesn't play.
* **Per-Course Opt-In Plugins (Lazy Loaded):** `dsa_visualizer`, `leetcode`, `monaco`, `excalidraw`, `fde_roleplay` — only loaded when enabled for that course.
* **Professor Tou (Strictly On-Demand):** Never auto-opens; activates only on explicit click (*"Explain with Professor Tou"*) with **Live Voice** and **Text Chat** (`Doubt Solver`, `Socratic Hint`, `Roleplay / Interview / Mock Defense`). Ephemeral client-only history with **1-hour TTL** (zero DB storage).

---

## 9. Strictly Separated Daily News, Admin Blog & Student Blog
* **Zero Mixing & No Pinned Admin Notice:** The three feeds never mix:
  1. **Daily News (`/news`):** Automated daily briefing filtered by **BD Finance & Tech, International, Business, Tech, Science, and Art** via free APIs and authentic sources.
  2. **Student Blog (`/blog?tab=student`):** Articles authored by learners + compact `+ Write Post` form for logged-in learners.
  3. **Admin Blog (`/blog?tab=admin`):** Official platform articles authored by Admin only.
* **Detailed Article Pages (`/blog/[slug]`):** Every Admin and Student blog card links to a dedicated full-article detail page (`/blog/[slug]`) with tags, copyable share URL, a like button (one like per reader), authenticated comments, and Admin permanent delete capability. Cards show the number of likes and comments.

---

## 10. Certification, Tracking Number & Public Coursework Verification
* **Certificate Face (MIT-Inspired Borderless Landscape PDF):** Off-white cotton paper (`#FAF9F6`), standalone PL Academy logo + `PROFESSIONAL EDUCATION`, full-page ultra-faint Islamic geometric girih watermark, **small bottom-right corner QR code**, `Course Code · Total Hours · Start Date – Finished Date · Tracking No: PLA-YYYY-CODE-XXXXX`, and dual signatures of **Professor YT** and **Professor Tou** (rendered on-the-fly, zero permanent file storage).
* **Conditions:** All required classes complete, every module quiz passed with at least 90%, all module projects and the final capstone approved.
* **Public Verification Portal (`/verify` & `/verify/[trackingNo]`):** Lookup by **Tracking Number** or QR code; displays SHA-256 hash, Open Badges 3.0 JSON, LinkedIn Add button, **Hands-On Experience Badge**, selected Specialization Track (if dual-track), and verified course-specific **Quiz Average**, **Assignment Submissions**, **Foundation/Module Projects**, and **Final Capstone / Thesis Showcase**.

---

## 11. Technical Stack
* **Framework & Styling:** TypeScript, Next.js (App Router), Tailwind CSS and CSS modules
* **Auth & Database:** Better Auth (Google, GitHub, Facebook OAuth + Signed JWT Cookie Cache), PostgreSQL (Neon on the live site), Drizzle ORM
* **AI, Email & Jobs:** Vercel AI SDK (Gemini, OpenAI, Anthropic + client-only BYOK), Gemini Multimodal Live API, Resend (Welcome Emails), Inngest (async Curriculum Engine & daily dead-link cron)
* **Video, PDF & Hosting:** YouTube Data API v3, YouTube IFrame Player API, `@react-pdf/renderer`, Vercel