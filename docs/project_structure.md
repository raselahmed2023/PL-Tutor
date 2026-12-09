# Frontend & Backend Project Structure: PL Academy (v6.1 — Locked)

## 1. Root Repository Layout

```text
pl-academy/
├── AGENTS.md                             # Codex master rules & UI/routing overrides
├── docs/                                 # Locked v6.1 Blueprint Documentation
│   ├── pl_academy_prd.md
│   ├── system_design_document.md
│   ├── database_design.md
│   ├── api_documentation.md
│   ├── project_structure.md
│   └── curriculum_engine.md
├── drizzle/                              # SQL migrations (Drizzle Kit)
├── src/
│   ├── app/                              # Frontend Pages + Backend API Route Handlers
│   ├── components/                       # Frontend UI, Inline Workspace, Lazy Plugins, Branding
│   ├── hooks/                            # GlobalIntegrity, BYOK, 1-hr Tou TTL, Timezone Sync
│   ├── db/                               # PostgreSQL + Drizzle ORM (21 Tables) + Demo Seed
│   ├── server/                           # Pure Backend Services & Domain Engines
│   ├── inngest/                          # Async Curriculum Engine & Daily Dead-Link Cron
│   ├── lib/                              # Shared Zod Validators, Types & Constants
│   └── middleware.ts                     # Auth & Admin route guards
├── drizzle.config.ts
├── next.config.ts
└── .env.local
```

---

## 2. Frontend Structure (`src/app/` + `src/components/` + `src/hooks/`)

```text
src/
├── app/
│   ├── layout.tsx                        # Root dark layout (#09090B) + GlobalIntegrityGuard wrapper
│   ├── globals.css                       # Tailwind + roadmap SVG flow, animated logo & 404 beaker keyframes
│   ├── not-found.tsx                     # Animated boiling beaker 404 (horizontal PL + water waves + Go Home)
│   │
│   ├── (public)/                         # NO LOGIN REQUIRED
│   │   ├── layout.tsx                    # PublicNavbar (AnimatedNavLogo) + Multi-Column Footer (Portal hidden)
│   │   ├── page.tsx                      # Homepage (Cozy Animated Hero, 4-Step Rhythm, Open Catalog, Highlights)
│   │   ├── roadmap/[slug]/page.tsx       # Public Interactive Visual Roadmap (Node Graph + Dual-Track Fork)
│   │   ├── news/page.tsx                 # Daily News ONLY (Business, Art, Tech, Science — data-allow-copy="true")
│   │   ├── blog/                         # Strictly separated blogs + detailed article route (data-allow-copy="true")
│   │   │   ├── admin/page.tsx            # Admin Blog ONLY (no pinned Admin Notice banner)
│   │   │   ├── student/page.tsx          # Student Blog ONLY + compact "+ Write Post" tab/form
│   │   │   └── [slug]/page.tsx           # Full Detailed Article Page + Authenticated Comments + Admin Delete
│   │   └── verify/
│   │       ├── page.tsx                  # Public Tracking Number Search (/verify)
│   │       └── [trackingNo]/page.tsx     # Light-Theme MIT Certificate (#FAF9F6) + Corner QR + Coursework Showcase
│   │
│   ├── (auth)/
│   │   └── login/page.tsx                # Minimalist Sign In ONLY (PL Academy Logo + Google, GitHub, Facebook OAuth)
│   │
│   ├── (portal)/                         # AUTHENTICATED LEARNER PORTAL (Hidden from public front page)
│   │   ├── layout.tsx                    # Session guard + Timezone sync + Gems Pill + Profile Dropdown
│   │   ├── dashboard/page.tsx            # Hidden Student Portal (Max 3 Courses + Soft Cancel + Drive/Docs Request)
│   │   ├── analytics/page.tsx            # Actionable Dashboard (Streak, Heatmap, 20-Gem Vault, 5 Tabs)
│   │   └── courses/[slug]/page.tsx       # UNIFIED INLINE WORKSPACE (Videos, Conceptual, Quizzes, Assignments, Capstone)
│   │
│   └── (admin)/
│       ├── layout.tsx                    # Strict role === 'admin' guard
│       └── admin/page.tsx                # 4-Tab Control Room (Requests, Assignments, Dead Links, Blog Delete)
│
├── components/
│   ├── layout/                           # AnimatedNavLogo, PLAcademyLogo, AnimatedBeaker404, GlobalIntegrityGuard, PublicNavbar, ProfileDropdown, Footer
│   ├── home/                             # CozyHeroSection, CozyStudyIllustration, RhythmSteps, OpenCatalog, CourseCoverArt, CustomSyllabusCallout, HighlightsSection
│   ├── roadmap/                          # InteractiveRoadmapCanvas, StageInspector, DualTrackForkDiagram
│   ├── workspace/
│   │   ├── InlineStageRenderer.tsx       # Switches Video | Instruction | ConceptualSession | Quiz | Assignment/Project | MockInterview
│   │   ├── YouTubeClassPlayer.tsx        # ~2-hr class player with sub-video pills & Max Speed Cap (2x/2.5x)
│   │   ├── InlineQuizStage.tsx           # 90% gate, tab-switch kill, 10m cooldown (locks Notes/Rail/Tou)
│   │   ├── InlineAssignmentStage.tsx     # data-allow-copy="true" submission box + Submitted/Re-Submit view
│   │   ├── TrackSelectorBanner.tsx       # Industry Engineering vs. Academic/Thesis track picker (dual-track courses)
│   │   ├── LearningInsightsTab.tsx       # Why Learn, Practical Connection, Application Areas, Outcome
│   │   ├── KeepNotesTab.tsx              # data-allow-copy="true" timestamped notes
│   │   └── RightSyllabusRail.tsx         # Running Module progress, Search Lesson, 3-Level Mission -> Module -> Items + Bonus Electives
│   ├── analytics/                        # StreakHeader, CompletionHeatmap, GemsEarlyAccessVault, AnalyticsTabsBar
│   ├── tou/                              # ProfessorTouDrawer (On-demand Voice/Text + Mock Defense), ByokSettingsModal
│   ├── plugins/                          # Lazy next/dynamic: PluginRegistry, DsaVisualizer, LeetCode, Monaco, Excalidraw, GtmRoleplay
│   ├── blog/                             # AdminBlogList, StudentBlogListAndComposer, BlogDetailView, BlogCommentsThread, DailyNewsWire
│   ├── certificate/                      # MitCertificatePreview, IslamicGirihWatermark, CornerQrCode, Signatures, CourseworkShowcase
│   └── modals/                           # SoftCancelModal, EnrollmentLimitModal
│
└── hooks/
    ├── useGlobalIntegrity.ts             # Whole-web copy/right-click/PrintScreen guard respecting data-allow-copy="true"
    ├── useByokConfig.ts                  # Client-only localStorage BYOK keys
    ├── useTouEphemeralChat.ts            # Client-only 1-hour TTL chat cleanup
    └── useTimezoneSync.ts                # Auto IANA timezone sync
```

---

## 3. Backend Structure (`src/app/api/` + `src/db/` + `src/server/` + `src/inngest/`)

```text
src/
├── app/api/
│   ├── auth/[...all]/route.ts            # Better Auth (Google, GitHub, Facebook + JWT Cookie Cache + Welcome Email)
│   ├── me/timezone/route.ts
│   ├── courses/
│   │   ├── route.ts                      # GET public catalog (?category=All|Science|Business|Art)
│   │   └── [slug]/
│   │       ├── roadmap/route.ts          # GET public visual roadmap (Missions + Dual-Track)
│   │       ├── enroll/route.ts           # POST atomic Max-3 enrollment
│   │       ├── track/route.ts            # PATCH select Industry vs. Thesis specialization track
│   │       ├── cancel/route.ts           # POST soft-cancel
│   │       └── workspace/route.ts        # GET missions + modules + ordered module_items + class_videos + drip math
│   ├── items/[id]/
│   │   ├── progress/route.ts             # PATCH watch progress + Streak & +10 Gems
│   │   ├── notes/route.ts                # GET/POST/DELETE Keep Notes
│   │   └── bookmark/route.ts             # POST/DELETE Bookmarks
│   ├── course-requests/route.ts          # POST Google Drive/Docs view-link request
│   ├── analytics/dashboard/route.ts
│   ├── gems/redeem-early-access/route.ts # POST -20 Gems -> 6/7 PM tomorrow
│   ├── quizzes/
│   │   ├── [id]/start/route.ts
│   │   └── attempts/[id]/
│   │       ├── submit/route.ts           # >=90% unlocks next module + 25 Gems
│   │       └── terminate/route.ts        # Tab-switch kill + 10m cooldown
│   ├── assignments/[id]/submit/route.ts  # Inline assignment / project / capstone submission
│   ├── plugins/leetcode/verify/route.ts
│   ├── tou/
│   │   ├── chat/route.ts                 # BYOK headers -> fallback chain (0 DB)
│   │   └── voice/token/route.ts          # Gemini Live API voice token
│   ├── blogs/
│   │   ├── route.ts                      # GET (?category=admin_update|student_blog) & POST
│   │   └── [slug]/
│   │       ├── route.ts                  # GET full article detail & DELETE (Admin)
│   │       └── comments/route.ts         # POST logged-in comments
│   ├── news/route.ts                     # GET cached daily news (?topic=All|Business|Art|Tech|Science)
│   ├── admin/                            # role === 'admin' strictly enforced
│   │   ├── requests/route.ts
│   │   ├── requests/[id]/generate/route.ts
│   │   ├── courses/[id]/publish/route.ts
│   │   ├── submissions/[id]/review/route.ts
│   │   └── dead-links/route.ts
│   ├── certificates/[trackingNo]/pdf/route.ts
│   ├── verify/
│   │   ├── search/route.ts
│   │   └── [trackingNo]/badge.json/route.ts
│   └── inngest/route.ts
│
├── db/
│   ├── index.ts
│   ├── seed.ts                           # Seeds 1 lightweight demo course (PL-DEMO-101) for Phases 1–4
│   └── schema/                           # 21 Drizzle PostgreSQL tables (auth, courses+missions, pacing, assessments, gamification, blogs, credentials)
│
├── server/                               # auth, auth-guards, drip-engine, enrollment-service, gems-service, ai-router, youtube-sourcer, drive-link-parser, news-aggregator, email, badge-service, cert-pdf-template
│
└── inngest/                              # client, generate-course (6-Layer Curriculum Engine), daily-dead-link-audit
```