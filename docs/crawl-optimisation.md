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
4. Check `crawlOptimisation` by index `by_crawl_key`.
5. Insert crawl row only if not present.
6. Store same `crawlKey` on tracked row.
7. Store `companyId` on crawl row to support company-scoped crawl controls.

On `trackedCompanies.untrack`:

1. Decrement company follower count.
2. If follower count becomes `0`, delete all `crawlOptimisation` rows for that `companyId`.
3. If follower count is still above `0`, keep crawl rows.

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

## Why This Works

- No multi-field dedupe query needed in hot path.
- One-key lookup for both crawl row dedupe and user fanout.
- Easy to evolve by changing key generator in one place.
