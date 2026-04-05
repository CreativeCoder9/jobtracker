# Crawl Optimisation Flow

## Purpose

`crawlOptimisation` stores crawl request context in a deduplicated form and is linked to tracked users using `crawlKey`.

## `crawlKey` Strategy

`crawlKey` is deterministic and normalized:

- built from company id + crawl params
- lowercase and whitespace-normalized
- delimiter-joined string

Implementation:

- `convex/lib/crawlKey.ts`

## Write Path

On `trackedCompanies.track`:

1. Resolve current user and company.
2. Build crawl inputs from:
   - company name/career page URL
   - user target role, level, location preferences
3. Generate `crawlKey`.
4. Append `crawlKey` to `users.generatedCrawlKeys` if not already present.
5. Check `crawlOptimisation` by index `by_crawl_key`.
6. Insert crawl row only if not present.
7. Store same `crawlKey` on tracked row.
8. Store `companyId` on crawl row to support company-scoped crawl controls.
9. Schedule incremental enqueue for this `crawlKey` (`crawlQueue.enqueueIncremental`).
10. Trigger dispatcher immediately (`crawlQueue.runDispatcher`) so crawl starts without waiting for periodic enqueue.
11. Freshness gate: if queue row for that `crawlKey` is `completed` with `resultCount > 0` and last run is within 6 hours, skip enqueue/dispatch.

On `trackedCompanies.untrack`:

1. Decrement company follower count.
2. If follower count becomes `0`, delete all `crawlOptimisation` rows for that `companyId`.
3. If follower count becomes `0`, cancel queued/running crawl queue rows for that company (`crawlQueue.cancelByCompanyId`).
4. If follower count is still above `0`, keep crawl rows.

## Reverse Lookup Path

When a crawl result comes back with a `crawlKey`:

1. Query `trackedCompanies` by index `by_crawl_key`.
2. Collect `userId`s to notify.

Helper query:

- `trackedCompanies.listTrackedUserIdsByCrawlKey` (internal query)

## TinyFish Test Call

There is an internal action for first-pass API testing:

- `internal.tinyfish.runCrawlByKey`

Behavior:

1. Loads the crawl row by `crawlKey`.
2. Builds a strict JSON-output prompt for jobs extraction.
3. Calls TinyFish `/run` with `url` and `goal`.
4. Returns request + provider response payload for inspection.

Prompt behavior notes:

- Agent must verify what each input field is for before typing.
- Agent must not place role text in location fields (or vice versa).
- If separate role + location fields exist, fill both then submit once.
- If only one search field exists, combine role + location and submit once.

Required env vars:

- `TINYFISH_API_KEY`
- optional `TINYFISH_BASE_URL` (defaults to `https://agent.tinyfish.ai/v1/automation`)

Example run:

- `npx convex run tinyfish:runCrawlByKey "{\"crawlKey\":\"<your-crawl-key>\"}"`

## Production Crawl Queue Pipeline

Implemented modules:

- `convex/crawlQueue.ts`
- `convex/crawlWorker.ts`
- `convex/crawlIngestion.ts`
- `convex/crons.ts`

Queue behavior:

1. `crawlQueue.enqueueFromCrawlOptimisation` upserts queue rows by `crawlKey`.
2. `crawlQueue.enqueueFullSweep` re-enqueues crawl rows for daily recrawl only when at least one `trackedCompanies` row exists for that `crawlKey`.
3. During full sweep, orphaned crawl keys (no tracked users) are cleaned up:
   - delete `crawlOptimisation` row
   - delete matching `crawlQueue` row (if present)
4. `crawlQueue.leasePending` leases only `pending` rows due at `nextRunAt` and enforces a global max of `2` running rows.
5. `crawlQueue.runDispatcher` schedules a 5-minute watchdog for each leased row, then processes leased rows (max 2 per invocation).
6. `crawlQueue.timeoutIfStillRunning` requeues a job only if the same lease is still running after 5 minutes.
7. `crawlQueue.reapStaleLocks` requeues stuck `running` rows as backup recovery.

Worker behavior (`crawlWorker.runOne`):

- loads queue row
- cancels crawl if company missing or `followerCount <= 0`
- calls TinyFish by `crawlKey`
- normalizes jobs and ingests via `crawlIngestion.ingestJobsFromCrawl`
- marks queue row `completed`, `pending` (retry), `failed`, or `cancelled`

Ingestion behavior:

- dedupe/upsert fingerprint is:
  - `companyId + normalized title + normalized location + normalized employmentType`
- each ingested job is assigned a persisted job-level crawl key in `jobs.crawlKey`,
  derived from the crawl request key + normalized job fingerprint.
- Convex `_id` remains the primary row id.
- fanout uses `trackedCompanies.listTrackedUserIdsByCrawlKey(crawlKey)`.
- alert writes are idempotent via `jobAlerts.by_user_and_job`.

Cron schedule:

- every minute: dispatcher
- every 30 minutes: stale lock reaper (backup safety net)
- daily 02:15: full sweep

## Why This Works

- No multi-field dedupe query needed in hot path.
- One-key lookup for both crawl row dedupe and user fanout.
- Easy to evolve by changing key generator in one place.
