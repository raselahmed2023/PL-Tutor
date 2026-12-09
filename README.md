# PL Tutor

PL Tutor is a learning platform for students and tutors. This repository contains the initial application foundation.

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
6. Insert the demo course with npm run db:seed.
7. Start the app with npm run dev.

The seed is safe to rerun; it creates the course only if code PL-DEMO-101 does not already exist.

## Useful commands

- npm run db:studio — open Drizzle Studio
- npm run db:push — push schema directly during local prototyping
- npm run build — create a production build

OAuth callback URLs for deployment must use the deployed origin, for example https://your-domain.example/api/auth/callback/google.
