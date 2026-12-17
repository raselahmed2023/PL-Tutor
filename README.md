# PL Academy

A Next.js App Router learning platform with PostgreSQL, Drizzle, Better Auth and Inngest. Visitors can browse course roadmaps. Signed-in learners study in the same course URL, with timed quizzes, submissions, notes, feedback, achievements and a public certificate verifier.

## Quick local preview

Use Node.js 24 and npm 11 to match the tested environment. Run these commands from the repository root in PowerShell.

```powershell
npm install
npm run test:fixture
```

Open [the demo](http://127.0.0.1:3174/courses/pl-demo-101), [the roadmap](http://127.0.0.1:3174/roadmap/pl-demo-101) or [the sample certificate](http://127.0.0.1:3174/verify/PLA-2026-DEMO-00101). The fixture uses a disposable local PostgreSQL cluster, synthetic identities and disabled external services. Stop it with Ctrl+C. It has no interactive OAuth login. The browser and journey suites create their own signed test sessions.

## Persistent development

1. Configure a fresh local PostgreSQL database and follow [environment setup](docs/environment_setup.md). Keep existing environment files intact.
2. Verify the database target. For a new local database only, run the following commands.

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

Visit [localhost](http://localhost:3000). Sign in at `/login`. Use the profile menu for `/dashboard`, and the course page for the inline workspace. A verified administrator can open `/admin`. The default seed creates one demo. To include sixteen additional unpublished review courses on localhost, run `npm run db:seed -- --drafts`. Re-running the seed skips existing courses.

**Upgrading an existing database requires a backup and the [migration guide](docs/database_migration_guide.md).** A catalog export contains no learner history. Never use a schema push to adopt the legacy database. Sourcing, draft preparation and publication are separate actions.

On an existing [isolated staging clone](docs/database_migration_guide.md#local-video-discovery), run `npm run db:stage -- source --providers=playlist,web,local` to resume video sourcing. The CLI uses official YouTube metadata to verify every proposal and disables `search.list` by default. Add `--course=cs-foundation-c-cpp-dsa --limit=15 --dry-run` to preview a batch without changing lessons.

## Checks and production preview

```powershell
npm run typecheck
npm run lint
npm test
npm run test:migrations
npm run build
npm run test:journey
$env:PLAYWRIGHT_CHANNEL = "chrome"
npm run test:viewports
npm run test:portal
npm start
```

The browser checks use an installed Chrome. With Playwright Chromium, leave the channel unset and run `npx playwright install chromium` first. Stop other local servers before running a build. The final command runs the built application with your configured environment. The tests use isolated PostgreSQL and run independently of that command.

With a configured YouTube key, `npm run test:publication` also exercises a full publication cycle on a disposable demo. It makes real metadata calls and uses no search quota. The other test commands above do not need a YouTube key.

## Engineering references

- [Implementation status](docs/implementation_tracker.md) and [final audit](docs/final_audit_report.md)
- [Video inventory and unresolved lessons](docs/video_sourcing_report.md), [quiz quality](docs/quiz_quality_report.md) and [course review](docs/course_quality_report.md)
- [Testing evidence](docs/testing_report.md), [environment](docs/environment_setup.md), [migration and staging commands](docs/database_migration_guide.md) and [deployment](docs/deployment_guide.md)
- [Product](docs/pl_academy_prd.md), [system design](docs/system_design_document.md), [schema](docs/database_design.md), [API](docs/api_documentation.md), [curriculum](docs/curriculum_engine.md) and [project structure](docs/project_structure.md)

The rollout is gated on database adoption, content review and live integration checks. A successful local build alone does not authorize a production release.
