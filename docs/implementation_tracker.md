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
|Length of all videos|1,269 hours|
|Further reading links|1,330|
|Quizzes|165 (2 approved, 163 drafts, 17 of them with wrong answers)|
|Homework, projects and capstones|560|

Each class has up to eight parts, and every outline point has at least one video. The [video inventory](video_sourcing_report.md) and the [course report](course_quality_report.md) list every lesson.

## What works

|Area|Status|
|---|---|
|Public pages|Homepage, course catalog, course pages, roadmaps, news, blog and certificate search are live. Dark and light theme.|
|Classroom|Video parts, watch progress, notes, bookmarks, reading links, homework and plugins are live. The 9:00 PM schedule, the 3-course limit, Gems and streaks are tested.|
|Quizzes|The quiz itself works: 20 questions, 20 minutes, 90% to pass, 10 minutes cooldown. It opens only with reviewed questions, so all quizzes outside the demo course are closed today.|
|Homework and certificates|Review, revision, approval, badge, certificate, PDF and public verification are tested in the learner journey.|
|Blog|Student and admin articles in separate tabs, likes, comments and moderation are live.|
|Admin|Requests, Course Studio, homework review, broken videos, blog moderation, student figures and notices are in place. Admins can open every course, and they can open one course completely for a chosen person.|
|Professor Tou|Chat and voice work with a learner's own key or with server keys. Each provider still needs a real test on the live site.|
|Hosting|Vercel and Neon. Seven database migrations are applied. See the [deployment guide](deployment_guide.md).|

## Still open

1. **Correct and review the quizzes.** A closed quiz also keeps the next module locked, except for people with full access. First correct the 17 drafts with wrong answer keys (`PL-BI-201`, `PL-LC-201` and `PL-PDM-201`). Then a subject reviewer should solve each quiz and approve it, and the approved quizzes must be copied to the live database. See the [quiz report](quiz_quality_report.md).
2. **Register the sign-in addresses** for Google, GitHub and Facebook. See [environment setup](environment_setup.md).
3. **Verify an email domain** so that the welcome email can be sent.
4. **Add the Inngest keys** so that the nightly video check and course generation run.
5. **Watch the videos.** They were chosen by title, description and outline match, and checked with YouTube. No editor has watched and approved them yet.
6. **Test on real devices:** playback, captions, voice, QR codes on printed certificates and screen readers.

## How the project got here

|Date|Step|
|---|---|
|17 December 2026|Release audit of the first complete version. See the [audit](final_audit_report.md).|
|22 December 2026|Videos for all 665 classes. Classes split into numbered parts.|
|25–26 December 2026|Missing outline points filled, more practice for intermediate learners.|
|26 December 2026|Videos copied to the live database. First deployment. Course cards, blog likes and real course hours. Full access for admins and chosen people.|
