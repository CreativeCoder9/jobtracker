# Local Development Workflow

## Prerequisites

- Node.js (LTS recommended)
- npm
- Expo tooling (via `npx expo ...`)
- Convex CLI (via `npx convex ...`)

## Setup

1. Install dependencies:
   - `npm install`
2. Create env file from template:
   - `.env` or `.env.local` based on `.env.example`
3. Ensure required variables exist:
   - `EXPO_PUBLIC_CONVEX_URL`
   - `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_JWT_ISSUER_DOMAIN`
4. Push Convex functions/schema:
   - `npx convex dev --once`

## Day-to-Day Commands

- Start Expo:
  - `npm run start`
- Start Android:
  - `npm run android`
- Start iOS:
  - `npm run ios`
- Typecheck:
  - `npx tsc --noEmit`
- Run lint:
  - `npm run lint`
- Run targeted backend test:
  - `npx vitest run convex/trackedCompanies.test.ts`

## Convex Operations (Common)

- List tables:
  - `npx convex data`
- Inspect table rows:
  - `npx convex data <tableName> --limit 20 --format json`
- Run internal maintenance mutation:
  - `npx convex run seed:<functionName>`
  - `npx convex run users:backfillGeneratedCrawlKeys "{\"cursor\":null}"`
  - `npx convex run jobs:backfillJobCrawlKeys "{\"cursor\":null}"`

## Important

After schema or Convex function edits, always run:

- `npx convex dev --once`

Otherwise local TypeScript may compile while deployment still uses old backend definitions.

