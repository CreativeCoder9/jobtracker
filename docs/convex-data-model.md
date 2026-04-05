# Convex Data Model

Source of truth: `convex/schema.ts`

## Tables

### `users`

Stores identity mapping (`tokenIdentifier`) and profile preferences used for ranking:

- role targeting
- degree
- skills
- position level
- location preference
- generated crawl keys history (`generatedCrawlKeys`)
- Expo push token
- email notification preference (`emailNotificationsEnabled`, defaults true for new users)

Key index:

- `by_token_identifier`

### `companies`

Discoverable companies with metadata:

- name, industry, description
- career page URL
- follower count, open role count

Key indexes:

- `by_name`
- full-text `search_companies`

### `trackedCompanies`

Tracks user-company follows and links to crawl rows:

- `userId`
- `companyId`
- `crawlKey` (deterministic linkage key)

Key indexes:

- `by_user`
- `by_company`
- `by_user_and_company`
- `by_crawl_key`

### `jobs`

Company job postings:

- `companyId`, `crawlKey`, title, description, requirements
- location, salary, employment type, application URL

Key index:

- `by_company`
- `by_crawl_key`

### `jobAlerts`

Personalized alert records:

- `userId`, `jobId`, `companyId`
- `relevanceScore`, `matchReasons`, `isRead`

Key indexes:

- `by_user`
- `by_user_and_read`
- `by_user_and_job`

### `emailNotifications`

Tracks email delivery attempts for job alerts:

- `userId`, `jobId`, `companyId`
- `status` (`pending | sent | failed`)
- provider metadata (`providerMessageId`)
- operational fields (`lastError`, `lastAttemptAt`)

Key indexes:

- `by_user`
- `by_status`
- `by_user_and_job`

### `savedJobs`

Job bookmarks per user:

- `userId`, `jobId`

Key indexes:

- `by_user`
- `by_user_and_job`

### `targetRoles`

Shared custom target-role options created by users:

- `key` (normalized key used in `users.targetRoleKey`)
- `label` (display label shown in role pickers)
- `normalizedLabel` (dedupe key for uniqueness checks)
- `createdByUserId`

Key indexes:

- `by_key`
- `by_normalized_label`

### `crawlOptimisation`

Rows used by the crawl/request pipeline:

- `companyId`
- `companyName`
- `crawlKey`
- crawl parameters (`crawlurl`, role, position, location fields)

Key indexes:

- `by_companyname`
- `by_company_id`
- `by_crawl_key`

### `crawlQueue`

Operational crawl execution queue:

- `crawlKey`, `companyId`
- `status` (`pending | running | completed | failed | cancelled`)
- lease/retry fields: `attempt`, `nextRunAt`, `lockedAt`, `workerId`, `lastError`, `lastRunAt`
- observability field: `resultCount`

Key indexes:

- `by_crawl_key`
- `by_status_and_nextRunAt`
- `by_company_id`

## Relationship Notes

- `trackedCompanies.crawlKey` links users to `crawlOptimisation.crawlKey`.
- `crawlOptimisation.companyId` is kept so crawls can be managed by company lifecycle (for example, stop when follower count reaches zero).
- This linkage enables reverse lookup from crawl result to impacted users.
- `crawlKey` generation lives in `convex/lib/crawlKey.ts`.
- `crawlQueue.crawlKey` links execution state back to `crawlOptimisation` and tracked-user fanout.
- `users.targetRoleKey` can now point to either built-in roles from `convex/lib/roles.ts` or shared custom roles from `targetRoles`.
