# PL Tutor

PL Tutor is a learning platform for students and tutors. Enrolled learners continue in the inline workspace at /courses/[slug]. Guests see the catalog and roadmap.

## Stack

- Next.js App Router with TypeScript
- Tailwind CSS 4 dark theme (#09090B, accent green #14532D)
- PostgreSQL with Drizzle ORM and Drizzle Kit
- Better Auth with Google, GitHub, and Facebook OAuth providers
- A global clipboard/context-menu guard. Add data-allow-copy="true" to a region where copy and paste should remain available.

## Local setup

1. Install Node.js 20.9 or newer and PostgreSQL.
2. Copy .env.example to .env and set DATABASE_URL, BETTER_AUTH_URL, and a long random BETTER_AUTH_SECRET.
3. Create OAuth credentials for Google, GitHub, and Facebook. Set the matching client IDs and secrets in .env. The callback URL for each provider is http://localhost:3000/api/auth/callback/{provider}.
4. Install dependencies with npm install.
5. Generate and apply the schema with npm run db:generate and npm run db:migrate.
6. Insert the demo and draft courses with npm run db:seed.
7. Start the app with npm run dev.

The development seed publishes PL-DEMO-101 with a sample learner and certificate. It inserts 16 additional courses as drafts without placeholder video links. Existing non-demo courses are skipped. Do not run the demo seed against production.

## Reviewing a course

Keep DATABASE_URL and YOUTUBE_API_KEY server-side. Back up the target database and rehearse the upgrade in staging. Start with a read-only inventory.

```sh
npm run db:review -- PL-ENG-101
```

For a legacy seeded course, the following optional command **unpublishes that course**. It replaces only recognized repeated-prompt banks and flags repeated video IDs as broken for replacement. Enrolled learners cannot open an unpublished course until review finishes. Use a maintenance window. Fresh drafts skip this step.

```sh
npm run db:review -- PL-ENG-101 --prepare
```

Populate missing draft lessons and inspect the results. A run can be resumed after quota exhaustion. Existing active selections stay in place. Search failures and low coverage require manual review. To replace an entire lesson playlist, use its item ID from the inventory and one or more YouTube IDs in playback order.

```sh
npm run db:resync-videos -- PL-ENG-101
npm run db:review -- PL-ENG-101
npm run db:review -- PL-ENG-101 --video ITEM_ID VIDEO_ID
```

In Admin → Requests Studio, load the materials review, check each video against the syllabus, confirm language and duration, and review answer keys and grading criteria. The server rechecks YouTube availability, duplicate IDs, completeness, 20-question banks, 100-point rubrics and the reviewed content revision at publication. The checks cannot assess pedagogy. The seeded checkpoints use bidirectional recall with five new and five prerequisite pairs. Review subject accuracy before launch. An AI draft with missing questions must receive a complete reviewed bank before publication.

Development checks use npm test, npm run lint, npm run typecheck and npm run build.

## Useful commands

- npm run db:studio — open Drizzle Studio
- npm run db:push — push schema directly during local prototyping
- npm run build — create a production build

OAuth callback URLs for deployment must use the deployed origin, for example https://your-domain.example/api/auth/callback/google.
