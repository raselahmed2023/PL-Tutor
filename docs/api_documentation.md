# REST API Documentation: PL Academy (v6.1 — Locked)

## 1. Conventions & Security

* **Runtime:** Next.js App Router Route Handlers (`/api/...`).
* **Authentication:** Better Auth session cookie (Database Session + Signed JWT Cookie Cache) supporting **Google (Gmail), GitHub, and Facebook** OAuth via the unified `/login` page.
* **Authorization:** All `/api/admin/*` routes strictly enforce `session.user.role === 'admin'`.
* **BYOK Headers (Client-Only):** Optional user-provided AI keys are transmitted per-request via `X-User-AI-Provider` and `X-User-AI-Key` headers and are never persisted on the server.
* **Standard Error Shape:**
  ```json
  {
    "error": {
      "code": "ENROLLMENT_LIMIT_REACHED",
      "message": "You have reached the maximum of 3 active courses."
    }
  }
  ```

---

## 2. Auth, Welcome Email & Learner Profile

* `GET / POST /api/auth/[...all]` — Public. Better Auth handler for **Google, GitHub, and Facebook** OAuth sign-in. First-time logins automatically provision the `user` row, generate a unique `student_code` (e.g., `PLA-2026-0412`), and dispatch the automated Welcome Email via Resend.
* `PATCH /api/me/timezone` — Authenticated. Body: `{ "timezone": "Asia/Dhaka" }`. Syncs the learner's browser IANA timezone for 9:00 PM local drip calculation.

---

## 3. Public Catalog, Visual Roadmaps & Daily News (No Login Required)

* `GET /api/courses?category=All|Science|Business|Art` — Public catalog returning published courses (`is_published = true`), `has_dual_track` flag, and `enabled_plugins` metadata.
* `GET /api/courses/[slug]/roadmap` — Public interactive visual curriculum roadmap stages (including Mission blocks, optional Industry vs. Thesis specialization branches, and Bonus Electives).
* `GET /api/news?topic=All|Business|Art|Tech|Science` — Public cached daily news briefing aggregated from free APIs and authentic sources (`1h` ISR cache, strictly isolated from Admin and Student blogs).

---

## 4. Enrollment (Max 3 Cap), Dual-Track, Soft Cancel & Inline Workspace

* `POST /api/courses/[slug]/enroll` — Authenticated. Transactionally enforces a maximum of **3 active courses** (`409 ENROLLMENT_LIMIT_REACHED` if at `3/3`); initializes Module 1 with **Day 1 Instant** unlock.
* `PATCH /api/courses/[slug]/track` — Authenticated. Body: `{ "selected_track": "industry" | "thesis" }`. Sets or switches the learner's specialization branch on dual-track courses after Foundation.
* `POST /api/courses/[slug]/cancel` — Authenticated. Soft-cancels active enrollment (`soft_cancelled_at = now()`), freeing 1 of the 3 focus slots (re-enrolling later starts fresh from Day 1, Module 1).
* `GET /api/courses/[slug]/workspace` — Authenticated. Returns `missions` (filtered by `shared` + `selected_track` + collapsible `bonus`), `modules`, ordered `module_items` (`class` with `class_videos` + `topic_bullets` + `learning_insights`, `instruction`, `conceptual_session`, `assignment`, `quiz`, `project`, `capstone`, `mock_interview`), computed **Day 1 Instant / Day 2+ 9:00 PM** unlock states, `item_progress`, and `enabled_plugins`.
* `PATCH /api/items/[id]/progress` — Authenticated. Body: `{ "watched_seconds": 3600, "is_completed": true, "plugin_state"?: {} }`. If completed within 24 hours of unlock, logs `completed_on_time = true`, increments `current_streak`, and atomically credits **+10 Gems**.
* `GET / POST / DELETE /api/items/[id]/notes` — Authenticated. Manages timestamped **Keep Notes**.
* `POST / DELETE /api/items/[id]/bookmark` — Authenticated. Toggles lesson bookmarks.

---

## 5. Course Requests (Zero-Storage Drive/Docs Links Only)

* `POST /api/course-requests` — Authenticated. Body:
  ```json
  {
    "title": "Full Stack Data Analytics Bootcamp",
    "category": "Business",
    "input_mode": "drive_link",
    "source_drive_url": "https://drive.google.com/file/d/.../view",
    "view_permission_confirmed": true,
    "preferred_language": "Bangla",
    "enable_dual_track": false,
    "goals": "Excel, Power BI, SQL, Python EDA & Interview Prep"
  }
  ```

---

## 6. Actionable Analytics & 20-Gem Early Unlock

* `GET /api/analytics/dashboard` — Authenticated. Returns `current_streak`, `gems_balance`, On-Time vs. Late heatmap cells, Quiz/Assignment averages, and 5-tab analytics telemetry.
* `POST /api/gems/redeem-early-access` — Authenticated. Body: `{ "module_item_id": "...", "early_unlock_hours": 2 | 3 }`. Atomically deducts **20 Gems** to pull tomorrow's 9:00 PM class unlock forward to **6:00 PM** or **7:00 PM** local time (enforces max 1 redemption per drip cycle).

---

## 7. Inline Quizzes (Anti-Cheat) & Inline Assignments

* `POST /api/quizzes/[id]/start` — Authenticated. Verifies `now > cooldown_until`; creates reshuffled `questions_snapshot`; returns `attempt_id` and questions (strictly omitting answer keys).
* `POST /api/quizzes/attempts/[id]/submit` — Authenticated. Body: `{ "answers": { "q1": 2, "q2": 1 } }`. If `score_percent >= 90`: unlocks next module + credits **+25 Gems**; else sets `cooldown_until = now + 10m`.
* `POST /api/quizzes/attempts/[id]/terminate` — Authenticated. Triggered on tab-switch (`visibilitychange` / `blur`); immediately invalidates attempt and sets `cooldown_until = now + 10m`.
* `POST /api/assignments/[id]/submit` — Authenticated. Body: `{ "submission_url": "https://github.com/...", "demo_url"?: "...", "submission_content": "..." }`. Submits or re-submits an inline optional assignment, module project, or final capstone for Admin review.

---

## 8. Opt-In Plugins & Professor Tou (Strictly On-Demand)

* `POST /api/plugins/leetcode/verify` — Authenticated. Active only if `'leetcode'` is in the course's `enabled_plugins`.
* `POST /api/tou/chat` — Authenticated. Strictly on-demand streaming chat (`mode: "doubt" | "socratic" | "roleplay"`). Uses client BYOK headers first, falling back to `Gemini -> Claude -> OpenAI` (0 DB storage; 1-hour client TTL).
* `POST /api/tou/voice/token` — Authenticated. Issues an ephemeral token for **Gemini Multimodal Live API** voice sessions (including Mock Interviews & Mock Thesis Defense).

---

## 9. Strictly Separated Blogs (`/blog/admin`, `/blog/student`) & Detail Pages (`/blog/[slug]`)

* `GET /api/blogs?category=admin_update|student_blog` — Public. Strictly filtered by `category` so Admin articles (`/blog/admin`) and Student articles (`/blog/student`) never mix.
* `GET /api/blogs/[slug]` — Public. Fetches the full detailed article (`title`, `content_md`, `category`, `tags`, `author`, `created_at`) and its ordered comment thread for `/blog/[slug]`.
* `POST /api/blogs` — Authenticated. Generates a unique `slug` and publishes an article (`role === 'admin'` may create `admin_update` or `student_blog`; `role === 'learner'` may create `student_blog`).
* `POST /api/blogs/[slug]/comments` — Authenticated. Body: `{ "body": "..." }`. Adds a comment to the detailed article thread.
* `POST /api/blogs/[slug]/like` / `DELETE /api/blogs/[slug]/like` — Authenticated. Likes or unlikes an article (one like per reader; repeat calls are safe). Returns `{ "liked": true, "like_count": 3 }`. Article lists and details include `like_count` and `comment_count`.
* `DELETE /api/blogs/[slug]` — Admin only (`role === 'admin'`). Permanently deletes a blog post and its comments.

---

## 10. Admin Control Room (`role === 'admin'` Required)

* `GET /api/admin/requests` & `POST /api/admin/requests/[id]/generate` — Lists pending requests and triggers the Inngest Two-Pass Curriculum Engine (ephemeral Drive/Docs reader + 6-layer structure + Option A ~2-hour YouTube class assembler).
* `PATCH /api/admin/courses/[id]/publish` — Finalizes video swaps, `enabled_plugins`, `max_playback_speed`, Mission/Track structure, and sets `is_published = true`.
* `PATCH /api/admin/submissions/[id]/review` — Body: `{ "admin_status": "approved" | "revision_requested", "score_out_of_100"?: 98 }`. Auto-awards the **Hands-On Experience Badge** when **ALL** `optional_assignment` items in the learner's active track are approved.
* `GET / PATCH /api/admin/dead-links` — Lists broken `class_videos` detected by the `03:00 UTC` cron and swaps in a suggested replacement `youtube_video_id`.

---

## 11. Public Verification & On-The-Fly Certificates

* `GET /api/verify/search?track=PLA-2026-DSA-00482` — Public. Tracking Number lookup returning certificate metadata, `selected_track`, `sha256_hash`, **Hands-On Experience Badge**, Quiz Average, Approved Assignments, Module Projects, and Final Capstone Showcase.
* `GET /api/certificates/[trackingNo]/pdf` — Public. Streams an on-the-fly borderless MIT-style landscape PDF (`@react-pdf/renderer`) on `#FAF9F6` cotton paper with Islamic geometric girih watermark, **small bottom-right corner QR code**, and dual signatures (**Professor YT**, **Professor Tou**).
* `GET /verify/[trackingNo]` *(SSR Page)* & `GET /api/verify/[trackingNo]/badge.json` — Public verification portal + **Open Badges 3.0** JSON-LD credential.