# Database migration and draft staging

Updated 26 December 2026. The live database has the migrations up to `0006`. The last one only adds two indexes, and the code works without it.

|File|What it adds|
|---|---|
|`0000_baseline`|The original tables|
|`0001_academy`|Playback, saved lesson, reports, YouTube cache and usage, request limits, links to an enrollment|
|`0002_tiresome_red_shift`|Product Management and Product Design tracks|
|`0003_steep_stepford_cuckoos`|Notices for learners|
|`0004_powerful_gateway`|Reading links per lesson|
|`0005_blog_likes`|Likes on blog articles|
|`0006_course_access`|Full access to one course for one person|
|`0007_learner_indexes`|Faster search for a learner's notes and running quizzes|

## Add a migration

1. Change the schema in `src/db/schema/` and run `npm run db:generate -- --name=short_name`.
2. Read the generated SQL. Prefer new tables and nullable columns, because the live code keeps running while the migration is applied.
3. Run `npm run test:migrations`. It upgrades an old and an empty database in a temporary local cluster.
4. Update the live database before the code is pushed. The [deployment guide](deployment_guide.md) has the steps.

## Choose the database path first

A catalog export from `db:stage -- backup` excludes identities, enrollments and all learner progress, so it cannot restore a service.

Before a shared upgrade, take a provider snapshot or full PostgreSQL backup, verify a restore on a separate database and record the recovery point. Pause writes and background jobs while applying the tested upgrade. Keep the database URL in protected configuration.

### Empty database

```powershell
npm run db:migrate
```

On a fresh **local development** database only, create the small published demo and optionally the other 19 courses as unpublished drafts.

```powershell
npm run db:seed
npm run db:seed -- --drafts
```

The seed checks for loopback and refuses production mode. Existing course codes are skipped. Use the editor to modify an existing draft. Do not seed a hosted environment.

### Existing database with no Drizzle migration journal

Compare the schema, constraints, defaults, indexes and student code sequence with `drizzle/0000_baseline.sql` in the restored copy. The inspection checks required column names, types, nullability, named indexes, sequence and absence of journal/upgrade markers. It cannot establish identical constraint expressions or default values.

```powershell
npm run db:baseline
```

Stop on a mismatch. Reconcile the history before continuing. After verifying the restore and getting authorization for the target, the next two commands record the existing baseline and run pending changes.

```powershell
npm run db:baseline -- --apply
npm run db:migrate
```

The adoption command inserts the first migration hash and timestamp into the journal exactly once. It does not execute the original table creation statements. For a database with the matching Drizzle history already recorded, skip adoption and run only `npm run db:migrate`. Never use `drizzle-kit push`, a reset or an edited journal to work around a failed check.

## Validate the upgrade

`0001_academy.sql` adds playback, active lesson, completion time, editorial metadata, enrollment foreign keys, report, quota, cache and request-limit tables and indexes. It links historical attempts, submissions and certificates only where the enrollment can be identified unambiguously. Old completion times use the previous update timestamp. Review unlinked rows separately. Never infer the latest enrollment just from a user and course.

```sql
SELECT count(*) AS unlinked_attempts FROM quiz_attempts WHERE enrollment_id IS NULL;
SELECT count(*) AS unlinked_work FROM assignment_submissions WHERE enrollment_id IS NULL;
SELECT count(*) AS unlinked_certificates FROM certificates WHERE enrollment_id IS NULL;
SELECT count(*) AS missing_completion_dates FROM item_progress
WHERE is_completed AND completed_at IS NULL;
```

Compare row counts, issued tracking numbers, awards and learner access with the backup. Run `npm run test:migrations` for a disposable PostgreSQL rehearsal. Run the journey tests after the application build. If the shared upgrade fails, keep writes paused, retain the failed state for analysis and restore the verified database backup into a separate target. Check counts and application compatibility before switching connections back. Avoid destructive reverse SQL.

## Isolated video and checkpoint staging

The staging wrapper uses a private local cluster on 127.0.0.1 port 55438. Files live under `%LOCALAPPDATA%\PL-Academy\staging` on Windows or the home directory fallback. Keep this directory private. Run one staging command at a time. `backup` reads the configured source database in a read-only repeatable-read transaction. `promote` compares the clone with that database, and `promote --apply` writes to it. The other commands use only the local clone.

For a **new** staging folder, run `npm run db:stage -- backup` and substitute the printed filename in the following commands. The import requires an empty clone. It removes publication and creator references and leaves original video assignments in the backup.

```powershell
$backup = "catalog-backup-1797000000000.json"  # The name printed by the backup command
npm run db:stage -- import $backup
npm run db:stage -- checkpoints
npm run db:stage -- complete-checkpoints
npm run db:stage -- candidates $backup
npm run db:stage -- academic
npm run db:stage -- source --course=pl-demo-101 --limit=1 --dry-run
npm run db:stage -- source
npm run db:stage -- report $backup
```

The checkpoint commands recognize the original repeated template, save a private backup, add missing draft quizzes and split the known CSF midterm only on an unoccupied unpublished clone. The second step also adds the two missing library and gallery projects and moves the final N8N lesson before its quiz. It refuses unfamiliar checkpoint gaps. The first command also accepts a private previous draft export of objects with `id` and `bank`, updating only unapproved exact matches. The candidate step checks known IDs with the API. The academic step rechecks the small lesson-specific proposal list. When YouTube has no audio tag for a proposed video, the proposal can name its `language` and give the reason in `languageNote`. A conflicting audio tag still blocks it. Review a complete unapproved automatic playlist with `npm run db:stage -- hold ID1 ID2 ID3` to withdraw its full selection after a relevance failure. It must match the current set of IDs and saves a private backup first.

### Local video discovery

For the existing clone, resume from the last committed lesson. Do not reimport. The source command can process all eligible drafts in one run.

```powershell
npm run db:stage -- source --providers=playlist,web,local
npm run db:stage -- review PL-AIE-401
npm run db:stage -- report $backup
```

The CLI checks the following providers in order until it can assemble a qualifying lesson. Use `--providers=playlist,web` or any other nonempty subset to restrict discovery.

1. The playlist pool in `scripts/course-playlists.json` provides IDs and language hints. The CLI caches completed 50-item pages together by playlist in `playlist-cache.json` under the private staging directory. To pick up changes to a playlist, move its cache file aside before a retry. Videos without an audio tag take the playlist's declared language when at least 90% of its tagged videos match that language. A conflicting audio tag or title still rejects the video, and videos found through roadmap, web, local or search discovery never use this rule. The chosen video's metadata records the evidence in `declaredLanguage`.
2. Web discovery uses Serper first, then Tavily when available. Configure either optional key in `.env.local`. Without a key this step is skipped. Web providers receive public search terms including the lesson title and may bill for calls.
3. The local CLI uses `youtube-sr` and can fall back to an installed `yt-dlp` on PATH for metadata only. It serializes requests, waits 600–900 ms per attempt, backs off on temporary errors and stops local discovery after a rate limit or access denial. Check provider terms and use only authorized sources. No external executable is needed by Next.js.

For the Arabic, Chinese and Turkish courses a video counts only when its title names the lesson's topic, whichever provider found it. Playlist episode numbers do not count, because each series divides its topics differently.

Successful web hits and local IDs are cached by provider and query in `search-cache`. The CLI rechecks discovered IDs through official `videos.list` in groups of up to 50 and reuses those results within the run. Each run prints actual HTTP attempt counts, including retries. Playlist and verification calls use the shared `YOUTUBE_DETAILS_BUDGET`. Official `search.list` stays disabled unless `--allow-yt-search` is supplied. Even then the CLI permits at most nine requests per invocation and respects the configured daily search budget.

Use `--course=cs-foundation-c-cpp-dsa --limit=15 --dry-run` to preview at most 15 eligible lessons. Dry runs still use provider quota and update discovery caches and usage counters. Existing course codes are also supported as positional arguments. The wrapper saves a private `pre-source-*.json` backup before the first draft write, commits each lesson separately, and skips existing videos, editorial selections, protected references and unchanged completed attempts. Held IDs stay excluded. A provider outage leaves incomplete lessons retryable. If verification fails, the current lesson is left untouched and the command exits with an error.

Repeat the same command after an interruption. Use `npm run db:stage -- source --course=complete-ai-engineering-course --retry --limit=2` to reconsider unresolved lessons even when their inputs are unchanged. A complete scan can still leave lessons without a qualifying playlist. Confirm the topic coverage, teaching language and quality in Course Studio before approval. The reporting command rewrites the local Markdown reports from the clone and the specified snapshot.

### Copy staging to the course files and the live database

```powershell
npm run db:stage -- export-content      # Writes content/courses/*/videos.json and readings
npm run db:stage -- promote --dry-run   # Compares with DATABASE_URL, writes nothing
npm run db:stage -- promote --apply     # Copies to DATABASE_URL, all courses in one step
```

`promote --apply` changes the live site at once when `DATABASE_URL` points there. Get the owner's approval and take a backup first.
