# Deployment guide

Updated 26 December 2026. The site is live at [pl-tutor.vercel.app](https://pl-tutor.vercel.app).

**Every push to `main` publishes the site.** Vercel builds the commit and replaces the live version when the build succeeds. It doesn't wait for the GitHub checks, and it never runs database migrations.

## What runs where

|Part|Service|Notes|
|---|---|---|
|Pages and API|Vercel, connected to this repository|Functions run in `cle1` (`vercel.json`), close to the database|
|Database|Neon PostgreSQL|Connection string in `DATABASE_URL`|
|Settings|Environment variables of the Vercel project|Listed in [environment setup](environment_setup.md). A changed value needs a new deployment|
|Background jobs|Inngest, at `/api/inngest`|Waiting for its two keys|
|Welcome email|Resend|Waiting for a sender address on your own domain|

## Release a change

1. Run the five checks: `npm run validate:content`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.
2. If pages changed, also run the browser checks in the [testing report](testing_report.md).
3. If the change adds a file to `drizzle/`, run `npm run test:migrations` and update the live database first (next section).
4. Push to `main` and wait until the deployment shows **Ready** in Vercel.
5. Open the homepage, `/courses`, one course, one roadmap, `/blog`, `/news`, `/verify` and `/login`, then look for new errors in the Vercel logs.

## Update the live database first

New code that expects a missing table or column breaks live pages, so the order matters.

1. Get the owner's approval.
2. Create a fresh backup: a [Neon branch](https://neon.com/docs/introduction/branching) or a `pg_dump` file. Check that you can read it.
3. Make sure `DATABASE_URL` points to the database you mean.
4. Run `npm run db:migrate`. It applies only the files that database hasn't seen yet.
5. Check the new table or column, then push the code.

Write migrations that the current live code can live with: add tables and nullable columns now, and remove old ones in a later release. A migration that only adds an index may follow after the push. The [migration guide](database_migration_guide.md) has the details.

## Publish course content

The live site reads courses from the database, not from `content/courses/`. A push alone doesn't change a live course.

* Edit a draft in **Course Studio** (`/admin`) and publish it there, or
* prepare videos in the local staging database and copy them:

```powershell
npm run db:stage -- promote --dry-run   # Compares only, writes nothing
npm run db:stage -- promote --apply     # Copies to the database in DATABASE_URL
```

`promote` copies videos, their review data and reading links into existing courses and corrects the hours of each course. All of it happens in one step: an error leaves the database as it was. It also adds every staging course that the database doesn't have yet. Staging courses are drafts, so add `--publish` with course codes to show them to learners. It doesn't change titles, outlines or quizzes of existing courses. Take a backup first.

Two commands copy from the course files instead of staging:

```powershell
npm run db:quizzes                      # Compares only, writes nothing
npm run db:quizzes -- --apply           # Copies to the database in DATABASE_URL
npm run db:quizzes -- --apply PL-DA-101 # Only this course
npm run db:texts                        # The same three forms work for the lesson texts
```

* `db:quizzes` replaces question banks, adds missing quizzes, projects and modules, and puts every lesson in the order of the course file. A course with a draft quiz, or with a lesson that the course file doesn't know, is skipped.
* `db:texts` copies outlines, insights, instructions, homework texts, planned minutes and reading links of lessons that the database already has. It overwrites changes that were made in Course Studio.

Both delete nothing and keep videos and learner progress. They find a lesson by its title, so rename a lesson in the database before you rename it in the file.

## Go back to an older version

* **Code:** use [Instant Rollback](https://vercel.com/docs/instant-rollback) in Vercel. After a rollback, new pushes don't go live until you promote a deployment again. You can also revert the commit and push.
* **Database:** leave added tables and columns in place, because older code ignores them. If data was damaged, restore the backup into a separate database, compare it, and only then switch `DATABASE_URL`. Keep enrollments and certificates.

## Still open

1. **Quizzes:** on the live site only the demo course has a quiz that opens. A closed quiz keeps the next module locked. The other 163 are checked, but they wait for an approval and for the copy to the live database. See the [quiz report](quiz_quality_report.md).
2. **Reading links and corrected texts:** they are in the course files and wait for `npm run db:texts -- --apply` on the live database. Until then the classroom shows no reading links.
3. **Migration `0007`:** two indexes for speed. The site works without them.
4. **Sign-in:** the callback addresses in [environment setup](environment_setup.md) must be registered with GitHub and Facebook. Google accepts its address.
5. **Email:** Resend needs a verified sender domain. Then set `EMAIL_FROM`.
6. **Jobs:** set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` and register `/api/inngest` ([Inngest on Vercel](https://www.inngest.com/docs/deploy/vercel)). Until then the nightly video check doesn't run, and generating a course from a request answers with an error.
7. **Videos:** no editor has approved the selected videos yet.

## Limits to know

* The video search in Course Studio handles one lesson per call, for up to 60 seconds. An interrupted run can be resumed.
* The live site makes no YouTube searches (`YOUTUBE_SEARCH_BUDGET=0`). Checking known videos still uses the daily quota.
* Never put tokens, learner messages or personal data in logs, issues or commits.
