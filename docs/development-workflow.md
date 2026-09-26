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

## Android Local Builds

- Android package name:
  - `tech.uniclick.jobtracker`
- Generate native Android project files when needed:
  - `npx expo prebuild --platform android`
- Build a local debug APK:
  - `cd android`
  - `.\gradlew.bat assembleDebug`
- Debug APK output:
  - `android\app\build\outputs\apk\debug\app-debug.apk`

### Android Build Troubleshooting

- Keep transitive Expo native modules aligned with the repo's Expo SDK.
- The app is on Expo SDK 54 with React 19.1.0 and React Native 0.81.5.
- Use `npx expo install --check` and `npx expo-doctor` after dependency changes.
- Clerk is pinned to `@clerk/clerk-expo@2.17.0` and `@clerk/clerk-react@5.53.6` because newer Clerk React 5.61.x peers require React 19.1.4+, while Expo SDK 54 expects React 19.1.0.
- `app.config.ts` sets `newArchEnabled: false` so the SDK upgrade is not coupled to a New Architecture migration.
- If Gradle fails with `Plugin [id: 'expo-module-gradle-plugin'] was not found`, check for incompatible newer Expo native modules:
  - `npm ls expo-auth-session expo-web-browser expo-modules-core`
  - `npx expo install expo-auth-session expo-web-browser`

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

