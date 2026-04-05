# Deployment Runbook

## Deploy Targets

This repo commonly uses separate Convex deployments:

- Dev deployment (active during local development)
- Prod deployment (`--prod`)

## Verify Active Deployment

1. Check env files:
   - `.env`
   - `.env.local`
2. Confirm `CONVEX_DEPLOYMENT` and `EXPO_PUBLIC_CONVEX_URL`.
3. Verify from CLI:
   - `npx convex data`

## Email Notification Configuration (Resend)

Required environment variables for Convex functions:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (for example `alerts@yourdomain.com`)
- `APP_BASE_URL` (used to build job links in emails; for example your web app base URL)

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

## Failure Modes

- Schema push error due to invalid index names or narrowing fields too early.
- Looking at wrong dashboard deployment and assuming schema is missing.
- Old generated API types not refreshed because Convex deploy step was skipped.
