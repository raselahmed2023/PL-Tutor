# Database Design: PL Academy (v6.1 — Locked)

## 1. Core Database Decisions

* **Database & ORM:** **PostgreSQL (Neon / Supabase)** with **Drizzle ORM** (`21` core tables).
* **Primary Key Strategy:** Uniform `text` primary keys generated with **CUID2 / NanoID** across all tables to match Better Auth's native `text` IDs cleanly.
* **6-Layer Hierarchy (`missions` → `modules` → `module_items` → `class_videos`):**
  * `missions` provides optional top-level Mission/Milestone grouping, Dual-Track branching (`shared | industry | thesis | bonus`), and Bonus Elective / Reward Modules.
  * `module_items` keeps ~2-hour Classes, Text Instructions, Conceptual Deep-Dive Sessions, Interleaved Assignments, Module Quizzes, Module Projects, Final Capstone, and Mock Interviews in one exact sequential order inside `/courses/[slug]`.
* **Max 3 Active Enrollments & Soft Cancel:** Enforced via `enrollments.soft_cancelled_at` (Bonus Elective modules live inside an enrolled course and do not count as separate enrollments).
* **Hands-On Experience Badge Rule:** Awarded per course once **ALL** `optional_assignment` items in the learner's active track receive `admin_status = 'approved'`.
* **Strictly Separated Blogs & Full Detail Pages:** `blog_posts` stores `slug` (UNIQUE) for `/blog/[slug]` full-article pages and strictly partitions `category` into `'admin_update'` (`/blog/admin`) vs. `'student_blog'` (`/blog/student`). Daily News (`/news`) is fetched and cached via ISR with zero DB bloat.
* **Development Seed Policy:** During Phases 1–4, seed only **1 lightweight demo course (`PL-DEMO-101`)**; production courses are populated in Phase 5.
* **Zero-Storage Guarantees:** Zero DB tables for Professor Tou chat (1-hour client TTL), zero binary uploads (Google Drive/Docs view links only), and on-the-fly certificate PDFs.

---

## 2. PostgreSQL + Drizzle ORM Schema (21 Core Tables)

### Domain A: Isolated Authentication & Learner Profile (Better Auth — `/login` Only)
1. **`user`**:
   * `id` (`text`, PK)
   * `student_code` (`text`, UNIQUE, NOT NULL — e.g., `'PLA-2026-0412'`)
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
2. **`session`**, **`account`** (Google, GitHub, Facebook OAuth), **`verification`** — Standard Better Auth managed tables.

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
   * `track_key` (`text`, DEFAULT `'shared'` — `'shared' | 'industry' | 'thesis' | 'bonus'`)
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
   * `target_duration_minutes` (`integer`, DEFAULT `120` for classes)
   * `topic_bullets` (`jsonb`, DEFAULT `'[]'` — 6–10 sub-topics per class)
   * `learning_insights` (`jsonb`, NULLABLE — `{ whyLearn, practicalConnection, applications[], outcome }`)
   * `instruction_markdown` (`text`, NULLABLE — for setup/text instructions or conceptual briefs)
   * `plugin_data` (`jsonb`, NULLABLE)
   * *Unique Index:* `(module_id, order_index)`

8. **`class_videos`** *(~2-Hour Sequenced YouTube Sub-Videos for `class` & `conceptual_session`)*:
   * `id` (`text`, PK)
   * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
   * `order_index` (`integer`, NOT NULL — e.g., `1` for `Class 4-1`, `2` for `Class 4-2`)
   * `title` (`text`, NOT NULL)
   * `youtube_video_id` (`text`, NOT NULL)
   * `duration_seconds` (`integer`, NOT NULL)
   * `youtube_status` (`text`, DEFAULT `'active'` — `'active' | 'broken'`)
   * `fallback_suggestions` (`jsonb`, DEFAULT `'[]'`)
   * *Unique Index:* `(module_item_id, order_index)`

---

### Domain C: Enrollments (Max 3 + Soft Cancel), Pacing, Notes & Bookmarks
9. **`enrollments`**:
   * `id` (`text`, PK)
   * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
   * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
   * `selected_track` (`text`, NULLABLE — `'industry' | 'thesis'` for dual-track courses)
   * `started_at` (`timestamp`, DEFAULT `now()`)
   * `completed_at` (`timestamp`, NULLABLE)
   * `soft_cancelled_at` (`timestamp`, NULLABLE — NULL = active)
   * *Partial Unique Index:* `(user_id, course_id)` WHERE `soft_cancelled_at IS NULL`

10. **`module_progress`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, FK -> `enrollments.id` ON DELETE CASCADE)
    * `module_id` (`text`, FK -> `modules.id` ON DELETE CASCADE)
    * `unlocked_at` (`timestamp`, NOT NULL — Day 1 instant / Day 2+ 9:00 PM anchor)
    * `quiz_passed_at` (`timestamp`, NULLABLE)
    * *Unique Index:* `(enrollment_id, module_id)`

11. **`item_progress`**:
    * `id` (`text`, PK)
    * `enrollment_id` (`text`, FK -> `enrollments.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `watched_seconds` (`integer`, DEFAULT `0`)
    * `is_completed` (`boolean`, DEFAULT `false`)
    * `completed_on_time` (`boolean`, NULLABLE)
    * `early_unlock_hours` (`integer`, DEFAULT `0` — `0 | 2 | 3`)
    * `plugin_state` (`jsonb`, NULLABLE)
    * `updated_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(enrollment_id, module_item_id)`

12. **`lesson_notes`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `video_timestamp` (`text`, NOT NULL)
    * `content` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)

13. **`lesson_bookmarks`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `module_item_id` (`text`, FK -> `module_items.id` ON DELETE CASCADE)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(user_id, module_item_id)`

---

### Domain D: Inline Assessments, Anti-Cheat & Gamification
14. **`quizzes`**:
    * `id` (`text`, PK)
    * `module_item_id` (`text`, UNIQUE, FK -> `module_items.id` ON DELETE CASCADE)
    * `question_bank` (`jsonb`, NOT NULL)
    * `pass_threshold` (`integer`, DEFAULT `90`)

15. **`quiz_attempts`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `quiz_id` (`text`, FK -> `quizzes.id` ON DELETE CASCADE)
    * `questions_snapshot` (`jsonb`, NOT NULL)
    * `answers` (`jsonb`, NULLABLE)
    * `score_percent` (`integer`, NULLABLE)
    * `status` (`text`, NOT NULL — `'in_progress' | 'passed' | 'failed' | 'terminated_tab_switch'`)
    * `cooldown_until` (`timestamp`, NULLABLE)
    * `started_at` (`timestamp`, DEFAULT `now()`)
    * `submitted_at` (`timestamp`, NULLABLE)

16. **`assignments`** *(Interleaved Optional Assignments, Module/Mission Projects & Final Capstone)*:
    * `id` (`text`, PK)
    * `module_item_id` (`text`, UNIQUE, FK -> `module_items.id` ON DELETE CASCADE)
    * `course_id` (`text`, FK -> `courses.id` ON DELETE CASCADE)
    * `type` (`text`, NOT NULL — `'optional_assignment' | 'module_project' | 'final_capstone'`)
    * `prompt` (`text`, NOT NULL)
    * `rubric` (`jsonb`, DEFAULT `'[]'`)

17. **`assignment_submissions`**:
    * `id` (`text`, PK)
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

18. **`gem_transactions`**:
    * `id` (`text`, PK)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `amount` (`integer`, NOT NULL — `+10`, `+25`, `-20`)
    * `reason` (`text`, NOT NULL — `'daily_video' | 'quiz_pass' | 'streak_bonus' | 'early_unlock_redeem'`)
    * `reference_id` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * *Unique Index:* `(user_id, reason, reference_id)`

---

### Domain E: Strictly Separated Blog Feeds, Comments & Credentials
19. **`blog_posts`**:
    * `id` (`text`, PK)
    * `author_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `slug` (`text`, UNIQUE, NOT NULL — routes to `/blog/[slug]` detailed article page)
    * `title` (`text`, NOT NULL)
    * `excerpt` (`text`, NOT NULL)
    * `content_md` (`text`, NOT NULL)
    * `category` (`text`, NOT NULL — `'admin_update'` for `/blog/admin` | `'student_blog'` for `/blog/student`)
    * `tags` (`jsonb`, DEFAULT `'[]'`)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * `updated_at` (`timestamp`, DEFAULT `now()`)

20. **`blog_comments`**:
    * `id` (`text`, PK)
    * `post_id` (`text`, FK -> `blog_posts.id` ON DELETE CASCADE)
    * `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE)
    * `body` (`text`, NOT NULL)
    * `created_at` (`timestamp`, DEFAULT `now()`)
    * **`blog_likes`** (one like per reader and article): `post_id` (`text`, FK -> `blog_posts.id` ON DELETE CASCADE), `user_id` (`text`, FK -> `user.id` ON DELETE CASCADE), `created_at`. *Primary Key:* `(post_id, user_id)`.

21. **`certificates`** & **`badges`**:
    * **`certificates`**: `id`, `tracking_number` (UNIQUE, `'PLA-2026-DSA-00482'`), `user_id`, `course_id`, `course_code`, `selected_track` (NULLABLE), `total_hours`, `start_date`, `finished_date`, `quiz_avg_percent`, `on_time_rate_percent`, `sha256_hash` (UNIQUE), `open_badge_json` (`jsonb`), `capstone_proof_urls` (`jsonb`), `issued_at`.
    * **`badges`**: `id`, `user_id`, `course_id`, `badge_type` (`'hands_on_experience'`), `awarded_by_admin_id`, `awarded_at`. *Unique Index:* `(user_id, course_id, badge_type)`.