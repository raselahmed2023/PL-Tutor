# REST API Documentation: PL Academy

Updated 26 December 2026. This page describes the routes on `main`.

## 1. Conventions & Security

* **Runtime:** Next.js App Router Route Handlers under `src/app/api/`.
* **Authentication:** Better Auth session cookie (database session plus a signed JWT cookie cache of 5 minutes) with **Google (Gmail), GitHub, and Facebook** OAuth through the single `/login` page. API routes read the session from the database, not from the cookie cache.
* **Authorization:** Every `/api/admin/*` route requires `session.user.role === 'admin'` (`401` when signed out, `403` for other roles).
* **Origin check:** Blog writes, course requests and Professor Tou reject calls that come from another website (`403 FORBIDDEN`). Blog writes and course requests accept only `application/json` (`415`).
* **BYOK headers:** A learner can send their own AI key per request with `X-User-AI-Provider` and `X-User-AI-Key`. The server never stores it.
* **Limits per learner and minute:** 15 chat messages, 4 voice sessions, 5 articles or edits, 12 comments, 30 likes, 20 notes, 5 course requests and 10 LeetCode checks. Above that the route answers `429 RATE_LIMITED` with `Retry-After: 60`.
* **Limits per learner and day:** 200 chat messages and 10 voice sessions on the academy's AI keys. Above that the route answers `429 DAILY_LIMIT` with `Retry-After: 86400`. Requests with the learner's own key don't count.
* **Standard error shape:**
  ```json
  {
    "error": {
      "code": "ENROLLMENT_LIMIT_REACHED",
      "message": "You already have 3 active courses. Complete or finish one course before enrolling in another."
    }
  }
  ```
  Common codes are `UNAUTHORIZED` (401), `FORBIDDEN` (403), `LOCKED` (403, the lesson isn't open yet) and `PROJECT_REQUIRED` (403, an earlier project or capstone isn't handed in yet). A `503` means the database or a provider can't be reached.

---

## 2. Auth, Welcome Email & Learner Profile

* `GET / POST /api/auth/[...all]`: Public. Better Auth handler for the three OAuth providers. The first login creates the `user` row with a unique `student_code` (e.g. `PLA-2026-0412`). Each login sends the Welcome Email through Resend if it hasn't been delivered yet. Only sign-in, callback, session, sign-out and error addresses are open. Every other address of the library answers `404`.
* `GET /api/me/profile`: Authenticated. Returns `student_code`, `gems_balance`, `current_streak`, `longest_streak`, `role`, `name` and `email`. `current_streak` is 0 once a class wasn't finished before the next one opened. Rest days don't end it.
* `PATCH /api/me/timezone`: Authenticated. Body: `{ "timezone": "Asia/Dhaka" }`. Saves the browser's IANA timezone for the 9:00 PM local schedule. Returns `204`. A change moves the schedule to the new 9:00 PM, so a class can open up to a day earlier or later once. Lessons the learner has already worked on stay open.

---

## 3. Public Catalog, Visual Roadmaps & Daily News (No Login Required)

* `GET /api/courses?category=All|Science|Business|Art`: Published courses with `total_hours` (the real video length, rounded to a whole hour), `has_dual_track` and `enabled_plugins`.
* `GET /api/courses/[slug]/roadmap`: Course, missions and stages with item titles, planned minutes and topic bullets. Homework texts, videos, readings and answer keys stay private.
* `GET /api/news?topic=All|BD Finance %26 Tech|International|Business|Tech|Science|Art&page=1`: Daily news from RSS feeds and Hacker News, cached for one hour. It never mixes with blog articles.

---

## 4. Enrollment, Tracks & Inline Workspace

* `POST /api/courses/[slug]/enroll`: Authenticated. Creates the enrollment (`201`) or returns the existing one. A learner can hold at most **3 active courses** (`409 ENROLLMENT_LIMIT_REACHED`). Finished courses and courses that an admin opened for the learner don't count. Admins have no limit. The first class opens at once.
* `PATCH /api/courses/[slug]/track`: Authenticated. Body: `{ "selected_track": "industry" }`. Chooses the branch of a dual-track course: `industry` or `thesis` for AI & Machine Learning, `product_management` or `product_design` for Product Design & Management. The shared foundation must be complete first (`403 FOUNDATION_INCOMPLETE`), except with full access.
* `POST /api/courses/[slug]/cancel`: Authenticated. Always answers `403 SOFT_CANCEL_DISABLED`. A learner frees a slot by finishing a course.
* `GET /api/courses/[slug]/workspace`: Authenticated and enrolled. Returns the course, the enrollment, missions and ordered modules with their items. Each item carries its unlock time, lock reason, progress, bookmark and submissions. Lesson content (videos, readings, briefs) is included only for open items. With `fullAccess: true` every item is open: the reader is an admin, or an admin opened the course for them (section 10).
* `PATCH /api/items/[id]/progress`: Authenticated. Body: `{ "is_completed"?: true, "playback"?: {...}, "plugin_state"?: {...}, "selected"?: true, "enrollment_id"?: "..." }`. `playback` events from the player record watch time. A class can be completed only after every video part was played (`409 WATCH_REQUIRED`). Completing it before the next class opens counts as on time and credits **+10 Gems** once. The streak counts the evening the class opened, also when it is finished after midnight.
* `GET / POST / DELETE /api/items/[id]/notes`: Authenticated. Timestamped **Keep Notes**. Create with `{ "content": "...", "video_timestamp": "12:30" }` and delete with `{ "note_id": "..." }`. A note has up to 5,000 characters, and a lesson holds up to 200 notes (`409 NOTE_LIMIT`).
* `POST / DELETE /api/items/[id]/bookmark`: Authenticated. Adds or removes a bookmark.
* `POST /api/items/[id]/report`: Authenticated. Body: `{ "videoId": "...", "youtubeVideoId": "..." }`. Reports a video that doesn't play. It then appears in the admin dead-link queue. The first report of a lesson's own video also checks it with YouTube at once. If it is gone, learners see its backup.

---

## 5. Course Requests (Zero-Storage Drive/Docs Links Only)

* `POST /api/course-requests`: Authenticated. `input_mode` is `drive_link`, `outline` (with `raw_outline`) or `auto_research`. A learner can have 5 open requests (`409 REQUEST_LIMIT`). Body:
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

* `GET /api/analytics/dashboard`: Authenticated. Returns the streak, Gem balance, 365-day On-Time/Late heatmap, course and module progress, assignment and quiz marks, and watch history.
* `POST /api/gems/redeem-early-access`: Authenticated. Body: `{ "module_item_id": "...", "early_unlock_hours": 2 | 3 }`. Spends **20 Gems** to open tomorrow's class at **7:00 PM** or **6:00 PM** local time. Only the next scheduled class qualifies, once per day, and not on a rest day.

---

## 7. Inline Quizzes (Anti-Cheat) & Inline Assignments

* `POST /api/quizzes/[id]/start`: Authenticated. Starts a 20-minute attempt or resumes a running one. Questions and choices are shuffled, and the answer key isn't sent to the browser. The prepared banks themselves are public in this repository (`content/courses/*/quizzes.json`). The quiz bank must hold exactly 20 different, reviewed questions. A bank with repeated or draft questions answers `503 QUIZ_UNAVAILABLE`. During the 10-minute cooldown the route answers `429 QUIZ_COOLDOWN`.
* `POST /api/quizzes/attempts/[id]/submit`: Authenticated. Body: `{ "answers": { "q1": 2, "q2": 1 } }`. A score of **90%** or more opens the next module, credits **+25 Gems** once and returns the explanations. A lower score starts a 10-minute cooldown.
* `POST /api/quizzes/attempts/[id]/terminate`: Authenticated. The workspace calls it when the learner leaves the tab. It ends the attempt and starts the cooldown.
* `POST /api/assignments/[id]/submit`: Authenticated. Body: `{ "submission_url"?: "https://github.com/...", "demo_url"?: "...", "submission_content"?: "..." }`. Submits homework, a project or the capstone for review. Homework is optional. A handed-in project or capstone opens the lessons after it. A new version is accepted only after the reviewer asks for a revision (`409 ALREADY_SUBMITTED`).

---

## 8. Opt-In Plugins & Professor Tou (Strictly On-Demand)

* `POST /api/plugins/leetcode/verify`: Authenticated. Body: `{ "lesson": "...", "username": "...", "problem": "two-sum" }`. Checks the public list of recent accepted solutions when the course has the `leetcode` plugin. The result never grades or unlocks anything.
* `POST /api/tou/chat`: Authenticated. Body: `{ "mode", "lesson", "provider", "messages" }`. Modes are `doubt`, `explain`, `socratic`, `assignment`, `roleplay` and `career`. `provider` is `gemini`, `anthropic`, `openai` or `auto` (tries them in that order). The answer is streamed as plain text. The chat isn't stored on the server, and it is blocked while a quiz is running (`409 QUIZ_ACTIVE`).
* `POST /api/tou/voice/token`: Authenticated. Issues a single-use token (30 minutes) for a **Gemini Live** voice session.

---

## 9. Blog (`/blog`, `/blog/[slug]`)

The page `/blog` has two separate tabs, `?tab=student` and `?tab=admin`. The old addresses `/blog/student` and `/blog/admin` redirect there.

* `GET /api/blogs?category=admin_update|student_blog&page=1`: Public. One category per call, so official and student articles never mix. Each entry includes `like_count` and `comment_count`.
* `GET /api/blogs/[slug]`: Public. The full article (`title`, `content_md`, `category`, `tags`, `author`, `created_at`, `like_count`, `comment_count`) and its comments in order.
* `POST /api/blogs`: Authenticated. Body: `{ "category", "title", "content_md", "excerpt"?, "tags"? }`. Only an admin can publish `admin_update`.
* `PATCH /api/blogs/[slug]`: Author only. Same body as above. The category can't change.
* `DELETE /api/blogs/[slug]`: Admin only. Permanently deletes the article with its comments and likes.
* `POST /api/blogs/[slug]/comments`: Authenticated. Body: `{ "body": "..." }`, up to 4,000 characters.
* `DELETE /api/blogs/[slug]/comments?id=...`: Admin only. Deletes one comment.
* `POST / DELETE /api/blogs/[slug]/like`: Authenticated. Likes or unlikes an article. Each reader has one like per article, and repeated calls are safe. Returns `{ "liked": true, "like_count": 3 }`.

---

## 10. Admin Control Room (`role === 'admin'` Required)

### Requests and drafts

* `GET /api/admin/requests`: Lists the course requests.
* `POST /api/admin/requests/[id]/generate`: Starts the two-pass Curriculum Engine. In production it goes to the Inngest queue (`202`) and needs `INNGEST_EVENT_KEY`. A failed run opens the request again and sends the admin a notice. Body `{ "restart": true }` starts a request again that got stuck.
* `GET /api/admin/courses`: Lists all courses, drafts included, for Course Studio.
* `POST /api/admin/courses`: Creates an unpublished draft.
* `PATCH /api/admin/courses/[id]`: Body: `{ "revision": "...", "change": { "action": "lesson", ... } }`. Applies one Course Studio edit to a draft. A stale revision answers `409 DRAFT_CONFLICT`.
* `POST /api/admin/courses/[id]/source`: Body: `{ "mode": "all" | "missing" | "single" | "resume" | "retry" | "audit", "itemId"?: "..." }`. Looks for videos for one lesson of a draft per call. `audit` rechecks the existing videos.
* `GET /api/admin/courses/[id]/publish?live=true`: Quality report with the current revision and every open issue. `live=true` also checks the videos with YouTube.
* `PATCH /api/admin/courses/[id]/publish`: Body: `{ "is_published": true, "review_revision": "...", "reviewed": true }`. Publishes only when the report has no issues, and recalculates `total_hours` from the videos. A stale revision answers `409 REVISION_CONFLICT`.

### Reviews, links and students

* `GET /api/admin/submissions`: Up to 200 submissions, pending ones first.
* `PATCH /api/admin/submissions/[id]/review`: Body: `{ "admin_status": "approved" | "revision_requested", "score_out_of_100"?: 98, "feedback"?: "..." }`. Feedback is required for a revision. An approval can also award the **Hands-On Experience Badge** and issue the certificate.
* `GET /api/admin/dead-links`: Videos that the nightly check marked as broken or that learners reported.
* `PATCH /api/admin/dead-links`: Body: `{ "id": "...", "expected_id": "...", "youtube_video_id": "...", "reviewed": true }`. Replaces one of these videos after checking the new one with YouTube.
* `GET /api/admin/students?course=...&status=...`: Learners per course with progress, streak, last activity and status.
* `GET /api/admin/notices`: Sent notices with the number of recipients.
* `POST /api/admin/notices`: Body: `{ "course_id", "target": "course_all" | "course_inactive" | "specific_student", "student_id"?, "title", "message" }`. The notice appears on the learner's `/notifications` page.

### Course access

Admins can open every published course without a grant. These routes open a single course for someone else.

* `GET /api/admin/access`: Everyone with full access to a course: `{ "access": [{ "id", "course_code", "course_title", "name", "email", "student_code", "granted_at", "granted_by" }] }`.
* `POST /api/admin/access`: Body: `{ "course_id": "...", "person": "email or student ID" }`. Opens every lesson of one published course for one person, enrolls them if needed and sends them a notice. Answers `201`, or `200` with `already_granted: true`. Errors: `404 COURSE_NOT_FOUND`, `404 PERSON_NOT_FOUND` (the person must have signed in once) and `409 ALREADY_ADMIN`.
* `DELETE /api/admin/access?id=<enrollment id>`: Ends the full access (`204`). The person stays enrolled and keeps all progress. The normal schedule applies again.

---

## 11. Public Verification & On-The-Fly Certificates

New tracking numbers end in 10 random digits, so the records of other learners can't be found by trying numbers. Older numbers stay valid.

* `GET /api/verify/search?track=PLA-2026-DEMO-00101`: Public. Certificate details, `selected_track`, `sha256_hash`, badge, quiz average, on-time rate, approved coursework and capstone links.
* `GET /api/certificates/[trackingNo]/pdf`: Public. Renders the landscape PDF (`@react-pdf/renderer`) on `#FAF9F6` with the Islamic geometric girih watermark, a small QR code in the bottom-right corner, and the signatures of **Professor YT** and **Professor Tou**. The file isn't stored.
* `GET /api/verify/[trackingNo]/badge.json`: Public. **Open Badges 3.0** JSON-LD credential. The page for people is `/verify/[trackingNo]`.

---

## 12. Background Jobs

* `GET / POST / PUT /api/inngest`: Endpoint for Inngest, protected by its signing key. It runs `generate-course` (event `academy/course.generate`) and `daily-dead-link-audit` (every day at `03:00 UTC`). The daily check marks videos that are gone as broken and marks broken ones as working when they are back.
* `GET /api/cron/video-check`: The same nightly check without Inngest. Vercel Cron opens it at `03:00 UTC` (`vercel.json`). With `CRON_SECRET` set, it needs `Authorization: Bearer <secret>`, which Vercel sends by itself. It runs at most once in 20 hours, whoever starts it, and otherwise answers `{ "skipped": true }`.
