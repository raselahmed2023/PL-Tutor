# PL Academy — Curriculum Engine & Course Maintenance Playbook (v6.1 — Final)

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
   * **Optional Dual-Track Branching (Advanced / Long Courses):** After a shared **Foundation Phase**, long courses may branch into two specialized tracks—e.g., **Track A: Industry / Production Engineering** vs. **Track B: Academic / Research & Thesis** (structured into research milestones: FINER problem formulation, literature review, LaTeX proposal, methodology, experiments, ablation studies, manuscript writing, and Mock Viva Defense).
4. **~2-Hour Structured Classes + Conceptual Deep-Dive Sessions:**
   * **Core Classes (`~2 hours` each):** Every Class contains **6–10 concrete sub-topic bullets** and is scheduled on **Day 1 Instant · Day 2+ 9:00 PM** local time (or **6:00 PM / 7:00 PM** when **20 Gems** are redeemed).
   * **Conceptual Deep-Dive Sessions:** Each Mission/Milestone includes **1–3 Conceptual Sessions** focusing on mental models, debugging real production failures, or guided mini-projects (e.g., *"Normalize this live into 3NF"*, *"RAG in the real world: what breaks at scale"*).
5. **Interleaved Assignments, Inline Module Quizzes & Tiered Projects:**
   * **Interleaved Hands-On Assignments:** Placed after every **2–3 classes** or as a dedicated **Mission-End Assignment Module** with explicit grading rubrics and submission rules. Approving **ALL** optional/interleaved assignments in the learner's active track awards the **Hands-On Experience Badge**.
   * **Inline Module Quiz (90% Gate):** Placed immediately after the final class of each module. Runs inline inside `/courses/[slug]` and strictly gates entry to the next module.
   * **Tiered Project Portfolio:** Foundation/Module Projects (portfolio builds per major tool/mission) culminating in **ONE Enterprise / Production Final Capstone Project** (or **Thesis Manuscript**) showcased publicly on `/verify/[trackingNo]`.
6. **Bonus Elective Modules & Career / Defense Finale:**
   * **Bonus Elective / Reward Modules:** Optional deep-dive modules unlocked via high streaks or after core completion (e.g., *System Design*, *Testing & Quality*, *AI System Design*, *Cloud/AWS Deployment*)—never blocking graduation and never counting against the **3-Course Focus Cap**.
   * **Career & Interview Cracking / Mock Defense Finale:** Every course closes with **Portfolio & GitHub Optimization, ATS Resume/CV Review, LinkedIn Strategy, Local/Global Job Guidelines**, and a **Live Voice Mock Interview (or Mock Thesis Defense)** powered by **Professor Tou**.

---

## 2. How Each ~2-Hour Class Is Assembled from YouTube

Because YouTube rarely has a single 2-hour video covering all 6–10 syllabus bullets cleanly, the **Quality-First Multi-Language YouTube Sourcer** constructs each Class using one of two modes:

| Assembly Mode | When to Use | Target Runtime | Quality Requirements |
| :--- | :--- | :--- | :--- |
| **Mode A: Single Deep Lecture** | One credible masterclass or university lecture covers all Class bullets cleanly. | `90 – 120 mins` | `videoEmbeddable=true`, clear audio, high academic rigor, zero clickbait. |
| **Mode B: Sequenced Sub-Videos** | Multiple focused lectures are needed to cover every syllabus bullet without fluff. | `3–6 sub-videos` totaling `~1.5 – 2.0 hours` | Ordered strictly as `Class X-1`, `Class X-2`, `Class X-3` matching the bullet sequence. |

### Quality-First Multi-Language Policy (Hindi / English / Bangla)
1. **Equal Eligible Pools:** Treat **Hindi, English, and Bangla** as eligible high-quality pools. Never force any single language as a rigid primary tier; Hindi and English are broadly available, and Bangla is included whenever a strong Bangla lecture excels on the topic.
2. **Multi-Language Search & Best-Fit Quality Scoring:** Search YouTube Data API v3 (`videoEmbeddable=true`) across candidate queries in **Hindi, English, and Bangla** for the class's `topic_bullets`. Score every candidate by **syllabus topic-bullet coverage, educator/university rigor (MIT OCW, Stanford, Harvard, UC Berkeley, CMU, Princeton, NPTEL, and top vetted Hindi/Bangla/English domain educators), clarity, and recency**—never by view count alone.
3. **Pick the Best Language per Class (No Redundant Mixing):** Select whichever language (**Hindi**, **English**, or **Bangla**) delivers the highest quality and cleanest full coverage of that class's `topic_bullets`—either **1 deep `90–120 min` lecture** or **`3–6` sequenced sub-videos totaling `~1.5–2.0 hours`**. If one language already covers the topic bullets well, do **not** append redundant videos from another language. Only combine across languages if a specific sub-topic lacks quality coverage in the winning language.
4. **Fallback Suggestions:** Populate `fallback_suggestions` (3 academic backups per video) using the highest-scoring runner-up videos across Hindi, English, and Bangla.

---

## 3. Mandatory Per-Class Metadata (Generated in Pass 1)

Every generated `class` item must include:
* `title`: Clear, outcome-focused title (e.g., *Class 19: SQL Joins & Relational Data Analysis*).
* `topic_bullets`: Array of **6–10 exact concepts/tools** covered in that ~2-hour block.
* `target_duration_minutes`: Default `120` (~2 hours).
* `learning_insights` (rendered in the default mid-section tab below the player):
  * `whyLearn`: Why this topic matters and what breaks without it.
  * `practicalConnection`: Concrete industry/research use case (real companies, papers, or production stacks).
  * `applications`: 3–5 common real-world application areas.
  * `outcome`: Exact capability the learner gains by the end of the class.

---

## 4. Unified Inline Workspace Item Order (Sequential Flow)

All items inside a Module live in a single ordered sequence (`module_items.order_index`) navigated via the **Right Syllabus Rail** (`Mission -> Module -> Items`) or the **`Previous` / `Next`** buttons directly below the stage (no separate `/arena` page):

1. `instruction` *(optional)* — Environment setup, submission rules, or prerequisite notes.
2. `class` — ~2-hour YouTube lecture (single video or sequenced sub-videos `1-1`, `1-2`, ...).
3. `conceptual_session` *(optional)* — Mental-model deep dive, architecture walkthrough, or guided mini-project.
4. `assignment` — Interleaved Hands-On Assignment (every 2–3 classes or mission-end assignment module).
5. `quiz` — Mandatory **90% Anti-Cheat Module Quiz** right after the module's final class.
6. `project` — Module/Mission-End Applied Portfolio Project.
7. `capstone` — Final Enterprise Capstone Project (or Thesis Manuscript).
8. `mock_interview` — Closing Interview Cracking Week or Mock Thesis Defense paired with **Professor Tou Live Voice**.

---

## 5. Integrity & Copy/Paste Rules Inside the Curriculum

| Area | Copy / Paste Policy | Protection Active |
| :--- | :--- | :--- |
| **Course Videos, Insights, Instructions & Quiz Prompts** | **Blocked** (Site-Wide `GlobalIntegrityGuard`) | `PrintScreen` deterrence, focus-blur, floating user-email watermark, Copyright Warning. |
| **Active Inline Quiz** | **Strictly Blocked** | Locks Keep Notes, Right Syllabus Rail & Professor Tou; tab-switch immediately terminates attempt + 10-min cooldown. |
| **Assignment / Project / Capstone Submission Box** | **Explicitly Allowed** (`data-allow-copy="true"`) | Learners can freely copy/paste GitHub URLs, live demo links, code snippets, and written answers inside the submission box. |
| **Daily News & Blog Pages (`/news`, `/blog/admin`, `/blog/student`, `/blog/[slug]`)** | **Explicitly Allowed** (`data-allow-copy="true"`) | Visitors and learners can freely copy/paste article links, text, and comments. |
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
* Generates 12–15 high-rigor MCQ questions per Module Quiz (`pass_threshold: 90`) and structured rubrics for every Assignment, Project, and Capstone.
* Executes **Quality-First Multi-Language YouTube Sourcing (Hindi / English / Bangla)** for every `class` and `conceptual_session`, picking the best-fit language per class and populating `class_videos` (`youtube_video_id`, `duration_seconds`, `order_index`) and `fallback_suggestions` (3 highest-scoring runner-up academic backups across Hindi, English, and Bangla).

---

## 7. Phased Rollout & Ongoing Course Maintenance SOP

1. **Phased Course Rollout Rule (Development Discipline):**
   * **Phases 1–4 (Platform Buildout):** Seed only **1 lightweight demo course (`PL-DEMO-101`)** in `src/db/seed.ts` to verify all end-to-end workflows (9:00 PM drip, inline 90% quiz, inline assignment box, Gems, and Certificate PDF) quickly.
   * **Phase 5 (Production Catalog Launch):** Generate, audit, and publish full production courses across **Science, Business, and Art** using the Admin Control Room (`/admin`).
2. **Pre-Publish Audit (Admin Course Studio):**
   * Verify every `class` combined runtime is `~1.5 – 2.0 hours` and every YouTube video embeds cleanly.
   * Verify interleaved Assignments and Module Quizzes sit in exact sequential order.
   * Enable only relevant **Opt-In Plugins** (`dsa_visualizer`, `leetcode`, `monaco`, `excalidraw`, `fde_roleplay`), set `max_playback_speed` (`2.0x` or `2.5x`), and publish.
3. **Automated Daily Dead-Link Audit (`03:00 UTC` Cron):**
   * Batch-checks all active `class_videos.youtube_video_id` records via YouTube Data API v3.
   * Marks broken/private videos as `broken`, auto-fetches 3 academic replacements, and queues them in the Admin **Dead-Link Audit Queue** for 1-click swap (zero learner progress lost).
4. **Quarterly Syllabus Refresh:**
   * Admin reviews outdated framework/tool versions (e.g., Next.js, LangGraph, Power BI updates), swaps sub-videos without resetting learner progress, and publishes an update in the **Admin Blog (`/blog/admin`)**.

---

## 8. Recommended Course Archetype Matrix (Per-Course Customization)

PL Academy never hardcodes a single assignment or project count across all subjects. Instead, the Curriculum Engine selects the best-fit archetype dynamically based on the course's depth and discipline:

| Course Archetype | Assignment Cadence | Module / Mission Projects | Final Capstone (Always 1) | Bonus Electives & Finale |
| :--- | :--- | :--- | :--- | :--- |
| **Data Analytics Bootcamp** *(Tool-Heavy)* | **Interleaved every 2–3 classes** (8–10 focused tool drills across Excel, SQL, Power BI, Python) | **1 Project per major tool** (Excel Dashboard, Power BI, Tableau, PostgreSQL Analytics) | **1 End-to-End Multi-Tool Capstone** (SQL + Python EDA + BI Dashboard) | Interview Cracking Week + Prof. Tou Voice Mock Interview |
| **Next Level Full-Stack + AI** *(Engineering-Heavy)* | **6 Dedicated Mission-End Assignment Modules** (TS, Express API, 3NF DB, SaaS Backend, SaaS Frontend, AI/RAG App) | **Guided Conceptual Mini-Projects** inside Missions (e.g., Raw Node API, Helpdesk SaaS) | **1 Deployed Multi-Tenant AI SaaS Capstone** (Docker + NGINX + CI/CD) | 4 Reward Modules (*System Design, NestJS, Testing, AWS*) + Mock Interview |
| **Dual-Track AI/ML Bootcamp** *(Industry vs. Research)* | **Interleaved Foundation Labs** + Track-Specific Deliverables | **4–5 Foundation Projects** + 3 Track Projects (or Research Milestones 1–8) | **1 Enterprise GenAI Production Capstone** *OR* **1 Peer-Review Thesis Manuscript** | AI System Design / Vectorless RAG Electives + Mock Interview / Mock Viva Defense |
| **Short Focused Course** *(3–4 Modules, e.g., DSA / Finance / Art)* | **3–4 Interleaved Assignments** (1 per module) | **1–2 Focused Milestone Projects** | **1 Comprehensive Final Capstone** synthesizing all modules | Career / Portfolio Critique Finale |