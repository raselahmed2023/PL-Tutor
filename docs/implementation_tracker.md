# Project status

Updated 26 December 2026.

PL Academy is live at [pl-tutor.vercel.app](https://pl-tutor.vercel.app) with 20 published courses. Every class has videos. The largest open point is the quizzes: only the demo course has one that opens.

## Catalog

|Content|Count|
|---|---:|
|Courses|20|
|Missions|95|
|Modules|165|
|Classes and conceptual sessions|665|
|Video parts|3,569|
|Length of all videos|1,268 hours|
|Further reading links|1,330|
|Quizzes|165 (2 approved, 163 checked drafts)|
|Homework, projects and capstones|560|

Each class has up to eight parts, and every outline point has at least one video. The [video inventory](video_sourcing_report.md) and the [course report](course_quality_report.md) list every lesson.

## What works

|Area|Status|
|---|---|
|Public pages|Homepage, course catalog, course pages, roadmaps, news, blog and certificate search are live. Dark and light theme.|
|Classroom|Video parts, watch progress, notes, bookmarks, homework and plugins are live. Reading links are ready but not in the live database yet. The 9:00 PM schedule, the 3-course limit, Gems and streaks are tested.|
|Quizzes|The quiz itself works: 20 questions, 20 minutes, 90% to pass, 10 minutes cooldown. It opens only with approved questions, so all quizzes outside the demo course are closed today.|
|Homework and certificates|Review, revision, approval, badge, certificate, PDF and public verification are tested in the learner journey.|
|Blog|Student and admin articles in separate tabs, likes, comments and moderation are live.|
|Admin|Requests, Course Studio, homework review, broken videos, blog moderation, student figures and notices are in place. Admins can open every course, and they can open one course completely for a chosen person.|
|Professor Tou|Chat and voice work with a learner's own key or with server keys. Each provider still needs a real test on the live site.|
|Hosting|Vercel and Neon. The database migrations up to `0006` are applied. See the [deployment guide](deployment_guide.md).|

## Still open

1. **Approve the quizzes and copy them to the live database.** A closed quiz also keeps the next module locked, except for people with full access. All answer keys are corrected and checked, but no teacher has approved the questions. See the [quiz report](quiz_quality_report.md).
2. **Copy the reading links and the corrected lesson texts** to the live database, and add the two indexes of migration `0007`. The [deployment guide](deployment_guide.md) has the commands.
3. **Register the sign-in addresses** for GitHub and Facebook. Google accepts its address. See [environment setup](environment_setup.md).
4. **Verify an email domain** so that the welcome email can be sent.
5. **Add the Inngest keys** so that the nightly video check and course generation run.
6. **Watch the videos.** They were chosen by title, description and outline match, and checked with YouTube. No editor has watched and approved them yet.
7. **Decide about the open quiz files.** The answers of all prepared quizzes can be read in this public repository. A private repository would hide them.
8. **Test on real devices:** playback, captions, voice, QR codes on printed certificates and screen readers.

## How the project got here

|Date|Step|
|---|---|
|17 December 2026|Release audit of the first complete version. See the [audit](final_audit_report.md).|
|22 December 2026|Videos for all 665 classes. Classes split into numbered parts.|
|25–26 December 2026|Missing outline points filled, more practice for intermediate learners.|
|26 December 2026|Videos copied to the live database. First deployment. Course cards, blog likes and real course hours. Full access for admins and chosen people. All quiz answers corrected and checked.|
