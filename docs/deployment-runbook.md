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
3. Smoke check critical table:
   - `npx convex data crawlOptimisation --limit 5 --format json`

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
