# Database Design: PL Academy

Updated 26 December 2026. The source of truth is `src/db/schema/`. This page describes migrations `0000`–`0007`.

## 1. Core Database Decisions

* **Database & ORM:** **PostgreSQL (Neon / Supabase)** with **Drizzle ORM** (`30` tables). The live site uses Neon.
* **Primary Key Strategy:** `text` primary keys generated with **NanoID** to match Better Auth's `text` IDs. Three technical tables build their key from their content (`youtube_cache`, `youtube_usage`, `api_rate_limits`), and `blog_likes` uses the pair `(post_id, user_id)`.
* **Timestamps:** All `timestamp` columns store a time zone.
* **Fixed value lists:** Columns with a fixed list of values have a `CHECK` constraint. The lists live in `src/db/schema/domains.ts`.
* **6-Layer Hierarchy (`missions` → `modules` → `module_items` → `class_videos`):**
  * `missions` provides optional top-level Mission/Milestone grouping, Dual-Track branching (`shared`, `industry`, `thesis`, `product_management`, `product_design`, `bonus`), and Bonus Elective / Reward Modules.
  * `module_items` keeps Classes, Text Instructions, Conceptual Deep-Dive Sessions, Interleaved Assignments, Module Quizzes, Module Projects, Final Capstone, and Mock Interviews in one exact sequential order inside `/courses/[slug]`.
  * `class_videos` holds the parts of a class: up to 8 videos, numbered `7.1`, `7.2`, …
* **Max 3 Active Enrollments:** An enrollment is active while `completed_at` and `soft_cancelled_at` are both empty (Bonus Elective modules live inside an enrolled course and do not count as separate enrollments). Learners can no longer cancel a course themselves. `soft_cancelled_at` stays for older records. Courses with `full_access_at` don't count toward the three, and admins have no limit.
* **Hands-On Experience Badge Rule:** Awarded per course once **ALL** `optional_assignment` items in the learner's active track receive `admin_status = 'approved'`.
* **Strictly Separated Blogs & Full Detail Pages:** `blog_posts` stores `slug` (UNIQUE) for `/blog/[slug]` full-article pages and strictly partitions `category` into `'admin_update'` (`/blog?tab=admin`) vs. `'student_blog'` (`/blog?tab=student`). Daily News (`/news`) is fetched and cached via ISR with zero DB bloat.
* **Seed Policy:** `npm run db:seed` adds the small demo course (`PL-DEMO-101`) to a local database. `-- --drafts` adds the other 19 courses as drafts. The seed refuses to run on a hosted database.
* **Zero-Storage Guarantees:** Zero DB tables for Professor Tou chat (1-hour client TTL), zero binary uploads (Google Drive/Docs view links only), and on-the-fly certificate PDFs.

---

## 2. PostgreSQL + Drizzle ORM Schema (30 Tables)

### Domain A: Isolated Authentication & Learner Profile (Better Auth — `/login` Only)
1. **`user`**:
   * `id` (`text`, PK)
   * `student_code` (`text`, UNIQUE, NOT NULL — e.g., `'PLA-2026-0412'`, built from the sequence `student_code_seq`)
   * `name` (`text`, NOT NULL)
   * `email` (`text`, UNIQUE, NOT NULL)
   * `email_verified` (`boolean`, DEFAULT `false`)
   * `image` (`text`, NULLABLE)
   * `role` (`text`, DEFAULT `'learner'` — `'learner' | 'admin'`)
   * `timezone` (`text`, DEFAULT `'UTC'`)
   * `gems_balance` (`integer`, DEFAULT `0`)
   * `current_streak` (`integer`, DEFAULT `0`)
   * `longest_streak` (`integer`, DEFAULT `0`)
   * `last_streak_date` (`date`, NULLABLE)
   * `welcome_email_sent_at` (`timestamp`, NULLABLE)
   * `created_at` (`timestamp`, DEFAULT `now()`)
   * `updated_at` (`timestamp`, DEFAULT `now()`)
2. **`session`**, **`account`** (Google, GitHub, Facebook OAuth), **`verification`** — Standard Better Auth managed tables (4 tables in this domain).

---

### Domain B: Curriculum Engine & Admin Governance
3. **`course_requests`**:
   * `id` (`text`, PK)
   * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
   * `title` (`text`, NOT NULL)
   * `category` (`text`, NOT NULL — `'Science' | 'Business' | 'Art'`)
   * `input_mode` (`text`, NOT NULL — `'drive_link' | 'outline' | 'auto_research'`)
   * `source_drive_url` (`text`, NULLABLE)
   * `view_permission_confirmed` (`boolean`, DEFAULT `false`)
   * `raw_outline` (`text`, NULLABLE)
   * `preferred_language` (`text`, NOT NULL — e.g., `'Bangla'`, `'English'`, `'Hindi'`, `'Urdu'`)
   * `enable_dual_track` (`boolean`, DEFAULT `false`)
   * `goals` (`text`, NULLABLE)
   * `status` (`text`, DEFAULT `'pending'` — `'pending' | 'generating' | 'approved' | 'rejected'`)
   * `created_at` (`timestamp`, DEFAULT `now()`)

4. **`courses`**:
   * `id` (`text`, PK)
   * `code` (`text`, UNIQUE, NOT NULL — e.g., `'PL-DEMO-101'`, `'PL-DSA-101'`)
   * `slug` (`text`, UNIQUE, NOT NULL)
   * `category` (`text`, NOT NULL — `'Science' | 'Business' | 'Art'`)
   * `title` (`text`, NOT NULL)
   * `summary` (`text`, NOT NULL)
   * `language` (`text`, NOT NULL)
   * `total_hours` (`integer`, NOT NULL — real length of the course videos, rounded to a whole hour; recalculated when a course is published)
   * `has_dual_track` (`boolean`, DEFAULT `false`)
   * `max_playback_speed` (`real`, DEFAULT `2.0` — `2.0 | 2.5`)
   * `drip_hour_local` (`integer`, DEFAULT `21` — 9:00 PM)
   * `enabled_plugins` (`jsonb`, DEFAULT `'[]'`)
   * `roadmap_metadata` (`jsonb`, DEFAULT `'{}'`)
   * `is_published` (`boolean`, DEFAULT `false`)
   * `created_by_admin_id` (`text`, FK -> `user.id`)
   * `created_at` (`timestamp`, DEFAULT `now()`)

5. **`missions`** *(Optional Top-Level Grouping, Dual-Track & Bonus Electives)*:
   * `id` (`text`, PK)
   * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
   * `order_index` (`integer`, NOT NULL)
   * `title` (`text`, NOT NULL — e.g., `'Mission 01: Build with TypeScript'`)
   * `track_key` (`text`, DEFAULT `'shared'` — `'shared' | 'industry' | 'thesis' | 'product_management' | 'product_design' | 'bonus'`)
   * `is_bonus_reward` (`boolean`, DEFAULT `false` — never blocks graduation)
   * *Unique Index:* `(course_id, track_key, order_index)`

6. **`modules`**:
   * `id` (`text`, PK)
   * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
   * `mission_id` (`text`, NULLABLE, FK -> `missions.id` ON DELETE SET NULL)
   * `order_index` (`integer`, NOT NULL)
   * `title` (`text`, NOT NULL)
   * `is_career_prep` (`boolean`, DEFAULT `false`)
   * `learning_objectives` (`jsonb`, DEFAULT `'[]'`)
   * *Unique Index:* `(course_id, order_index)`

7. **`module_items`** *(Unified Inline Sequence)*:
   * `id` (`text`, PK)
   * `module_id` (`text`, FK -> `modules.id` ON DELETE CASCADE)
   * `order_index` (`integer`, NOT NULL)
   * `item_type` (`text`, NOT NULL — `'class' | 'instruction' | 'conceptual_session' | 'assignment' | 'quiz' | 'project' | 'capstone' | 'mock_interview'`)
   * `title` (`text`, NOT NULL)
   * `target_duration_minutes` (`integer`, DEFAULT `120` — planned effort, not the video length)
   * `topic_bullets` (`jsonb`, DEFAULT `'[]'` — 6–10 sub-topics per class)
   * `learning_insights` (`jsonb`, NULLABLE — `{ whyLearn, practicalConnection, applications[], outcome }`)
   * `instruction_markdown` (`text`, NULLABLE — for setup/text instructions or conceptual briefs)
   * `plugin_data` (`jsonb`, NULLABLE)
   * `reading_resources` (`jsonb`, DEFAULT `'[]'` — 1–2 Further Reading links)
   * `sourcing` (`jsonb`, NULLABLE — how the videos were found and whether an editor approved them)
   * *Unique Index:* `(module_id, order_index)`

8. **`class_videos`** *(Up to 8 Sequenced YouTube Parts for `class` & `conceptual_session`)*:
   * `id` (`text`, PK)
   * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
   * `order_index` (`integer`, NOT NULL — e.g., `1` for part `4.1`, `2` for part `4.2`)
   * `title` (`text`, NOT NULL)
   * `youtube_video_id` (`text`, NOT NULL)
   * `duration_seconds` (`integer`, NOT NULL)
   * `youtube_status` (`text`, DEFAULT `'active'` — `'active' | 'broken'`)
   * `fallback_suggestions` (`jsonb`, DEFAULT `'[]'`)
   * `metadata` (`jsonb`, NULLABLE — verified YouTube details, teaching language, and `covers`: the outline points this part teaches)
   * *Unique Index:* `(module_item_id, order_index)`. *Index:* `(youtube_video_id)`

9. **`youtube_cache`**: `id` (PK), `payload` (`jsonb`), `expires_at`. Saved answers of the YouTube Data API.
10. **`youtube_usage`**: `id` (PK — Pacific date and endpoint), `requests`, `exhausted`. Counts API calls against the daily budgets.

---

### Domain C: Enrollments (Max 3), Pacing, Notes, Reports & Bookmarks
11. **`enrollments`**:
   * `id` (`text`, PK)
   * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
   * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
   * `selected_track` (`text`, NULLABLE — `'industry' | 'thesis' | 'product_management' | 'product_design'` for dual-track courses)
   * `active_item_id` (`text`, NULLABLE, FK -> `module_items.id` ON DELETE SET NULL — the lesson the learner had open last)
   * `started_at` (`timestamp`, DEFAULT `now()`)
   * `completed_at` (`timestamp`, NULLABLE)
   * `soft_cancelled_at` (`timestamp`, NULLABLE — NULL = active)
   * `full_access_at` (`timestamp`, NULLABLE — set when an admin opened every lesson of this course for the learner)
   * `full_access_by` (`text`, NULLABLE, FK -> `user.id` ON DELETE SET NULL — the admin who did it)
   * *Partial Unique Index:* `(user_id, course_id)` WHERE `soft_cancelled_at IS NULL`

12. **`module_progress`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, FK -> `enrollments.id` ON DELETE CASCADE)
    * `module_id` (`text`, FK -> `modules.id` ON DELETE CASCADE)
    * `unlocked_at` (`timestamp`, NOT NULL — first class at once, then 9:00 PM on five evenings, followed by two rest days)
    * `quiz_passed_at` (`timestamp`, NULLABLE)
    * *Unique Index:* `(enrollment_id, module_id)`

13. **`item_progress`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, FK -> `enrollments.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `watched_seconds` (`integer`, DEFAULT `0`)
    * `playback` (`jsonb`, NULLABLE — position and watch time per video part)
    * `is_completed` (`boolean`, DEFAULT `false`)
    * `completed_at` (`timestamp`, NULLABLE)
    * `completed_on_time` (`boolean`, NULLABLE)
    * `early_unlock_hours` (`integer`, DEFAULT `0` — `0 | 2 | 3`)
    * `plugin_state` (`jsonb`, NULLABLE)
    * `updated_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(enrollment_id, module_item_id)`

14. **`lesson_notes`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `video_timestamp` (`text`, NOT NULL)
    * `content` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)

15. **`video_reports`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, FK -> `enrollments.id` ON DELETE CASCADE)
    * `class_video_id` (`text`, FK -> `class_videos.id` ON DELETE CASCADE)
    * `youtube_video_id` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(class_video_id, youtube_video_id, enrollment_id)`

16. **`lesson_bookmarks`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(user_id, module_item_id)`

---

### Domain D: Inline Assessments, Anti-Cheat & Gamification
17. **`quizzes`**:
    * `id` (`text`, PK)
    * `module_item_id` (`text`, UNIQUE, FK -> `module_items.id` ON DELETE CASCADE)
    * `question_bank` (`jsonb`, NOT NULL — exactly 20 different questions; one with `draft: true` keeps the quiz closed)
    * `pass_threshold` (`integer`, DEFAULT `90`, between 90 and 100)

18. **`quiz_attempts`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, NULLABLE for old records, FK -> `enrollments.id`)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `quiz_id` (`text`, FK -> `quizzes.id` ON DELETE CASCADE)
    * `questions_snapshot` (`jsonb`, NOT NULL)
    * `answers` (`jsonb`, NULLABLE)
    * `score_percent` (`integer`, NULLABLE)
    * `status` (`text`, NOT NULL — `'in_progress' | 'passed' | 'failed' | 'terminated_tab_switch'`)
    * `cooldown_until` (`timestamp`, NULLABLE)
    * `started_at` (`timestamp`, DEFAULT `now()`)
    * `submitted_at` (`timestamp`, NULLABLE)

19. **`assignments`** *(Interleaved Homework, Module/Mission Projects & Final Capstone)*:
    * `id` (`text`, PK)
    * `module_item_id` (`text`, UNIQUE, FK -> `module_items.id` ON DELETE CASCADE)
    * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
    * `type` (`text`, NOT NULL — `'optional_assignment' | 'module_project' | 'final_capstone'`)
    * `prompt` (`text`, NOT NULL)
    * `rubric` (`jsonb`, DEFAULT `'[]'`)

20. **`assignment_submissions`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, NULLABLE for old records, FK -> `enrollments.id`)
    * `assignment_id` (`text`, FK -> `assignments.id` ON DELETE CASCADE)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `submission_url` (`text`, NULLABLE)
    * `demo_url` (`text`, NULLABLE)
    * `submission_content` (`text`, NULLABLE)
    * `score_out_of_100` (`integer`, NULLABLE)
    * `ai_feedback` (`jsonb`, NULLABLE)
    * `admin_status` (`text`, DEFAULT `'pending'` — `'pending' | 'approved' | 'revision_requested'`)
    * `reviewed_by_admin_id` (`text`, NULLABLE, FK -> `user.id`)
    * `created_at` (`timestamp`, DEFAULT `now()`)

21. **`gem_transactions`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `amount` (`integer`, NOT NULL — `+10`, `+25`, `-20`)
    * `reason` (`text`, NOT NULL — `'daily_video' | 'quiz_pass' | 'streak_bonus' | 'early_unlock_redeem'`)
    * `reference_id` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(user_id, reason, reference_id)`

---

### Domain E: Strictly Separated Blog Feeds, Comments, Likes & Credentials
22. **`blog_posts`**:
    * `id` (`text`, PK)
    * `author_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `slug` (`text`, UNIQUE, NOT NULL — routes to `/blog/[slug]` detailed article page)
    * `title` (`text`, NOT NULL)
    * `excerpt` (`text`, NOT NULL)
    * `content_md` (`text`, NOT NULL)
    * `category` (`text`, NOT NULL — `'admin_update'` for `/blog?tab=admin` | `'student_blog'` for `/blog?tab=student`)
    * `tags` (`jsonb`, DEFAULT `'[]'`)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * `updated_at` (`timestamp`, DEFAULT `now()`)

23. **`blog_comments`**:
    * `id` (`text`, PK)
    * `post_id` (`text`, FK -> `blog_posts.id` ON DELETE CASCADE)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `body` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)

24. **`blog_likes`** *(One Like per Reader and Article)*:
    * `post_id` (`text`, FK -> `blog_posts.id` ON DELETE CASCADE)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Primary Key:* `(post_id, user_id)`

25. **`certificates`** & **`badges`** (2 tables):
    * **`certificates`**: `id`, `enrollment_id` (UNIQUE, NULLABLE for old records), `tracking_number` (UNIQUE, `'PLA-2026-DSA-00482'`), `user_id`, `course_id`, `course_code`, `selected_track` (NULLABLE), `total_hours`, `start_date`, `finished_date`, `quiz_avg_percent`, `on_time_rate_percent`, `sha256_hash` (UNIQUE), `open_badge_json` (`jsonb`), `capstone_proof_urls` (`jsonb`), `issued_at`.
    * **`badges`**: `id`, `user_id`, `course_id`, `badge_type` (`'hands_on_experience'`), `awarded_by_admin_id`, `awarded_at`. *Unique Index:* `(user_id, course_id, badge_type)`.

---

### Domain F: Notices & Request Limits
26. **`notifications`** *(Admin Notices on `/notifications`)*:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE — the recipient)
    * `course_id` (`text`, NULLABLE, FK -> `courses.id` ON DELETE CASCADE)
    * `sent_by_admin_id` (`text`, NULLABLE, FK -> `user.id` ON DELETE SET NULL)
    * `title` (`text`, NOT NULL)
    * `message` (`text`, NOT NULL)
    * `target_scope` (`text`, DEFAULT `'course_all'` — `'course_all' | 'course_inactive' | 'specific_student'`)
    * `read_at` (`timestamp`, NULLABLE)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Index:* `(user_id, created_at)`

27. **`api_rate_limits`** *(One Row per Learner and Action)*:
    * `id` (`text`, PK — action and user)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `hits` (`integer`, NOT NULL)
    * `resets_at` (`timestamp`, NOT NULL)

---

## 3. Migrations

| File | What it changes |
| --- | --- |
| `0000_baseline` | The original tables. |
| `0001_academy` | Playback, saved lesson, links from attempts, submissions and certificates to an enrollment, `video_reports`, `youtube_cache`, `youtube_usage`, `api_rate_limits`. |
| `0002_tiresome_red_shift` | Tracks `product_management` and `product_design`. |
| `0003_steep_stepford_cuckoos` | `notifications`. |
| `0004_powerful_gateway` | `module_items.reading_resources`. |
| `0005_blog_likes` | `blog_likes`. |
| `0006_course_access` | `enrollments.full_access_at` and `enrollments.full_access_by`. |
| `0007_learner_indexes` | Indexes `lesson_notes(user_id, module_item_id)` and `quiz_attempts(user_id, started_at)`. |

All but the last one are applied on the live database. The code works without it. The [migration guide](database_migration_guide.md) explains how to add the next one.