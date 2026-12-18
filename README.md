# PL Academy (PL-Tutor)

An open-source Next.js App Router learning platform powered by PostgreSQL, Drizzle ORM, Better Auth, Vercel AI SDK, and Inngest. Visitors explore visual interactive course roadmaps; signed-in learners study inline at `/courses/[slug]` with a distraction-free YouTube classroom, curated Further Reading guides, extensible opt-in practice plugins, 9:00 PM drip progression, 90% anti-cheat module quizzes, Professor Tou AI mentoring/live voice evaluations, and cryptographically verifiable certificates (`/verify/[trackingNo]`).

## Key Features & Platform Design

- **Modular `content/courses/` Architecture:** All 20 courses live as clean, contributor-friendly JSON bundles (`course.json`, `videos.json`, `readings.json`, `quizzes.json`) validated against `content/schemas/course.schema.json` via `npm run validate:content`.
- **Full-Width Animated Roadmaps (`/roadmap/[slug]`):** Minimalist `roadmap.sh`-inspired vertical curriculum spine with GPU-accelerated connectors, header enrollment controls, and a direct `"Suggest a better video or improve this roadmap on GitHub →"` link.
- **Distraction-Free Workspace (`/courses/[slug]`):** Custom React YouTube control bar with Obsidian pause/end resume overlays masking YouTube's related-video shelves, **Recommended Blogs & Reading** (1–2 beginner-friendly links per class), interactive notes, and extensible lazy-loaded workspace plugins (`src/components/plugins/registry.ts`).
- **Strict 3-Active-Course Focus Cap:** Learners may hold up to 3 active enrollments at once and free slots by completing courses (student self-drop disabled).
- **Isolated Editorial Routes & Admin Control Room:** Single `/blog` view with isolated **Student** and **Admin** tabs (`?tab=student` / `?tab=admin`), automated `/news` feed, and `/admin` Course Studio + Students & Notices dashboard.

## 5-Minute Zero-Paid-Key Preview

Use **Node.js 24+** and **npm 11+**. You do **not** need external AI, YouTube, or email API keys to preview locally using the bundled embedded PostgreSQL fixture:

```powershell
npm install
npm run test:fixture
```

Open [the demo workspace](http://127.0.0.1:3174/courses/pl-demo-101), [the roadmap](http://127.0.0.1:3174/roadmap/pl-demo-101), or [sample certificate PLA-2026-DEMO-00101](http://127.0.0.1:3174/verify/PLA-2026-DEMO-00101).

## Persistent Development & Seeding

1. Configure a local PostgreSQL database following [environment setup](docs/environment_setup.md).
2. Migrate and seed directly from `content/courses/*`:

```powershell
npm run db:migrate
npm run db:seed              # Seeds published PL-DEMO-101 + demo certificate PLA-2026-DEMO-00101
npm run db:seed -- --drafts  # Also seeds all 19 draft courses (skipping any existing courses)
npm run dev
```

Visit [localhost](http://localhost:3000), sign in at `/login`, open `/dashboard` via the profile menu, or access `/admin` as an admin user.

## Video Sourcing & Content Export Staging Workflow

Work safely against an isolated local staging cluster before promoting into `DATABASE_URL` or committing back to `content/courses/`:

```powershell
npm run db:stage -- source --retry-review --retry  # Re-score cached candidates (search.list: 0)
npm run db:stage -- enrich-readings               # Attach 1–2 curated reading links per class
npm run db:stage -- export-content                # Export staged videos & readings into content/courses/
npm run db:stage -- promote --dry-run --publish   # Preview staging -> DATABASE_URL changes
npm run db:stage -- promote --apply --publish     # Promote verified videos, readings & courses safely
```

## Verification Checks

```powershell
npm run validate:content
npm run typecheck
npm run lint
npm test
npm run test:migrations
npm run build
```

For browser end-to-end checks (with Chrome or `npx playwright install chromium`):

```powershell
npm run test:journey
$env:PLAYWRIGHT_CHANNEL = "chrome"
npm run test:viewports
npm run test:portal
```

## Contributing & Licensing

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for guides on adding courses, suggesting better YouTube lectures under our Topic-Discussion-First policy, and registering opt-in workspace plugins.
- **Dual License:** Platform code (`src/`, `scripts/`, `tests/`) is licensed under the **MIT License**; curriculum content (`content/`) is licensed under **CC BY-SA 4.0**. See [LICENSE](LICENSE).
