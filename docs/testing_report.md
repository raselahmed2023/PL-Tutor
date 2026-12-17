# PL Academy verification

Local Windows runs on December 15–17, 2026, with Node 24.19.0, npm 11.17.0, the locked Next.js version and installed Chrome. Automated write tests use disposable loopback PostgreSQL clusters. The persistent sourcing clone is separate from these test clusters.

## Commands and results

|Command|Result and scope|
|---|---|
|`npm install`|Passed with the committed resolution overrides.|
|`npm audit`|Reported zero known dependency vulnerabilities during this run. This is a point-in-time dependency check.|
|`npm run db:generate`|Drizzle recognized 28 tables and reported no schema changes.|
|`npm run db:baseline`|The configured legacy schema passed the inspection of columns, indexes, sequence and journal state. No adoption was performed there.|
|`npm run typecheck`|Next route generation and TypeScript completed without errors.|
|`npm run lint`|ESLint completed without suppressions added for this task.|
|`npm test`|45 passed, 0 failed, 0 skipped.|
|`npm run db:stage -- source --course=cs-foundation-c-cpp-dsa --limit=15`|The staging pilot verified 1,093 unique IDs in 29 official video requests, made zero search requests and proposed 21 videos across six sessions. Nine sessions require review.|
|`npm run test:migrations`|Passed baseline adoption, repeat migration, backfill, learner history, keys, fresh seed, optional drafts and repeated seed preservation on a temporary cluster.|
|`npm run build`|Next.js production build passed, including 34 static generation steps. The PDF route trace included the Bengali font.|
|`npm run test:journey`|Passed against the locally built app, using signed fixture sessions and PostgreSQL.|
|`npm run test:viewports`|110 public route-width checks and navigation checks passed.|
|`npm run test:portal`|70 authenticated route-width checks passed, including the enrollment workspace and admin area.|
|`npm run test:publication`|Passed the isolated demo rehearsal with live YouTube Data API metadata, incomplete draft rejection, two video approvals, explicit review, stale revision protection, publishing and unpublishing. This opt-in command requires a YouTube key and is separate from the offline suite.|

Use `$env:PLAYWRIGHT_CHANNEL = "chrome"` before the two browser commands when using installed Chrome. The [README](../README.md) contains the complete command sequence. Run the production build before browser and journey checks. Do not share their ports with other servers.

## What the tests exercise

- The migration test creates a separate old-schema database, records its original baseline, verifies repeated adoption is refused, applies migrations twice and checks unambiguous and ambiguous historical records. The local seed has one demo by default and 16 more unpublished courses with 146 draft banks when explicitly requested. Every seeded module has exactly one checkpoint.
- The learner journey reads the public roadmap, rejects guest workspace access and learner administration, rejects unreviewed publication and stale changes, races three enrollment attempts against two free slots and confirms the three-course limit. It verifies idempotent enrollment, cancellation, a distinct new enrollment and isolation from old playback, attempts and cooldowns.
- The journey sends timed playback start and pause events, checks the saved video position and watch-time delta, rejects completion on open, saves a timestamped note and bookmark, and confirms a single 10-Gem award. It checks a 20-minute quiz with no answer key in the public payload, 17/20 failure, cooldown, 18/20 pass, a single 25-Gem award and a 20-Gem early unlock. It tests revision requests, resubmission, project and capstone approval, badge, duplicate issuance protection, public HTML and JSON verification, PDF output, analytics and slot release.
- These tests advance dates and cooldowns in the fixture only. They exercise the event protocol without streaming an entire class. A second test renders a long Bengali name and mixed-script course title into a single-page PDF with a QR image and embedded font.
- Unit cases cover Pacific quota boundaries, daily HTTP 429 responses, lookup batching, concurrent request coalescing, unavailable embeds, metadata conflicts, intentional segment reuse, language pools, server-side option remapping, quiz timeout, regional restrictions and course review on one database client. Other tests cover local 21:00 unlocks, DST dates, track prerequisites, homework order, BYOK selection, chat redaction, voice PCM conversion, RSS deduplication, article separation and trusted origins.

## Chrome coverage

The tested widths were 320, 360, 375, 390, 414, 768, 1024, 1366, 1440 and 1920 pixels. The public checks cover home, catalog, course details, roadmap index and detail, certificate search and detail, sign-in, both article feeds and news. The authenticated checks cover the dashboard, analytics, notifications, classroom, admin, student feed and an article.

Additional interactions cover login return URLs, browser back, mobile navigation, protected redirects, cancellation dialog Escape, keyboard heatmap navigation, a syllabus request and alert, the unconfigured mentor state, admin draft creation, curriculum editing and a blocked publish button. They also cover article creation and edits, comments, moderation, share links, temporary BYOK storage and logout. Browser and fixture server network calls to outside services are blocked in these suites.

The 1920-to-320 resize exposed an intermittent 39-pixel header overflow under reduced motion. The previous global rule gave every CSS property a short transition, leaving the desktop 48-pixel gap active after the menu switched to mobile. The updated rule removes transition duration and delay for reduced motion. The portal checks now capture offending elements on the same frame, exercise the blocked player state, search inside the mobile syllabus and check keyboard dismissal from its close button.

## External checks and limits

The configured database was read for inventory and inspection. The original YouTube searches used the staging budget. The new staging pilot used cached discovery after live dry runs populated 11 playlists and 30 local queries. Serper and Tavily had no configured keys and were tested with HTTP fixtures. The optional yt-dlp binary was absent. The pilot preserved all 26 earlier video rows and changed only sourcing metadata on the 15 targeted lessons, alongside the 21 new video rows. A subsequent one-lesson dry run skipped the seven filled lessons and nine completed reviews in the course and resumed at dynamic programming. See the [inventory](video_sourcing_report.md) for quota, selection and unresolved sessions. No existing live course was unpublished, edited or replaced.

No production deployment, real OAuth consent, external AI chat, voice session, microphone capture, welcome delivery, hosted Inngest job, live RSS reliability test or device QR scan was performed. Browser checks measure overflow, selected states and interactions. They do not establish pixel-perfect layout, accessibility conformance, media availability in all regions, subject correctness or production capacity. The anti-copy and focus controls are browser deterrents.
