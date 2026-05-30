# Deployment Runbook

## Deploy Targets

This repo commonly uses separate Convex deployments:

- Dev deployment (active during local development)
- Prod deployment (`--prod`)

## Dokploy / Nixpacks Notes

When deploying this repo with Dokploy + Nixpacks:

- Use Node `>=22.13.0` and npm `>=10.8.2`.
- The repo includes:
  - `.nvmrc` pinned to `22.13.0`
  - `package.json` `engines` and `packageManager`
  - `nixpacks.toml` with explicit Node 22 setup and build phases

If you see `EBADENGINE` warnings in build logs, your builder is using an older Node version.

If you see `npm ci` failure like:

- `Missing: utf-8-validate@5.0.10 from lock file`

then regenerate the lock file with npm 10 and commit it:

- `npx -y npm@10.8.2 install --package-lock-only`

For web deploys, do not use `expo start --web` in CI/build because it runs a long-lived dev server.
Use static export + static serving with SPA fallback:

- build: `expo export --platform web` (outputs `dist/`)
- runtime (Nixpacks): `serve -s dist -l ${PORT:-3000}` (`-s` rewrites unknown routes to `index.html`)

If using a custom Dockerfile with Nginx, include:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

This repo's `nixpacks.toml` is configured accordingly.
## Verify Active Deployment

1. Check env files:
   - `.env`
   - `.env.local`
2. Confirm `CONVEX_DEPLOYMENT` and `EXPO_PUBLIC_CONVEX_URL`.
3. Verify from CLI:
   - `npx convex data`

## Clerk + Convex Auth Checks (Prod)

For production auth issues that only appear on Dokploy/web:

1. Confirm Dokploy runtime env vars are set for the web app:
   - `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` (must be a production key)
   - `EXPO_PUBLIC_CONVEX_URL` (must point to the production Convex deployment)
2. Confirm Convex deployment env var is set:
   - `CLERK_JWT_ISSUER_DOMAIN` (must match the Clerk production Frontend API URL / issuer domain for this app)
3. Deploy backend auth config changes after updating issuer:
   - `npx convex deploy`
4. In Clerk dashboard, verify:
   - Convex integration is enabled for the production Clerk app.
   - Production app domain/origin (Dokploy URL and custom domain if used) is allowed in Clerk.
5. If Client Trust is enabled and sign-in returns `needs_second_factor`:
   - app must call `signIn.prepareSecondFactor` for `email_code` / `phone_code` before prompting for OTP entry.

## Email Notification Configuration (Resend)

Required environment variables for Convex functions:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (for example `alerts@yourdomain.com`)
- `APP_BASE_URL` (used to build job links in emails; for example your web app base URL)

Important for Dokploy security:

- Do not bake secrets via Dockerfile `ARG` / `ENV` during image build.
- Configure secrets as runtime environment variables in Dokploy/Convex settings.
- Keep `EXPO_PUBLIC_*` limited to non-secret client config only.

## Deploy Backend Changes

For dev:

- `npx convex dev --once`

For prod:

- `npx convex deploy`

## Validate Post-Deploy

1. List tables:
   - `npx convex data`
2. Confirm expected indexes and functions:
   - `npx convex function-spec`
   - ensure `crawlQueue`, `crawlWorker`, `crawlIngestion` internal functions are present
   - ensure `emailNotifications.sendJobAlertEmail` internal action is present
   - ensure `emailNotifications.retryPendingHourly` and `emailNotifications.clearOlderThanSevenDays` are present
3. Smoke check critical table:
   - `npx convex data crawlOptimisation --limit 5 --format json`
   - `npx convex data crawlQueue --limit 20 --format json`
   - `npx convex data emailNotifications --limit 20 --format json`

## Email Notification Maintenance

- Hourly cron:
  - retries pending email notifications via `emailNotifications.retryPendingHourly`
- Weekly cron:
  - clears `emailNotifications` rows older than 7 days via `emailNotifications.clearOlderThanSevenDays`

Manual runs for incident response:

- `npx convex run emailNotifications:retryPendingHourly`
- `npx convex run emailNotifications:clearOlderThanSevenDays "{\"cursor\":null}"`

## Crawl Queue Operations

Useful internal operations:

- stats:
  - `npx convex run crawlQueue:getStats`
- list recent failures:
  - `npx convex run crawlQueue:listFailures "{\"limit\":20}"`
- requeue failed rows:
  - `npx convex run crawlQueue:requeueFailed "{\"limit\":100}"`
- requeue one crawl key:
  - `npx convex run crawlQueue:requeueByCrawlKey "{\"crawlKey\":\"<crawl-key>\"}"`
- cancel queued/running crawls for a company:
  - `npx convex run crawlQueue:cancelByCompanyId "{\"companyId\":\"<company-id>\"}"`

Manual queue kick:

- enqueue from crawl table:
  - `npx convex run crawlQueue:enqueueFromCrawlOptimisation "{\"limit\":200}"`
- run dispatcher once:
  - `npx convex run crawlQueue:runDispatcher`
- run timeout watchdog manually for a lease (debug):
  - `npx convex run crawlQueue:timeoutIfStillRunning "{\"queueId\":\"<queue-id>\",\"workerId\":\"<worker-id>\",\"lockedAt\":<locked-at-ms>}\"`

## Migration/Backfill Pattern

Use internal mutations in `seed.ts` for controlled fixes:

- add helper mutation
- deploy
- run with `npx convex run ...`
- remove helper when no longer needed (if temporary)

Follower-count consistency repair:

- If `companies.followerCount` diverges from `trackedCompanies` (for example after manual DB edits), run:
  - `npx convex run seed:recalculateCompanyFollowerCounts`

User crawl-key history backfill:

- If older `users` rows are missing `generatedCrawlKeys`, run:
  - `npx convex run users:backfillGeneratedCrawlKeys "{\"cursor\":null}"`
- Optional batch size override:
  - `npx convex run users:backfillGeneratedCrawlKeys "{\"cursor\":null,\"batchSize\":200}"`

Job crawl-key backfill:

- If older `jobs` rows are missing `crawlKey`, run:
  - `npx convex run jobs:backfillJobCrawlKeys "{\"cursor\":null}"`
- Optional batch size override:
  - `npx convex run jobs:backfillJobCrawlKeys "{\"cursor\":null,\"batchSize\":200}"`

## Failure Modes

- Schema push error due to invalid index names or narrowing fields too early.
- Looking at wrong dashboard deployment and assuming schema is missing.
- Old generated API types not refreshed because Convex deploy step was skipped.


