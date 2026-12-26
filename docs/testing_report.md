# Testing report

Updated 27 December 2026. These are the results for the version with rest days and a task after every class, on Windows 11 with Node 24.19.0, npm 11.17.0 and an installed Edge.

## Results

|Command|What it checks|Result|
|---|---|---|
|`npm run validate:content`|The files in `content/courses/`|20 courses, 665 classes, 784 tasks, 2,898 reading links and 165 quizzes, 0 errors|
|`npm run typecheck`|Routes and TypeScript|No errors|
|`npm run lint`|ESLint|No errors or warnings|
|`npm test`|Rules, without a browser|95 passed, 0 failed|
|`npm run build`|Production build|Passed|
|`npm run test:migrations`|All migrations on an old and an empty database|Passed|
|`npm run test:journey`|A learner from enrollment to certificate|Passed|
|`npm run test:access`|Who can open each page and API route|Passed, 4 private pages and 56 API methods|
|`npm run test:portal`|Signed-in pages in Edge|Passed, 8 views at 10 screen widths|
|`npm run test:viewports`|Public pages in Edge|Passed, 11 pages at 10 screen widths|
|`npm run test:publication`|Publishing a course, with real YouTube data|Passed|

GitHub runs the first five on every push to `main` and on every pull request. Run the other six yourself before a release.

## Run the longer checks

```powershell
npm run build                        # The checks below start the built site
npm run test:migrations
npm run test:journey
npm run test:access
$env:PLAYWRIGHT_CHANNEL = "chrome"   # Use the installed Chrome
npm run test:portal
npm run test:viewports
npm run test:publication             # Needs YOUTUBE_API_KEY
```

Each command creates its own temporary PostgreSQL database on your computer and deletes it at the end. None of them uses the database in `DATABASE_URL`, and the site under test can't reach outside services. Only `test:publication` asks YouTube about the demo videos. It makes no searches.

## What the checks cover

**Migrations.** An old database without migration history is adopted once, upgraded twice and compared. Attempts, submissions and certificates get the right enrollment, and unclear old records stay unassigned. A fresh database gets the demo course and 19 drafts, and a second seed changes nothing.

**Learner journey.**

* Visitors can read a roadmap but can't open the classroom. Learners can't use admin routes.
* A course with missing approvals or an old revision can't be published.
* Three enrollments at the same moment fill only the two free places.
* Watch time, resume position, notes, bookmarks, Gems and early unlock work.
* A quiz never sends its answers. 17 of 20 fails with a cooldown, and 18 of 20 passes.
* Homework, a revision, projects and the capstone lead to one badge and one certificate, with PDF and public verification.
* An admin opens more than three courses with nothing locked.
* A person with full access can use later lessons, homework and quizzes at once and still has three free places. Unknown people, admins and unpublished courses are refused. When the access ends, the lessons lock again and the progress stays.

**Private pages and API routes.** The check finds every page and route in `src/app` and asks for each one as a visitor, with a forged and an expired session, as a learner and as an admin.

* Private pages lead to the sign-in page, and only an admin gets the control room.
* Private API methods refuse visitors, admin methods refuse learners, and nobody can read or change another person's notes, quiz attempts or articles. A removed admin role and a closed session count at once.
* A new route counts as private until it's added to the public list, so a forgotten check fails the test.

**Signed-in pages.** Dashboard, analytics, notifications, classroom, control room, the Course Access tab, blog and an article. The check also sends a syllabus request, searches the syllabus on a phone, creates a draft course, gives and removes full access, likes and comments on articles, moderates them, stores an API key for one tab and signs out.

**Public pages.** Homepage, catalog, course, roadmaps, certificate search and certificate, sign-in, both blog feeds and news. The check also covers the phone menu, the way back after sign-in and the redirect of private pages.

**Screen widths.** 320, 360, 375, 390, 414, 768, 1024, 1366, 1440 and 1920 pixels. No page may scroll sideways.

**Unit tests.** Nightly unlock times, rest days and daylight saving, project and quiz locks, optional homework, new titles in a running course, the nightly video check, full access, quiz grading, quiz lists and their copy to a database, Arabic sentences with a blank, playback, tracks, class parts, certificate PDF with a long Bangla name, video selection rules, YouTube quota, news feeds, API key handling and the course files.

## Checked once for this release

* All 20 courses were opened by an admin in a temporary database. No lesson was locked, and both paths of the two-path courses could be chosen.
* The update of the live database was practised on a temporary database filled from a live backup: spelling, quizzes, texts, reading links, one video length and course hours. A second run changed nothing. Then all 165 quizzes were opened and passed on the built site, and a learner's next module opened after the first quiz.
* The same update then ran on the live database. Afterwards all quizzes, texts, reading links, videos and hours matched the prepared content, and no learner record had changed.
* Every page was scanned in the dark and light theme for text that is hard to read. The scan includes running, unanswered and failed quizzes, homework in every state, the phone syllabus, Professor Tou and all tabs of the control room. It found 39 spots with pale text, and they are corrected.
* The update for this version was practised on a temporary database with the course files of the last version and a learner in the middle of three courses. All 1,412 lessons kept their row, no learner record changed, no open lesson closed, and a second run changed nothing. The new site also worked with the old database, which is the moment between the deployment and the update.
* All 1,498 different linked pages were checked. 1,417 open for an automatic visitor. 80 pages of Wikipedia and its sister sites limit such visits, and their own interface confirms that the pages exist. One university page only opens in a real browser.
* All 3,794 videos and spare videos still exist on YouTube and can be embedded.

## Not tested yet

* A complete sign-in with Google, GitHub and Facebook on the live site. The [callback addresses](environment_setup.md) of GitHub and Facebook must be registered first.
* AI chat and voice with real provider keys, the welcome email and the hosted background jobs.
* Whole videos from start to end, real phones and tablets, screen readers and QR codes on paper.
* The homework tasks, step by step, by a person. AI reviewers recalculated the numbers and tested single steps.
* The quiz questions, by a teacher. AI reviewers solved all of them without the answer key. See the [quiz report](quiz_quality_report.md).

A passed check doesn't prove that a video plays in every country, that the design works for everyone or that the course content is right. Copy and focus protection only discourage copying.
