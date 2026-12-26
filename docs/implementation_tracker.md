# Project status

Updated 26 December 2026.

PL Academy is live at [pl-tutor.vercel.app](https://pl-tutor.vercel.app) with 20 published courses. Every class has videos and every module has an open quiz. The largest open point is a review by people: no teacher has read the quiz questions, and no editor has watched the videos.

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
|Quizzes|165|
|Homework, projects and capstones|560|

Each class has up to eight parts, and every outline point has at least one video. The [video inventory](video_sourcing_report.md) and the [course report](course_quality_report.md) list every lesson.

## What works

|Area|Status|
|---|---|
|Public pages|Homepage, course catalog, course pages, roadmaps, news, blog and certificate search are live. Dark and light theme.|
|Classroom|Video parts, watch progress, notes, bookmarks, reading links, homework and plugins are live. The 9:00 PM schedule, the 3-course limit, Gems and streaks are tested.|
|Quizzes|Every module has an open quiz: 20 questions, 20 minutes, 90% to pass, 10 minutes cooldown. A passed quiz opens the next module. AI reviewers checked the questions.|
|Homework and certificates|Review, revision, approval, badge, certificate, PDF and public verification are tested in the learner journey.|
|Blog|Student and admin articles in separate tabs, likes, comments and moderation are live.|
|Admin|Requests, Course Studio, homework review, broken videos, blog moderation, student figures and notices are in place. Admins can open every course, and they can open one course completely for a chosen person.|
|Professor Tou|Chat and voice work with a learner's own key or with server keys. Each provider still needs a real test on the live site.|
|Hosting|Vercel and Neon. All database migrations, up to `0007`, are applied. See the [deployment guide](deployment_guide.md).|

## Still open

1. **Let a teacher read the quiz questions.** AI reviewers solved all of them without the answer key and agreed with it. That finds wrong keys, but not whether a quiz is too easy or too hard. See the [quiz report](quiz_quality_report.md).
2. **Register the sign-in addresses** for GitHub and Facebook. Google accepts its address. See [environment setup](environment_setup.md).
3. **Verify an email domain** so that the welcome email can be sent.
4. **Add the Inngest keys** so that the nightly video check and course generation run.
5. **Watch the videos.** They were chosen by title, description and outline match, and checked with YouTube. No editor has watched and approved them yet.
6. **Decide about the open quiz files.** The answers of all quizzes can be read in this public repository. A private repository would hide them.
7. **Test on real devices:** playback, captions, voice, QR codes on printed certificates and screen readers.

## How the project got here

|Date|Step|
|---|---|
|17 December 2026|Release audit of the first complete version. See the [audit](final_audit_report.md).|
|22 December 2026|Videos for all 665 classes. Classes split into numbered parts.|
|25–26 December 2026|Missing outline points filled, more practice for intermediate learners.|
|26 December 2026|Videos copied to the live database. First deployment. Course cards, blog likes and real course hours. Full access for admins and chosen people. All quiz answers corrected and checked, then all quizzes, corrected lesson texts and reading links copied to the live database.|
