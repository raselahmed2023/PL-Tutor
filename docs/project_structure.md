# Project Structure: PL Academy

Updated 26 December 2026. This page follows the files on `main`.

## 1. Root Repository Layout

```text
PL-Tutor/
├── AGENTS.md                 # Rules for people and coding agents who change this repository
├── README.md                 # Overview, setup and course format
├── CONTRIBUTING.md           # How to suggest videos and edit courses
├── CODE_OF_CONDUCT.md, SECURITY.md, LICENSE
├── content/
│   ├── courses/<slug>/       # course.json, videos.json, readings.json, quizzes.json (20 courses)
│   └── schemas/              # course.schema.json
├── docs/                     # Product, design, operations and status documents
├── drizzle/                  # SQL migrations 0000–0007 and their snapshots
├── scripts/                  # Content checks, video staging, browser tests
├── src/                      # Application code (see below)
├── tests/                    # Unit tests (node:test)
├── .github/                  # Checks for every push, issue forms, pull request form
├── drizzle.config.ts
├── next.config.ts            # Security headers and the font for certificate PDFs
├── vercel.json               # Region of the hosted functions
└── .env.example              # Template for .env.local
```

---

## 2. Frontend (`src/app/` + `src/components/` + `src/hooks/`)

```text
src/
├── proxy.ts                              # Sends signed-out visitors from private pages to /login
├── app/
│   ├── layout.tsx                        # Root layout, theme, GlobalIntegrityGuard
│   ├── globals.css                       # Tailwind, colours for the dark and light theme
│   ├── error.tsx, loading.tsx
│   ├── not-found.tsx                     # Boiling beaker 404 page
│   ├── robots.ts, sitemap.ts, icon.svg, favicon.ico, apple-icon.png
│   │
│   ├── (public)/                         # No login needed
│   │   ├── layout.tsx, public.css        # Navbar and footer
│   │   ├── page.tsx                      # Homepage
│   │   ├── courses/page.tsx              # Full catalog with filters
│   │   ├── courses/[slug]/page.tsx       # Course details, or the classroom for enrolled learners
│   │   ├── roadmap/page.tsx              # All roadmaps
│   │   ├── roadmap/[slug]/page.tsx       # Animated roadmap of one course
│   │   ├── news/page.tsx                 # Daily news only
│   │   ├── blog/page.tsx                 # One page, two separate tabs (student, admin)
│   │   ├── blog/[slug]/page.tsx          # Article with likes and comments
│   │   ├── blog/student/, blog/admin/    # Old addresses, redirect to /blog?tab=...
│   │   └── verify/                       # Certificate search and public certificate page
│   │
│   ├── (auth)/login/page.tsx             # Google, GitHub and Facebook sign-in
│   │
│   ├── (portal)/                         # Signed-in learners
│   │   ├── dashboard/page.tsx
│   │   ├── analytics/page.tsx
│   │   └── notifications/page.tsx
│   │
│   └── (admin)/admin/page.tsx            # Admin Control Room, role === 'admin' only
│
├── components/
│   ├── layout/                           # PublicNavbar, ProfileDropdown, ThemeToggle, SignInButtons, AcademyEmblem,
│   │                                     # BoilingBeaker, GlobalIntegrityGuard, TimezoneSync, CompleteEnrollment
│   ├── home/                             # OpenCatalog, StudyIcon, SyllabusRequest
│   ├── courses/                          # CourseCatalogGrid, EnrollButton
│   ├── roadmap/                          # InteractiveRoadmapCanvas, RoadmapShowcase
│   ├── workspace/                        # LearningWorkspace, InlineStageRenderer, InlineQuizStage,
│   │                                     # YouTubeClassPlayer, RightSyllabusRail, Rubric, draft.ts (unsent texts)
│   ├── plugins/                          # registry.ts, DsaVisualizer, LeetCodePractice, WorkspaceCompanion
│   ├── tou/                              # ProfessorTou, live-voice.ts
│   ├── dashboard/                        # DashboardClient
│   ├── analytics/                        # AnalyticsDashboard, StreakHeader, CompletionHeatmap, GemsEarlyAccessVault
│   ├── blog/                             # BlogFeed, BlogForms (composer, comments, likes), DailyNewsWire, Pagination
│   ├── certificate/                      # CertificatePreview, GirihWatermark
│   └── admin/                            # AdminControlRoom, its seven tabs and Course Studio
│
└── hooks/                                # useGlobalIntegrity, useByokConfig, useTouEphemeralChat, useTimezoneSync
```

There is no separate `/arena` or `/register` page. The classroom opens at the same address as the course page.

---

## 3. Backend (`src/app/api/` + `src/server/` + `src/db/` + `src/inngest/`)

```text
src/
├── app/api/
│   ├── auth/[...all]/                    # Better Auth
│   ├── me/profile, me/timezone
│   ├── courses/, courses/[slug]/         # Catalog, roadmap, enroll, track, cancel, workspace
│   ├── items/[id]/                       # progress, notes, bookmark, report
│   ├── quizzes/[id]/start
│   ├── quizzes/attempts/[id]/            # submit, terminate
│   ├── assignments/[id]/submit
│   ├── analytics/dashboard, gems/redeem-early-access
│   ├── plugins/leetcode/verify
│   ├── tou/chat, tou/voice/token
│   ├── blogs/, blogs/[slug]/             # Articles, comments, like
│   ├── news/, course-requests/
│   ├── verify/search, verify/[trackingNo]/badge.json
│   ├── certificates/[trackingNo]/pdf
│   ├── admin/                            # requests, courses, source, publish, submissions, dead-links, students,
│   │                                     # notices, access
│   ├── cron/video-check                  # nightly video check, started by Vercel Cron
│   └── inngest/
│
├── server/                               # Server-only services
│   ├── auth.ts, auth-guards.ts, admin-guard.ts, request-origin.ts, api-limit.ts, api-skeleton.ts
│   ├── enrollment-service.ts, course-access.ts, workspace.ts, workspace-video.ts, drip-engine.ts
│   ├── quiz-service.ts, gems-service.ts, analytics-service.ts
│   ├── badge-service.ts, certificate-service.ts, cert-pdf-template.tsx, verification.ts
│   ├── course-studio.ts, course-quality.ts, curriculum-engine.ts, drive-link-parser.ts, admin-service.ts
│   ├── youtube-api.ts, youtube-sourcer.ts, video-job.ts, video-status.ts, video-verification.ts, blocked-matches.ts
│   └── ai-router.ts, tou-access.ts, blogs.ts, blog-api.ts, news-aggregator.ts, public-courses.ts, email.ts
│
├── db/
│   ├── index.ts                          # Connection pool and Drizzle client
│   ├── schema/                           # 30 tables, see database_design.md
│   ├── seed.ts, seed-builders.ts         # Loads content/courses into a local database
│   └── baseline.ts, course-review.ts, resync-youtube-links.ts, review-bank.ts and quiz data
│
├── inngest/                              # generate-course, daily-dead-link-audit
└── lib/                                  # Rules and types shared by server and browser: class-parts, course-hours,
                                          # tracks, playback, studio, course-content, assessment-quality, blog,
                                          # site (page titles and share cards), learning-insights, …
```

Code in `src/server/` and `src/db/` runs only on the server. Browser components use the API routes and import shared rules from `src/lib/`.

---

## 4. Scripts and tests

| Command | Script | Purpose |
| --- | --- | --- |
| `npm run validate:content` | `scripts/validate-content.ts` | Checks the course files |
| `npm test` | `tests/*.test.ts` | Unit tests |
| `npm run test:migrations` | `scripts/verify-migrations.ts` | Applies all migrations to a temporary database |
| `npm run test:journey` | `scripts/learner-journey.ts` | Enrollment to certificate, against the built app |
| `npm run test:portal` | `scripts/check-portal.ts` | Signed-in pages in a browser |
| `npm run test:viewports` | `scripts/check-viewports.ts` | Public pages at ten screen widths |
| `npm run test:access` | `scripts/check-access.ts` | Private pages and API routes refuse everyone who isn't allowed in |
| `npm run test:publication` | `scripts/verify-publication.ts` | Publishing rules, with real YouTube checks |
| `npm run db:stage` | `scripts/staging.ts` | Video work in a private local database. See the [migration guide](database_migration_guide.md) |
| `npm run db:quizzes` | `scripts/sync-quizzes.ts` | Copies approved quizzes to the database in `DATABASE_URL`. See the [deployment guide](deployment_guide.md) |
| `npm run db:texts` | `scripts/sync-quizzes.ts --texts` | Copies lesson texts and reading links to the same database |

The other files in `scripts/` belong to `db:stage`: finding videos, checking them, exporting course files and copying them to the live database.
