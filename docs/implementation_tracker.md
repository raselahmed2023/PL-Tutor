# PL Academy implementation tracker

Updated 17 December 2026. The inspected baseline was merged PR #3 at 85fc00d. Its 23412ad ancestor is present on main. Work committed in 048955b and 10c15ee was preserved. The repository uses the existing App Router application and the checked-in product specifications.

|Phase|Status|Evidence and remaining work|
|---|---|---|
|0 · Inspection|Verified|Inspected the configured catalog, source tree, Next guides, branch history and migration baseline. The original database has 17 published legacy courses and no drafts.|
|1 · Workspace and enrollment|Verified locally|The course URL serves public details and the authenticated workspace. Local tests cover concurrent enrollment, three slots, soft cancel, re-enrollment isolation, navigation, track gates and restored selections. Live OAuth redirects remain a provider check.|
|2 · YouTube|Staging pipeline tested, catalog review pending|The 15-session pilot used zero YouTube search calls. The clone now has 25 of 631 sessions with proposed playlists, 47 distinct primary IDs and 22 backup suggestions. 606 sessions still lack a selection. See the [lesson inventory](video_sourcing_report.md).|
|3 · Player|Implemented, live browser review pending|The IFrame API, chapters, bookmarks, notes, retry, fallback filtering, reporting and resume are integrated. Tests use playback events and offline failure states. Verify actual playback, captions, seek, volume, regional restrictions and fullscreen on devices.|
|4 · Quizzes|Draft content prepared|The local clone has 148 checkpoints in 148 modules. 147 require review and one original demo bank needs updating. The fresh demo contains two SQL fixtures. See [quiz quality](quiz_quality_report.md).|
|5 · Submissions|Verified locally, editorial review pending|All 513 original rubrics and two additional draft projects pass the structural 100-point check. Library import reconciliation and gallery wayfinding now fill the missing project gates. Local tests cover feedback, revision, resubmission, approval, badge and capstone. A reviewer must check instructions and evidence for each subject.|
|6 · Administration|Implemented, partial workflow coverage|Role-gated Studio supports drafts, curriculum and assessment changes, video operations, revision previews and grading. A browser test creates a draft, module and class and checks that the unfinished course stays hidden. Verify all manual editing and replacement actions against an authorized sandbox.|
|7 · Publication|Verified on an isolated demo|The rehearsal checked stale edits, explicit approval, revalidation with live YouTube metadata, publication and unpublishing. No staged or live course was published. The rollout still needs subject review and authorized approval.|
|8 · Professor Tou|Application integration tested with fixtures|Lesson context, protected quiz checks, temporary provider keys, chat, voice controls and unconfigured errors are wired. Each live provider and microphone flow needs separate approval and testing.|
|9 · Dashboard and rewards|Verified locally|Enrollment history, resume, analytics, heatmap, local 21:00 unlock, DST dates and +10, +25 and −20 transactions are covered by unit or journey tests.|
|10 · Feeds and notifications|Verified locally with fixtures|Separate news, admin and student routes, article details, edits, comments, moderation, RSS deduplication and learner alerts are covered. Live RSS availability and email delivery remain external checks.|
|11 · Credentials|Verified locally|The learner journey issues a single certificate after approval and checks a badge, PDF, tracking page and API. Font and long mixed-script name tests pass. A physical QR scan on the release domain is pending.|
|12 · Responsive UI|Browser-tested|Ten widths from 320 to 1920 px. Automated checks cover route availability, horizontal overflow and selected keyboard actions. A visual and assistive-technology review remains.|
|13 · Data and performance|Migration rehearsed|The disposable PostgreSQL upgrade, legacy adoption, ambiguous histories and repeated seeds passed. The configured database is unchanged. Hosted load and pool tuning are pending.|
|14 · Application safeguards|Checked locally|Server ownership, admin and origin checks, URL validation, rate limiting, temporary credentials, clipboard exceptions and dependency audit. Browser deterrents cannot prevent every capture.|
|15 · Verification|See [test evidence](testing_report.md)|Checks use isolated PostgreSQL and Chrome. External providers remain outside the automated suite.|
|16 · Release preparation|Documented, held|Environment, backups, cloud limits, queue registration, monitoring and rollback are in the [deployment guide](deployment_guide.md). Production rollout requires authorization.|
|17 · Handoff|Documented|[Final audit and file inventory](final_audit_report.md), environment template and run commands. PR #3 was merged and closed. There is no open PR from main to update.|

## Order of remaining work

1. Review the original active course and learner continuity before migrating or enforcing the new assessment gates. Rehearse on a full restored copy.
2. Resume the existing draft queue within the Google project quota, then check the unresolved languages, subject fit, chapter timing, backup quality and player behavior.
3. Approve corrected assessments in Studio only after subject review. Resolve the [per-lesson findings](course_quality_report.md) and recheck the final revision.
4. Complete authorized provider and deployment smoke tests in an isolated preview before any production decision.
