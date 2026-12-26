# Environment setup

Updated 26 December 2026. The local tests used Windows, Node 24.19.0 and npm 11.17.0. The application uses the Node.js runtime, a PostgreSQL pool and locally installed fonts. Start with `npm install`. Never reuse a production database for tests.

## Core settings

Use an ignored `.env.local` at the repository root. Next and the database scripts use Next's environment loader. Check existing process and file overrides before any migration. This PowerShell example preserves an existing local configuration.

```powershell
if (!(Test-Path -LiteralPath .env.local)) { Copy-Item -LiteralPath .env.example -Destination .env.local }
```

|Variable|Purpose|
|---|---|
|`DATABASE_URL`|PostgreSQL connection string. Use a fresh loopback database for development and the provider's TLS connection for hosted environments. Run schema work through a connection that supports DDL and transactions.|
|`PG_POOL_MAX`|Positive integer, default 5 per app instance. Allow for concurrency across instances and background workers.|
|`NEXT_PUBLIC_APP_URL`|Canonical public origin, including protocol and port. Used in public links, SEO, QR verification and client builds.|
|`BETTER_AUTH_URL`|Same trusted origin as the browser. Use `http://localhost:3000` for the ordinary local server. Avoid mixing localhost with 127.0.0.1.|
|`BETTER_AUTH_SECRET`|Private high-entropy random secret, at least 32 bytes. Generate in a secret manager and use a different value in each environment.|
|`ADMIN_EMAIL`|Administrator address matched on first verified OAuth registration. Existing accounts keep their stored role. Set it before the owner signs in for the first time.|
|`APP_URL`|Optional override for welcome-email links. Leave empty to use the public URL.|

## OAuth

Set each pair server-side and register the exact callback address with the provider. An address that isn't registered makes the sign-in fail with a redirect error.

|Provider|Server variables|Live site|Local|
|---|---|---|---|
|Google|`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`|`https://pl-tutor.vercel.app/api/auth/callback/google`|`http://localhost:3000/api/auth/callback/google`|
|GitHub|`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`|`https://pl-tutor.vercel.app/api/auth/callback/github`|`http://localhost:3000/api/auth/callback/github`|
|Facebook|`FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`|`https://pl-tutor.vercel.app/api/auth/callback/facebook`|`http://localhost:3000/api/auth/callback/facebook`|

A GitHub OAuth app accepts only one callback address, so use a second app for local work. After a move to your own domain, register the new addresses and change `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`.

Configure all three for the public sign-in page. Confirm email availability, OAuth consent, student code generation, return URL, browser timezone sync, secure cookies and sign-out separately for each provider.

## External services

|Service|Server-only settings and behavior|
|---|---|
|YouTube Data API v3|`YOUTUBE_API_KEY` is needed for search, verification and the nightly audit. Enable the API and restrict the key to that service. Set `YOUTUBE_SEARCH_BUDGET` and `YOUTUBE_DETAILS_BUDGET` to the project's available shares. Defaults are 100 and 10000 requests per Pacific day. Zero disables that endpoint, and the live site uses `YOUTUBE_SEARCH_BUDGET=0`. Each database has independent counters. Other clients can exhaust the project sooner.|
|Inngest|`INNGEST_EVENT_KEY` for dispatch, `INNGEST_SIGNING_KEY` for signed delivery. Register `/api/inngest`. Use `INNGEST_DEV_URL` or `INNGEST_BASE_URL` for the development endpoint. Set `INNGEST_ENABLE_JOBS=true` to explicitly queue in development. Without a development server, local generation may run synchronously and contact a configured AI provider.|
|Nightly video check|`YOUTUBE_API_KEY`. Vercel Cron opens `/api/cron/video-check` once a night. `CRON_SECRET` is optional: with it, only Vercel can start the check. Without it the address is open, but the check still runs only once in 20 hours.|
|Resend|`RESEND_API_KEY` and `EMAIL_FROM` from an authorized sender. Mail to learners needs a domain that is verified in Resend. A session creation can trigger a pending welcome. Keep test credentials empty to avoid delivery.|
|Professor Tou and generation|`GOOGLE_GENERATIVE_AI_API_KEY` (or `GEMINI_API_KEY`), `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` enable their respective providers. Optional overrides are `GEMINI_MODEL`, `OPENAI_MODEL` and `ANTHROPIC_MODEL`. Explicit provider selection stays with the chosen provider.|
|Gemini Live|`GEMINI_LIVE_MODEL` and `GEMINI_LIVE_API_VERSION` override the installed integration defaults. Verify model access, ephemeral token compatibility, HTTPS microphone permission, mute, reconnect and end-session behavior before enabling voice.|

## Live site

The settings of the live site are the production variables of the Vercel project. Vercel applies a changed value only to new deployments, so redeploy after a change. The example file [.env.example](../.env.example) lists every name.

## Keys and privacy

Use only authorized providers. Student-supplied keys are temporary browser credentials sent with the selected request. Never put credentials in URLs, analytics, documentation, logs or public variables. Clear the browser session on shared devices. Rebuild after changing a public build-time variable. The local fixture overrides provider credentials and refuses non-local fetches.
