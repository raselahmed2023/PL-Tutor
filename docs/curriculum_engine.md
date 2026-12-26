# PL Academy — Curriculum Engine & Course Maintenance Playbook

Updated 26 December 2026.

> **Purpose:** This document is the official operational standard and AI System Specification for creating, structuring, sourcing, and maintaining every course on **PL Academy** across **Science, Business, and Art**. It synthesizes proven patterns from real-world industry and academic bootcamps (*Data Analytics*, *AI/ML Engineering + Thesis*, and *Next-Level Full-Stack + AI Engineering*). Both the Admin Control Room and the Inngest Two-Pass Course Generator must follow these rules strictly.

---

## 1. Universal 6-Layer Course Architecture

Every PL Academy course—regardless of discipline—is structured using a **6-layer mastery hierarchy**:

1. **Category Assignment:** Strictly one primary discipline: `Science`, `Business`, or `Art`.
2. **Missions / Milestones (Top-Level Collapsible Blocks):**
   * Large courses group related modules into **Missions / Milestones** (e.g., *Mission 01: Build with TypeScript*, *Mission 02: Scalable Backends*, *Mission 03: Database Design & Optimization*).
   * Short courses (3–4 modules) may use a single default Mission or display Modules directly.
3. **Tool & Domain-Pillar Modules:**
   * Every major tool, framework, or domain pillar is its own dedicated **Module** (e.g., *Excel & Statistics*, *Power BI & Tableau*, *SQL & PostgreSQL*, *Docker & CI/CD*, *RAG & LangGraph*).
   * **Optional Dual-Track Branching (Advanced / Long Courses):** After a shared **Foundation Phase**, long courses may branch into two specialized tracks—e.g., **Track A: Industry / Production Engineering** vs. **Track B: Academic / Research & Thesis** (structured into research milestones: FINER problem formulation, literature review, LaTeX proposal, methodology, experiments, ablation studies, manuscript writing, and Mock Viva Defense), or **Product Management** vs. **Product Design**.
4. **Structured Classes + Conceptual Deep-Dive Sessions:**
   * **Core Classes:** Every Class contains **6–10 concrete sub-topic bullets**, taught in up to **8 numbered video parts**, and opens in a steady rhythm: the first class at once, the next ones at **9:00 PM** local time (or **6:00 PM / 7:00 PM** when **20 Gems** are redeemed) on five evenings in a row, followed by two rest days without a new class.
   * **Conceptual Deep-Dive Sessions:** A Mission/Milestone can include Conceptual Sessions focusing on mental models, debugging real production failures, or guided mini-projects (e.g., *"Normalize this live into 3NF"*, *"RAG in the real world: what breaks at scale"*).
5. **Interleaved Assignments, Inline Module Quizzes & Tiered Projects:**
   * **Interleaved Hands-On Assignments:** Every class is followed by a practice task or homework with numbered steps, a hand-in line, a 100-point rubric and up to two helpful links. Homework is optional but strongly encouraged: it never closes a lesson. Projects and the capstone are required, and what follows them opens once they are handed in. Approving **ALL** interleaved assignments in the learner's active track awards the **Hands-On Experience Badge**.
   * **Inline Module Quiz (90% Gate):** Placed immediately after the final class of each module. Runs inline inside `/courses/[slug]` and strictly gates entry to the next module.
   * **Tiered Project Portfolio:** Foundation/Module Projects (portfolio builds per major tool/mission) culminating in **ONE Enterprise / Production Final Capstone Project** (or **Thesis Manuscript**) showcased publicly on `/verify/[trackingNo]`.
6. **Bonus Elective Modules & Career / Defense Finale:**
   * **Bonus Elective / Reward Modules:** Optional deep-dive modules (e.g., *System Design*, *Testing & Quality*, *AI System Design*, *Cloud/AWS Deployment*)—never blocking graduation and never counting against the **3-Course Focus Cap**.
   * **Career & Interview Cracking / Mock Defense Finale:** Every course closes with **Portfolio & GitHub Optimization, ATS Resume/CV Review, LinkedIn Strategy, Local/Global Job Guidelines**, and a **Live Voice Mock Interview (or Mock Thesis Defense)** powered by **Professor Tou**.

---

## 2. How Each Class Is Assembled from YouTube

One video rarely covers all 6–10 syllabus bullets, so a Class is split into numbered parts. The outline decides how many parts there are, not a fixed length.

| Rule | Value |
| :--- | :--- |
| **Parts per class** | 1 to 8 videos (`MAX_CLASS_PARTS` in `src/lib/class-parts.ts`) |
| **Numbering** | `7.1`, `7.2`, `7.3` … for Class 7, in the order of the bullets |
| **Length of one video** | 6 minutes to 5 hours |
| **Coverage** | Every bullet is taught by at least one part. `metadata.covers` on a video names its bullets, and the classroom shows the part numbers next to each bullet |
| **Quality** | Public, embeddable, not limited to some countries, clear teaching, no clickbait |
| **No filler** | Never add a video only to make a class longer. The same section of a video never appears twice in the catalog |

**Course hours** (`totalHours`) are the real length of all videos, rounded to a whole hour. `npm run validate:content` rejects any other number, and publishing recalculates it.

### Quality-First Multi-Language Policy (Hindi / English / Bangla)
1. **Equal Eligible Pools:** Treat **Hindi, English, and Bangla** as eligible high-quality pools. Never force any single language as a rigid primary tier; Hindi and English are broadly available, and Bangla is included whenever a strong Bangla lecture excels on the topic.
2. **Multi-Language Search & Best-Fit Quality Scoring:** Collect candidates in **Hindi, English, and Bangla** for the class's `topic_bullets`, first from known playlists and trusted channels, then from a web search. Verify every candidate with the YouTube Data API (`videos.list`). YouTube's own search (`search.list`) stays off. Score every candidate by **syllabus topic-bullet coverage, educator/university rigor (MIT OCW, Stanford, Harvard, UC Berkeley, CMU, Princeton, NPTEL, and top vetted Hindi/Bangla/English domain educators), clarity, and recency**—never by view count alone.
3. **Pick the Best Fit per Bullet (No Redundant Mixing):** Select whichever language (**Hindi**, **English**, or **Bangla**) teaches the `topic_bullets` best. If one language already covers them well, do **not** append redundant videos from another language. The Arabic, Chinese and Turkish courses prefer explanations in Bangla, and a video there must name the lesson's topic in its title.
4. **Fallback Suggestions:** Populate `fallback_suggestions` (up to 3 academic backups per video) using the highest-scoring runner-up videos across Hindi, English, and Bangla.

---

## 3. Mandatory Per-Class Metadata (Generated in Pass 1)

Every generated `class` item must include:
* `title`: Clear, outcome-focused title (e.g., *Class 19: SQL Joins & Relational Data Analysis*).
* `topic_bullets`: Array of **6–10 exact concepts/tools** covered in that class.
* `target_duration_minutes`: Planned effort, default `120`. It isn't the length of the videos.
* `learning_insights` (rendered in the default mid-section tab below the player):
  * `whyLearn`: Why this topic matters and what breaks without it.
  * `practicalConnection`: Concrete industry/research use case (real companies, papers, or production stacks).
  * `applications`: 3–5 common real-world application areas.
  * `outcome`: Exact capability the learner gains by the end of the class.
  * Don't repeat the title or an outline point. The classroom hides such sentences, because the page already shows both.

---

## 4. Unified Inline Workspace Item Order (Sequential Flow)

All items inside a Module live in a single ordered sequence (`module_items.order_index`) navigated via the **Right Syllabus Rail** (`Mission -> Module -> Items`) or the **`Previous` / `Next`** buttons directly below the stage (no separate `/arena` page):

1. `instruction` *(optional)* — Environment setup, submission rules, or prerequisite notes.
2. `class` — YouTube class with up to 8 numbered parts (`1.1`, `1.2`, ...).
3. `conceptual_session` *(optional)* — Mental-model deep dive, architecture walkthrough, or guided mini-project.
4. `assignment` — Practice or homework directly after a class. Optional, it never closes the next lesson.
5. `quiz` — Mandatory **90% Anti-Cheat Module Quiz** right after the module's final class. One quiz per module.
6. `project` — Module/Mission-End Applied Portfolio Project.
7. `capstone` — Final Enterprise Capstone Project (or Thesis Manuscript).
8. `mock_interview` — Closing Interview Cracking Week or Mock Thesis Defense paired with **Professor Tou Live Voice**.

---

## 5. Integrity & Copy/Paste Rules Inside the Curriculum

| Area | Copy / Paste Policy | Protection Active |
| :--- | :--- | :--- |
| **Course Videos, Insights, Instructions & Quiz Prompts** | **Blocked** (`GlobalIntegrityGuard`, inside the classroom) | `PrintScreen` deterrence, focus-blur, floating user-email watermark, Copyright Warning. |
| **Active Inline Quiz** | **Strictly Blocked** | Locks Keep Notes, Right Syllabus Rail & Professor Tou; tab-switch immediately terminates attempt + 10-min cooldown. |
| **Assignment / Project / Capstone Submission Box** | **Explicitly Allowed** (`data-allow-copy="true"`) | Learners can freely copy/paste GitHub URLs, live demo links, code snippets, and written answers inside the submission box. |
| **Daily News & Blog Pages (`/news`, `/blog`, `/blog/[slug]`)** | **Explicitly Allowed** (`data-allow-copy="true"`) | Visitors and learners can freely copy/paste article links, text, and comments. |
| **Utility Inputs (Drive/Docs Link, Keep Notes, Verify Search, BYOK)** | **Explicitly Allowed** (`data-allow-copy="true"`) | Smooth pasting of links, notes, tracking numbers, and API keys. |

---

## 6. Two-Pass AI Generation Pipeline (Zero-Storage)

### Input Handling (Zero Binary Uploads)
* Learners submit a **Google Drive (PDF)** or **Google Docs** share link with `"Anyone with the link can view"` confirmed, paste a raw outline, or enter a topic for Auto-Research.
* Source text is extracted ephemerally in memory and never stored as a permanent file.

### Pass 1 — Curriculum Architect (Domain-Agnostic)
* **Input:** Extracted source text / outline / topic, `category`, `preferred_language`, `goals`, `enable_dual_track` (optional).
* **Output (Zod-Validated JSON):** Course metadata, `roadmap_metadata` (for the public interactive visual roadmap at `/roadmap/[slug]`), Missions/Milestones, Tool/Domain Modules, optional Dual-Track branches, sequential `module_items` (Classes with 6–10 `topic_bullets` + `learning_insights`, Conceptual Sessions, Interleaved Assignments, Module Quizzes, Projects, Final Capstone, Bonus Electives, and Career/Defense Finale).

### Pass 2 — Assessment & YouTube Builder
* Generates exactly **20 different MCQ questions** per Module Quiz (`pass_threshold: 90`, 20 minutes): 4 foundation, 5 concept, 5 application, 4 scenario and 2 advanced. Every question has four choices, an explanation, an objective and a difficulty.
* Generates a 100-point rubric for every Assignment, Project, and Capstone.
* Generated questions stay drafts (`draft: true`) and closed to learners until a reviewer approves them.
* Executes **Quality-First Multi-Language YouTube Sourcing (Hindi / English / Bangla)** for every `class` and `conceptual_session`, one lesson per background step, populating `class_videos` (`youtube_video_id`, `duration_seconds`, `order_index`) and `fallback_suggestions` (up to 3 runner-up academic backups across Hindi, English, and Bangla). Nothing is published automatically.
* A run that fails saves no draft. It opens the request again and sends the admin a notice. An admin can also restart a request that got stuck.

---

## 7. Publishing & Ongoing Course Maintenance SOP

1. **Where courses live:** The files in `content/courses/<slug>/` are the open source of the catalog. The live site reads its own database. The [deployment guide](deployment_guide.md) explains how changes get there.
2. **Pre-Publish Audit (Admin Course Studio):** The quality report must have no open issue:
   * Every class has 6–10 outline points, complete Learning Insights, and 1–8 approved videos with a confirmed teaching language.
   * Every module with classes has one quiz after its last class, with 20 different reviewed questions, 20 minutes and a 90% pass mark.
   * Every assignment, project and capstone has a brief and a 100-point rubric. Each path has at least one assignment, one project and exactly one capstone.
   * No video section is used twice, and YouTube confirms every video at the moment of publishing.
   * Enable only relevant **Opt-In Plugins** (`dsa_visualizer`, `leetcode`, `monaco`, `excalidraw`, `fde_roleplay`), set `max_playback_speed` (`2.0x` or `2.5x`), and publish.
3. **Automated Daily Dead-Link Audit (`03:00 UTC` Cron):**
   * Batch-checks all `class_videos.youtube_video_id` records via YouTube Data API v3. A video that is back becomes `active` again.
   * Marks broken/private videos as `broken` and queues them in the Admin **Dead-Link Audit Queue** with up to 3 suggestions. The admin checks and swaps the video (zero learner progress lost).
   * Runs with Vercel Cron (`/api/cron/video-check`). New suggestions need the Inngest keys and YouTube searches, which are off on the live site.
4. **Quarterly Syllabus Refresh:**
   * Admin reviews outdated framework/tool versions (e.g., Next.js, LangGraph, Power BI updates), swaps sub-videos without resetting learner progress, and publishes an update in the **Admin Blog (`/blog?tab=admin`)**.

---

## 8. Recommended Course Archetype Matrix (Per-Course Customization)

PL Academy never hardcodes a single assignment or project count across all subjects. Instead, the Curriculum Engine selects the best-fit archetype dynamically based on the course's depth and discipline:

| Course Archetype | Assignment Cadence | Module / Mission Projects | Final Capstone (Always 1) | Bonus Electives & Finale |
| :--- | :--- | :--- | :--- | :--- |
| **Data Analytics Bootcamp** *(Tool-Heavy)* | **Interleaved every 2–3 classes** (8–10 focused tool drills across Excel, SQL, Power BI, Python) | **1 Project per major tool** (Excel Dashboard, Power BI, Tableau, PostgreSQL Analytics) | **1 End-to-End Multi-Tool Capstone** (SQL + Python EDA + BI Dashboard) | Interview Cracking Week + Prof. Tou Voice Mock Interview |
| **Next Level Full-Stack + AI** *(Engineering-Heavy)* | **6 Dedicated Mission-End Assignment Modules** (TS, Express API, 3NF DB, SaaS Backend, SaaS Frontend, AI/RAG App) | **Guided Conceptual Mini-Projects** inside Missions (e.g., Raw Node API, Helpdesk SaaS) | **1 Deployed Multi-Tenant AI SaaS Capstone** (Docker + NGINX + CI/CD) | 4 Reward Modules (*System Design, NestJS, Testing, AWS*) + Mock Interview |
| **Dual-Track AI/ML Bootcamp** *(Industry vs. Research)* | **Interleaved Foundation Labs** + Track-Specific Deliverables | **4–5 Foundation Projects** + 3 Track Projects (or Research Milestones 1–8) | **1 Enterprise GenAI Production Capstone** *OR* **1 Peer-Review Thesis Manuscript** | AI System Design / Vectorless RAG Electives + Mock Interview / Mock Viva Defense |
| **Short Focused Course** *(3–4 Modules, e.g., DSA / Finance / Art)* | **3–4 Interleaved Assignments** (1 per module) | **1–2 Focused Milestone Projects** | **1 Comprehensive Final Capstone** synthesizing all modules | Career / Portfolio Critique Finale |