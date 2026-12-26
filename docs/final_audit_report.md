# PL Academy release audit

> **Older report.** It describes the project on 17 December 2026, before the videos were added and before the first deployment. The current state is in the [project status](implementation_tracker.md).

17 December 2026 · existing main branch · PR #3 included

**Hold the production rollout.** The application builds locally and its main learner journey works on isolated data. The published catalog still contains legacy content. No changes were made to the configured database, and no production deployment was requested or performed.

## Evidence and changes

|Area|Findings and disposition|
|---|---|
|Catalog|A read-only snapshot found 17 published courses, 86 missions, 147 modules, 1,286 items, 631 video sessions, 124 quizzes and 513 assignments and projects. No fresh drafts were present. The catalog-only backup is private and outside Git.|
|Media inventory|All 631 original sessions have a placement. Across 1,081 placements there were just 17 primary IDs. With backup IDs the union is 33. All 33 passed the public and embeddable API check. The latest report flags 208 placements with unconfirmed audio, 107 sessions with duration or count problems and 1,079 placements with weak topic evidence. These are review signals. They cannot establish teaching quality.|
|Sourcing|The initial search used all 100 daily requests. The new staging workflow uses curated playlists, optional web search and local discovery. The 15-session pilot checked 1,093 IDs in 29 official video requests with zero YouTube search calls. The [inventory](video_sourcing_report.md) shows source evidence, time ranges and unresolved lessons.|
|Draft results|25 of 631 sessions have proposed playlists with 47 unique primary videos and 22 backup suggestions. Of 606 unfilled sessions, 40 require review or targeted retry and 566 remain pending. The next scan can process 596 sessions. Nine pilot reviews and one editorial reference are protected from a normal resume. Nothing was approved for release.|
|Quizzes|123 banks repeated a prompt and 24 modules lacked a checkpoint. The local clone has 148 modules after separating a midterm from a final. There are 147 unapproved banks and one preserved legacy SQL bank. The fresh local seed supplies 146 draft and two demo banks, each with 20 questions. See [quiz evidence](quiz_quality_report.md).|
|Projects|The two missing module projects now have a concrete brief, artifact requirements and 100-point criteria. The local draft copies contain 515 assignments and projects, with 515 structurally valid rubrics. The last n8n lesson now precedes its quiz. Subject review is outstanding.|
|Learner workflow|Re-enrollment isolates historical activity. Concurrent slot enforcement, saved playback, restored lessons, approvals, rewards, analytics, early access, certificate issuance, badge output and public verification were exercised with a local fixture.|
|Course Studio|Draft-only editing, server role checks, safe reorder, current-revision checks, live metadata validation, audio and regional checks and catalog-wide duplicate protection are in place. The opt-in demo test reverified both lectures with YouTube before publishing only to a disposable database.|
|Portal and public UI|Tests cover the hidden dashboard entry, OAuth return URLs, separate feeds, moderation, profile credentials, a narrow workspace, heatmap keyboard controls and the certificate lookup. The anti-copy guard has explicit exceptions. Browser capture restrictions are best-effort.|
|Infrastructure|Versioned Drizzle migrations, connection controls, quota accounting, cache expiry and resumable jobs are included. Dependency resolution was updated and audited. Environment configuration and operator procedures are documented.|

## Rollout risks

1. **Legacy learner access.** The server rejects repeated or draft questions and the certificate rules check required module gates. Shipping those checks against the old catalog can strand a learner. Rehearse on a restored copy, check the existing enrollment and arrange an approved course-by-course transition before exposing the new build.
2. **Course readiness.** No draft satisfies every publication requirement. The [course report](course_quality_report.md) lists individual issues. Verify the language of instruction separately from the target language, watch the chosen chapters, judge clarity and topic coverage, and confirm the quiz keys and distractors with subject reviewers. No approved material should be overwritten by an automatic job.
3. **Media and API coverage.** The [migration guide](database_migration_guide.md) explains how to resume with YouTube search disabled. Official metadata calls still consume quota. Provider availability and strict matching determine how many lessons receive proposals. Regional player behavior still requires real-device testing.
4. **External integration.** The inspected local environment lacks `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`. Configure them in the target secret store before testing hosted jobs. Core settings, OAuth pairs, mail settings and the YouTube key were present locally. Presence alone does not establish validity. Provider-specific AI, microphone and voice trials, real OAuth registration, hosted email and Inngest delivery, live feeds, production load, device QR scans and accessibility review remain separate checks. No external AI call or real email was sent during this work.
5. **Database and hosting.** Use a full verified restore point before adopting the legacy schema. The private curriculum export is insufficient for disaster recovery. Verify the real hosting plan and monitor background step timeouts, client playback errors and pool saturation.

## Operator references

- [Phase tracker](implementation_tracker.md) and [test results](testing_report.md)
- [Environment variables](environment_setup.md) and [database procedures](database_migration_guide.md)
- [Deployment checks and rollback](deployment_guide.md)
- [Run and preview commands](../README.md)

## File inventory

Changes are listed against the merged PR #3 baseline at 85fc00d, including the preserved work in 048955b and 10c15ee. The inventory is based on the final repository diff. It excludes local build output, secret environment files, databases and private backups.

### Added files (85)

- `docs/course_quality_report.md`
- `docs/database_migration_guide.md`
- `docs/deployment_guide.md`
- `docs/environment_setup.md`
- `docs/final_audit_report.md`
- `docs/implementation_tracker.md`
- `docs/quiz_quality_report.md`
- `docs/testing_report.md`
- `docs/video_sourcing_report.md`
- `drizzle/0000_baseline.sql`
- `drizzle/0001_academy.sql`
- `drizzle/meta/0000_snapshot.json`
- `drizzle/meta/0001_snapshot.json`
- `drizzle/meta/_journal.json`
- `public/audio/tou-pcm.js`
- `scripts/academic-proposals.json`
- `scripts/academic-videos.ts`
- `scripts/catalog-report.ts`
- `scripts/check-portal.ts`
- `scripts/check-viewports.ts`
- `scripts/complete-checkpoints.ts`
- `scripts/course-playlists.json`
- `scripts/discovery.ts`
- `scripts/fixture-server.ts`
- `scripts/learner-journey.ts`
- `scripts/local-postgres.ts`
- `scripts/recheck-catalog.ts`
- `scripts/source-videos.ts`
- `scripts/stage-checkpoints.ts`
- `scripts/staging.ts`
- `scripts/verify-migrations.ts`
- `scripts/verify-publication.ts`
- `scripts/video-waterfall.ts`
- `src/app/(portal)/notifications/page.tsx`
- `src/app/(public)/roadmap/page.tsx`
- `src/app/api/admin/courses/[id]/route.ts`
- `src/app/api/admin/courses/[id]/source/route.ts`
- `src/app/api/items/[id]/report/route.ts`
- `src/app/error.tsx`
- `src/app/icon.svg`
- `src/app/loading.tsx`
- `src/app/robots.ts`
- `src/app/sitemap.ts`
- `src/components/admin/CourseStudio.tsx`
- `src/components/admin/StudioAssessments.tsx`
- `src/components/admin/StudioFields.tsx`
- `src/components/admin/StudioVideos.tsx`
- `src/components/blog/Pagination.tsx`
- `src/components/layout/CompleteEnrollment.tsx`
- `src/components/layout/PortalNavigation.tsx`
- `src/components/plugins/LeetCodePractice.tsx`
- `src/components/tou/ProfessorTou.tsx`
- `src/components/tou/live-voice.ts`
- `src/components/tou/tou.module.css`
- `src/components/workspace/YouTubeClassPlayer.tsx`
- `src/db/baseline.ts`
- `src/db/defensive-checkpoints.json`
- `src/db/demo-questions.ts`
- `src/db/elective-checkpoints.json`
- `src/db/fde-checkpoints.json`
- `src/db/project-briefs.ts`
- `src/db/review-cases.json`
- `src/db/review-problems.json`
- `src/db/schema/limits.ts`
- `src/db/studio-checkpoint.json`
- `src/lib/assessment-quality.ts`
- `src/lib/pagination.ts`
- `src/lib/playback.ts`
- `src/lib/return-to.ts`
- `src/lib/site.ts`
- `src/lib/studio.ts`
- `src/server/api-limit.ts`
- `src/server/course-studio.ts`
- `src/server/request-origin.ts`
- `src/server/tou-access.ts`
- `src/server/video-job.ts`
- `src/server/video-verification.ts`
- `src/server/workspace-video.ts`
- `src/server/youtube-api.ts`
- `tests/course-review.test.ts`
- `tests/learning.test.ts`
- `tests/portal.test.ts`
- `tests/quiz-content.test.ts`
- `tests/video-approval.test.ts`
- `tests/youtube.test.ts`

### Modified files (106)

- `.env.example`
- `.gitignore`
- `README.md`
- `next.config.ts`
- `package-lock.json`
- `package.json`
- `src/app/(auth)/login/page.tsx`
- `src/app/(portal)/dashboard/page.tsx`
- `src/app/(portal)/layout.tsx`
- `src/app/(public)/blog/[slug]/page.tsx`
- `src/app/(public)/blog/admin/page.tsx`
- `src/app/(public)/blog/page.tsx`
- `src/app/(public)/blog/student/page.tsx`
- `src/app/(public)/layout.tsx`
- `src/app/(public)/news/page.tsx`
- `src/app/(public)/page.tsx`
- `src/app/(public)/public.css`
- `src/app/(public)/verify/verify.module.css`
- `src/app/api/admin/courses/[id]/publish/route.ts`
- `src/app/api/admin/courses/route.ts`
- `src/app/api/admin/dead-links/route.ts`
- `src/app/api/admin/requests/[id]/generate/route.ts`
- `src/app/api/assignments/[id]/submit/route.ts`
- `src/app/api/blogs/[slug]/comments/route.ts`
- `src/app/api/blogs/[slug]/route.ts`
- `src/app/api/blogs/route.ts`
- `src/app/api/course-requests/route.ts`
- `src/app/api/courses/[slug]/track/route.ts`
- `src/app/api/gems/redeem-early-access/route.ts`
- `src/app/api/items/[id]/bookmark/route.ts`
- `src/app/api/items/[id]/notes/route.ts`
- `src/app/api/items/[id]/progress/route.ts`
- `src/app/api/me/timezone/route.ts`
- `src/app/api/news/route.ts`
- `src/app/api/plugins/leetcode/verify/route.ts`
- `src/app/api/quizzes/[id]/start/route.ts`
- `src/app/api/quizzes/attempts/[id]/submit/route.ts`
- `src/app/api/quizzes/attempts/[id]/terminate/route.ts`
- `src/app/api/tou/chat/route.ts`
- `src/app/api/tou/voice/token/route.ts`
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/components/admin/BlogModerationTab.tsx`
- `src/components/admin/DeadLinksTab.tsx`
- `src/components/admin/RequestsStudioTab.tsx`
- `src/components/admin/admin.module.css`
- `src/components/analytics/AnalyticsDashboard.tsx`
- `src/components/analytics/CompletionHeatmap.tsx`
- `src/components/analytics/analytics.module.css`
- `src/components/analytics/types.ts`
- `src/components/blog/BlogFeed.tsx`
- `src/components/blog/BlogForms.tsx`
- `src/components/blog/DailyNewsWire.tsx`
- `src/components/courses/EnrollButton.tsx`
- `src/components/dashboard/DashboardClient.tsx`
- `src/components/layout/GlobalIntegrityGuard.tsx`
- `src/components/layout/PublicNavbar.tsx`
- `src/components/workspace/InlineQuizStage.tsx`
- `src/components/workspace/InlineStageRenderer.tsx`
- `src/components/workspace/LearningWorkspace.tsx`
- `src/components/workspace/RightSyllabusRail.tsx`
- `src/components/workspace/types.ts`
- `src/components/workspace/workspace.module.css`
- `src/db/course-review.ts`
- `src/db/index.ts`
- `src/db/resync-youtube-links.ts`
- `src/db/review-bank.ts`
- `src/db/review-cards.json`
- `src/db/schema/assessments.ts`
- `src/db/schema/blogs.ts`
- `src/db/schema/courses.ts`
- `src/db/schema/credentials.ts`
- `src/db/schema/index.ts`
- `src/db/schema/pacing.ts`
- `src/db/seed.ts`
- `src/hooks/useByokConfig.ts`
- `src/hooks/useGlobalIntegrity.ts`
- `src/hooks/useTouEphemeralChat.ts`
- `src/inngest/daily-dead-link-audit.ts`
- `src/inngest/generate-course.ts`
- `src/lib/auth-client.ts`
- `src/lib/blog.ts`
- `src/lib/curriculum.ts`
- `src/proxy.ts`
- `src/server/admin-service.ts`
- `src/server/ai-router.ts`
- `src/server/analytics-service.ts`
- `src/server/api-skeleton.ts`
- `src/server/auth-guards.ts`
- `src/server/auth.ts`
- `src/server/blog-api.ts`
- `src/server/blogs.ts`
- `src/server/cert-pdf-template.tsx`
- `src/server/certificate-service.ts`
- `src/server/course-quality.ts`
- `src/server/curriculum-engine.ts`
- `src/server/drip-engine.ts`
- `src/server/drive-link-parser.ts`
- `src/server/enrollment-service.ts`
- `src/server/gems-service.ts`
- `src/server/news-aggregator.ts`
- `src/server/quiz-service.ts`
- `src/server/verification.ts`
- `src/server/workspace.ts`
- `src/server/youtube-sourcer.ts`
- `tests/quality.test.ts`
