# Database migration and draft staging

## Choose the database path first

The configured catalog was inspected read-only. It matched the pre-migration column and index check. No adoption or migration was applied to that database. A catalog export was stored outside the repository. It excludes identities, enrollments and all learner progress, so it cannot restore a service.

Before a shared upgrade, take a provider snapshot or full PostgreSQL backup, verify a restore on a separate database and record the recovery point. Pause writes and background jobs while applying the tested upgrade. Keep the database URL in protected configuration.

### Empty database

```powershell
npm run db:migrate
```

On a fresh **local development** database only, create the small published demo and optionally sixteen additional unpublished courses.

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

The adoption command inserts the first migration hash and timestamp into the journal exactly once. It does not execute the original table creation statements. For a database with the matching Drizzle history already recorded, skip adoption and run only `npm run db:migrate`. Never use `db:push`, a reset or an edited journal to work around a failed check.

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

The staging wrapper uses a private local cluster on 127.0.0.1 port 55438. Files live under `%LOCALAPPDATA%\PL-Academy\staging` on Windows or the home directory fallback. Keep this directory private. Run one staging command at a time. Only `backup` reads the configured source database, in a read-only repeatable-read transaction. The other commands run against the local clone.

For a **new** staging folder, run `npm run db:stage -- backup` and substitute the printed filename in the following commands. The import requires an empty clone. It removes publication and creator references and leaves original video assignments in the backup.

```powershell
$backup = "catalog-backup-20261215.json"
npm run db:stage -- import $backup
npm run db:stage -- checkpoints
npm run db:stage -- complete-checkpoints
npm run db:stage -- candidates $backup
npm run db:stage -- academic
npm run db:stage -- source PL-DEMO-101 --limit=1
npm run db:stage -- source
npm run db:stage -- report $backup
```

The checkpoint commands recognize the original repeated template, save a private backup, add missing draft quizzes and split the known CSF midterm only on an unoccupied unpublished clone. The second step also adds the two missing library and gallery projects and moves the final N8N lesson before its quiz. It refuses unfamiliar checkpoint gaps. The first command also accepts a private previous draft export of objects with `id` and `bank`, updating only unapproved exact matches. The candidate step checks known IDs with the API. The academic step rechecks the small lesson-specific proposal list. Review a complete unapproved automatic playlist with `npm run db:stage -- hold ID1 ID2 ID3` to withdraw its full selection after a relevance failure. It must match the current set of IDs and saves a private backup first.

For the **existing** local clone used in this audit, continue from the checkpoint. Do not reimport.

```powershell
npm run db:stage -- source
npm run db:stage -- review PL-AIE-401
npm run db:stage -- report catalog-backup-20261215.json
```

A quota, budget or transport stop returns a nonzero status with a saved reason. Retry after recovery. Use `npm run db:stage -- source PL-AIE-401 --retry --limit=2` for previously failed or pending lessons. Review results in Course Studio on a separately configured draft instance. The wrapper has no automatic promotion to production. The reporting command rewrites the local Markdown reports from the clone and the specified source snapshot.
