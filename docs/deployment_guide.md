# Vercel release checklist

**Release is on hold.** The following steps prepare an authorized rollout. No production deploy, cloud project change or live provider test was performed during this audit.

## Prepare the environment

1. Use an isolated preview database restored from a verified backup. Follow the [migration guide](database_migration_guide.md). Keep preview and production credentials separate. Avoid running migrations from the build script or on every serverless invocation.
2. Configure a Next.js project at the repository root, a supported Node runtime compatible with the tested Node 24 build, `npm ci` and `npm run build`. Keep the framework output defaults. Use the committed lockfile. The embedded PostgreSQL tooling is for local tests.
3. Set the variables in [environment setup](environment_setup.md) separately for each environment. Use HTTPS for the public and authentication origins. Register exact OAuth callback origins. Check the admin identity with a provider that verifies the email.
4. Use the hosting provider's PostgreSQL pool endpoint for app traffic. Test TLS, transactions, pool limits, timeouts and concurrent serverless connections under the actual plan. Run migrations with an appropriate direct connection when the pooler restricts DDL.
5. Verify that the project has no unintended production deployment trigger before pushing release work. Only an authorized operator should promote a preview.

## Jobs, limits and external services

- Register the signed Inngest handler at `/api/inngest` and verify its environment and signing key. The `academy/course.generate` event saves the draft and then sources one lesson per durable step. Production dispatch without an event key is rejected. Monitor failed deliveries and requests left in generating state. See [Inngest on Vercel](https://www.inngest.com/docs/deploy/vercel).
- The dead-link check runs at 03:00 UTC, expires cached responses and checks distinct IDs. Treat unavailable verification as inconclusive. Check the audit, backup suggestions and manual replacement notifications in a sandbox.
- The admin source handler requests 60 seconds per invocation and processes a single lesson per normal request. Whole-course verification and the daily audit can require several batches. Confirm the [function duration](https://vercel.com/docs/functions/configuring-functions/duration) for the chosen project, test slow API responses and monitor execution duration, retries and memory. An interrupted request can be resumed. No hosted load or duration guarantee was established.
- Enable YouTube Data API v3. Set per-environment budgets below the project's available quota. Verify a sample multi-video class, captions, speed, regional availability, timestamps, network recovery, reports and backups in a real browser. [Google quota reference](https://developers.google.com/youtube/v3/determine_quota_cost).
- Use a verified Resend sender and controlled recipient for an authorized delivery check. Test welcome retries and notifications. Each live AI or voice provider needs its own authorization and valid model access. Check the ephemeral voice token, microphone consent, session cleanup and quiz lock.

## Acceptance and rollback

- Run the [full local checks](testing_report.md). Confirm the local Bengali font is traced into the PDF function. Test a long-name certificate, QR destination, badge JSON and tracking lookup on the preview domain.
- Inspect the home page, social preview image, icon, robots, sitemap, loading and error states. Confirm the sitemap excludes unpublished courses and private learner pages. Ensure protected pages bypass public caches. Robots rules do not enforce access control.
- Review the existing live catalog before switching traffic. The migration keeps its publication state. Missing videos, obsolete assessments and historical quiz metadata need a planned content transition. Approve only verified, revision-matched drafts. Review duplicate IDs, language evidence, assignment deliverables and rubric suitability.
- Monitor authorization errors, user-visible failures, database saturation, queue retries, video quota, API latency and duplicate rewards. Keep tokens, chat, raw submission bodies and personal information out of diagnostic logs.
- On regression, pause writes and job delivery, return traffic to a compatible build, and verify schema compatibility. If necessary, restore the tested backup to a separate target and reconcile subsequent writes before reconnecting. Preserve historical enrollment and credential rows.
