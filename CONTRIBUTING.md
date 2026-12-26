# Contributing to PL Academy (PL-Tutor)

Thank you for helping improve open, structured education at PL Academy! Every course roadmap, video recommendation, curated reading link, quiz bank, and workspace plugin lives cleanly in version-controlled files so anyone can contribute.

---

## 5-Minute Zero-Paid-Key Local Setup

You do **not** need YouTube, OpenAI, Gemini, Anthropic, or Resend API keys to develop, preview, or validate changes locally. PL-Tutor bundles `embedded-postgres` for instant zero-config local previews.

### Prerequisites
- **Node.js 24+** and **npm 11+**
- Git

### Quick Preview (Disposable Local Postgres)
```powershell
git clone https://github.com/raselahmed2023/PL-Tutor.git
cd PL-Tutor
npm install
npm run test:fixture
```
Then open:
- Catalog Demo: http://127.0.0.1:3174/courses/pl-demo-101
- Roadmap Preview: http://127.0.0.1:3174/roadmap/pl-demo-101
- Sample Verified Certificate: http://127.0.0.1:3174/verify/PLA-2026-DEMO-00101

### Persistent Local Database Setup
If you are working against your own PostgreSQL instance:
```powershell
npm run db:migrate
npm run db:seed              # Seeds PL-DEMO-101 + certificate PLA-2026-DEMO-00101
npm run db:seed -- --drafts  # Optionally seeds all 19 draft courses as well
npm run dev
```

---

## Contributing Curriculum (`content/courses/`)

Every course lives in its own modular folder under `content/courses/<course-slug>/`:

```text
content/courses/<course-slug>/
  ├── course.json      # Metadata, tracks, enabledPlugins, missions, modules, items
  ├── videos.json      # Up to 8 YouTube videos per class, plus optional backups
  ├── readings.json    # Curated beginner-friendly Further Reading links (max 1–2 per class)
  └── quizzes.json     # Exactly 20 different MCQs per module quiz (90% pass gate)
```

### 1. Suggesting or Upgrading a Video (`videos.json`)
PL Academy follows a **Topic-Discussion-First + Global Quality-First** policy:
- Treat **English, Hindi, and Bangla** educators as equal high-quality pools (`PL-ARA-101`, `PL-CHN-101`, and `PL-TUR-101` prioritize Bangla explanations).
- Any educational video between **6 minutes (`360`s) and 5 hours (`18000`s)** is eligible when it directly covers the class topic bullets clearly.
- Use as many videos as the outline needs, **up to 8 per class**. The site numbers them `7.1`, `7.2`, … in `orderIndex` order. Every video should cover at least one outline point that the others don't (do not pad to hit arbitrary lengths).
- One video belongs to one class. Don't use the same video twice.
- All video IDs must be **public** and **embeddable** (`11`-character YouTube IDs matching `^[A-Za-z0-9_-]{11}$`).
- Optionally add up to 3 runner-up alternatives under `fallbackSuggestions`.
- Update `totalHours` in `course.json`. It is the real length of all the course's videos, rounded to a whole hour. `npm run validate:content` prints the right number when it doesn't match.

### 2. Updating Recommended Blogs & Reading (`readings.json`)
- Include **1–2** beginner-friendly official documentation links, technical blogs, or structured guides per `class` or `conceptual_session`.
- Links must be valid HTTP(S) URLs, non-YouTube, directly relevant to the topic, with clear `source`, `type` (`blog` | `docs` | `guide`), and a concise 1-line `summary`.

### 3. Adding a New Course (`content/courses/<new-slug>/`)
1. Create a folder matching your kebab-case `slug` (e.g. `content/courses/rust-systems-foundations/`).
2. Add `course.json`, `videos.json`, `readings.json`, and `quizzes.json` matching `content/schemas/course.schema.json`.
3. Follow curriculum rules:
   - Unique course `code` (`PL-XXX-NNN`) and `slug`.
   - Interleaved ordering: every `assignment` must follow a taught class/session and appear before any module `quiz`.
   - Every non-bonus module with taught classes requires a `quiz` (`passThreshold: 90`) placed after the final class, containing **exactly 20 distinct MCQs** across `foundation`, `concept`, `application`, `scenario`, and `advanced` skills.
   - Mark new questions with `"draft": true`. Students can't open a quiz that holds draft questions, so a reviewer removes the mark after checking the answers.
   - Every `assignment`, `project` and `capstone` rubric must add up to 100 points.
4. Run validation before committing:
   ```powershell
   npm run validate:content
   ```

---

## Registering an Opt-In Workspace Plugin

Community contributors can add interactive lesson tools cleanly via `src/components/plugins/`:

1. Create your React client component in `src/components/plugins/MyPlugin.tsx` implementing `CoursePluginProps` (`{ item, course }`), wrapping interactive inputs in `data-allow-copy="true"`.
2. Add your plugin ID to `ALLOWED_PLUGINS` and `PLUGIN_LABELS` in `src/lib/admin.ts` and `content/schemas/course.schema.json`.
3. Register a lazy `next/dynamic` loader in `src/components/plugins/registry.ts` inside `COURSE_PLUGIN_REGISTRY` with its supported `itemType`s.
4. Enable the plugin ID in a course's `course.json` (`"enabledPlugins": ["my_plugin"]`)—no changes to `LearningWorkspace.tsx` required!

---

## Verification Checklist Before Opening a PR

Run all checks locally. The same five run on GitHub for every pull request:
```powershell
npm run validate:content
npm run typecheck
npm run lint
npm test
npm run build
```

All curriculum changes under `content/` are licensed under **CC BY-SA 4.0** and code changes under **MIT** (see `LICENSE`).
