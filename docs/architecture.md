# Architecture Overview

## High-Level

JobTracker is a mobile-first app where users:

1. Explore companies and job pages without mandatory login
2. Sign in with Clerk to unlock personalized features
3. Track companies
4. Set profile preferences (role, level, location)
5. Receive relevance-ranked job alerts

## App Layers

- UI/App routing: `app/` and `components/`
- Client data access: `useQuery` and `useMutation` via Convex React client
- Backend logic: `convex/*.ts`
- Persistence: Convex tables in `convex/schema.ts`
- Web app shell/PWA files: `public/index.html`, `public/manifest.webmanifest`, `public/service-worker.js`

## Routing Structure

- Root providers/layout: `app/_layout.tsx`
- Auth routes: `app/(auth)/...`
  - Includes `sign-in.tsx`, `sign-up.tsx`, and `forgot-password.tsx`.
- Main tabs: `app/(tabs)/index.tsx`, `discover.tsx`, `jobs.tsx`, `profile.tsx`
- Desktop navigation uses `components/ui/DesktopSidebar.tsx`, with the app version label pinned at the bottom of the sidebar.
- `/home` and `app/(tabs)/home.tsx` were removed; use `/(tabs)` as the dashboard entry route.
- Job details: `app/job/[id].tsx`
- Company relevant-jobs view: `app/company/[id].tsx`
- Saved jobs are surfaced at the top of the Jobs tab (`app/(tabs)/jobs.tsx`) when at least one bookmark exists; each item deep-links to `/job/[id]`.

## Web PWA Layer

- Web template is customized via `public/index.html` (Expo single-page web output template).
- Installability is enabled with:
  - Web App Manifest at `public/manifest.webmanifest`
  - app icons at `public/icons/icon-192.png` and `public/icons/icon-512.png`
  - manifest + theme metadata tags in `public/index.html`
- Offline/app-shell behavior:
  - `public/service-worker.js` registers from `public/index.html`
  - service worker caches only static shell/bundle assets (`/_expo`, `/assets`, `/icons`) and does not cache API requests.

## Auth + Backend Integration

- Clerk provides user identity in client and server contexts.
- Convex uses JWT validation configured in `convex/auth.config.ts`.
- `useCurrentUser` ensures a Convex `users` row exists for signed-in Clerk users.
- App routing is guest-first:
  - `app/index.tsx` sends both signed-in and signed-out users to `/(tabs)` (dashboard route). Dashboard itself renders guest or authenticated content based on auth state.
  - `app/(tabs)/_layout.tsx` no longer globally blocks tabs for signed-out users.
- Auth is enforced only where required:
  - `app/(tabs)/index.tsx` (dashboard) is accessible to signed-out users and renders a guest onboarding/landing experience.
  - `app/(tabs)/profile.tsx` redirects signed-out users to `/(auth)/sign-in`.
  - Auth-required actions (track, save, mark-read, push-token registration) redirect or no-op safely when signed out.
- Post-auth consistency behavior:
  - After successful sign-in/sign-up verification on web, auth screens perform a hard browser navigation to `/` so Convex/Clerk state is fully rehydrated before loading tabs.
  - Native keeps standard in-app route replacement to `/(tabs)`.
- Sign-in state handling:
  - `app/(auth)/sign-in.tsx` now handles Clerk multi-step statuses explicitly instead of treating all non-`complete` states as generic failure.
  - Sign-in also exposes a prominent in-card `Forgot password?` link to `/(auth)/forgot-password` (in addition to the footer link) so recovery is always discoverable.
  - `needs_second_factor` renders an in-form verification code step and calls `signIn.attemptSecondFactor`.
  - For `email_code` and `phone_code` second-factor strategies, sign-in now explicitly calls `signIn.prepareSecondFactor` first so Clerk actually dispatches the OTP before code entry.
  - `needs_new_password` shows explicit guidance to continue via `/(auth)/forgot-password`.
- Forgot password flow (`app/(auth)/forgot-password.tsx`):
  - Step 1: collect email and initialize reset with `signIn.create({ strategy: "reset_password_email_code", identifier })`.
  - Step 2: verify reset code via `signIn.attemptFirstFactor`.
  - Step 3: set new password via `signIn.resetPassword`.
  - If password reset returns `complete`, the screen activates the new session and navigates exactly like sign-in/sign-up (hard navigation on web, route replace on native).

### Dashboard Guest Experience

- Guests can open dashboard (`app/(tabs)/index.tsx`) without authentication.
- For guests, dashboard content is replaced with AI-agent positioning content:
  - value proposition framed as "JobTracker AI tracks your dream jobs for you"
  - core feature highlights focused on always-on monitoring, prioritization, and action-ready alerts
  - simple 3-step get-started flow (profile, tracking activation, AI-ranked matches)
  - CTA to launch personalization and CTA to explore Discover
- Signed-in users continue to use the onboarding gate + full dashboard behavior.

## Core Backend Domains

- `users.ts`: profile/preferences plus shared custom target-role creation/dedupe
- `companies.ts`: company discovery/search
- `trackedCompanies.ts`: tracking/untracking and crawl-key linkage
- `jobs.ts`: job records and alert fanout
- `jobAlerts.ts`: alert listing and read state
- `savedJobs.ts`: user bookmarks
- `notifications.ts`: push notifications
- `seed.ts`: internal seed and maintenance helpers

## Critical Data Flows

### Track Company Flow

1. User taps `Track` in Discover.
2. `trackedCompanies.track` enforces a hard cap of 10 tracked companies per user.
3. If the cap is exceeded, client pre-check (`listTrackedByMe.length >= 10`) shows a centered in-app popup immediately, and backend still enforces the cap by throwing `TRACK_LIMIT_REACHED` as the source of truth.
4. `trackedCompanies.track` creates/keeps a tracked row.
5. A deterministic `crawlKey` is generated.
6. The generated `crawlKey` is appended to `users.generatedCrawlKeys` (deduped).
7. `crawlOptimisation` row is upserted by `crawlKey` (dedupe).
8. `trackedCompanies` row stores the same `crawlKey`.

### New Job Alert Flow

1. Internal job creation runs `jobs.createJob`.
2. Jobs now persist a job-level `crawlKey` in `jobs` for crawl-source traceability and direct lookup.
3. `jobs.fanoutAlerts` computes per-user relevance (role, skills, position level, location, degree).
4. Alerts above threshold are inserted.
5. Very high relevance can schedule push notification action.
6. Very high relevance can also enqueue an email notification through Resend when:
   - the user has an email address, and
   - `emailNotificationsEnabled` is not disabled.
7. Users can control this behavior from Profile (`app/(tabs)/profile.tsx`) via the Email Notifications toggle.
8. Maintenance crons manage reliability and retention:
   - hourly retry for pending email notifications.
   - weekly cleanup of email notification rows older than seven days.

### Company Card -> Relevant Jobs View

1. User taps a company card in Discover.
2. App navigates to `app/company/[id].tsx`.
3. Screen reads existing data only:
   - `companies.getById`
   - `jobs.listRelevantByCompanyForMe`
4. For signed-in users, each company job is scored by relevance and only jobs with score `> 50` are shown.
5. Section label is `Available Relevant Positions`.
6. Each job card includes the same relevance percentage ring treatment used on dashboard alerts.
7. If the user is signed out, an empty state prompts them to sign in to view relevant positions.
8. If signed in and no matching jobs exist, an empty state explains that only profile-relevant roles are shown.

### Jobs Tab (Professional Job Board)

1. User opens `app/(tabs)/jobs.tsx`.
2. Screen calls `savedJobs.listMySaved` and `jobs.listByMyCrawlKeys`.
3. The pipeline header card (`Opportunity Pipeline` / `Your Job Board`) renders first.
4. A `Saved Jobs` section renders directly below that header card.
5. If no saved jobs exist, the section shows a highlighted `No saved jobs found` empty state.
6. Screen then renders grouped tracked-company jobs.
7. Backend loads:
   - current user
   - followed companies (`trackedCompanies.by_user`)
   - user crawl-key history (`users.generatedCrawlKeys`)
8. For each followed company, backend loads recent jobs and keeps only rows where `jobs.crawlKey` matches the user's tracked-key set.
9. UI renders grouped company sections in a professional job-board format, with job cards that deep-link to `app/job/[id].tsx`.

### Dashboard Insights Semantics

- `Insights` contains:
  - `Active Leads`: unread alert count for the signed-in user.
  - `Market Edge`: percentage of tracked companies that currently have at least one alert for the user.
- Both metrics now include helper copy in the UI:
  - `Active Leads`: explains it is the unread alert workload.
- `Market Edge`: explains it is tracked-company coverage for relevant opportunities.

### Dashboard Onboarding Gate

- The dashboard (`app/(tabs)/index.tsx`) now keeps the onboarding-only widget visible until both requirements are completed:
  - Profile is updated (role/preferences signal fields are present).
  - Tracked companies count reaches at least `1`.
- In this gated state, alert cards, tracked companies strip, insights, and the regular dashboard hero are hidden.
- The onboarding widget provides direct actions to:
  - open Profile and complete role/preferences setup.
  - open Discover and track companies until progress reaches `1/1`.
- The widget includes `Skip onboarding`, which hides onboarding for the current session.
  - On web, this is persisted in `sessionStorage` and keyed by the active Clerk auth session id.
  - A browser refresh keeps skip behavior for that same signed-in session.
  - After sign-out/sign-in (new auth session), onboarding is shown again unless completion requirements are met.
- On first load, onboarding/dashboard rendering waits until profile + tracked-company queries resolve, showing a neutral loading state to avoid onboarding flicker.

### Custom Target Role Flow

1. User types at least 3 characters in Profile role search (`app/(tabs)/profile.tsx`).
2. If no existing role matches, user can add a custom role.
3. `users.addCustomTargetRole` normalizes the label and dedupes against:
   - built-in roles in `convex/lib/roles.ts`
   - existing `targetRoles` rows by normalized label
4. Unique custom roles are inserted into `targetRoles` and become visible to all users through `users.listTargetRoles`.
5. User profile stores the resulting `targetRoleKey` and canonical `targetJobTitle` label.

### Job Detail Content Formatting

- Role overview and requirements text in `app/job/[id].tsx` are normalized before rendering.
- The formatter removes bullet/numbered list markers from scraped descriptions/requirements and renders clean paragraph blocks with visual spacing.
- When scraped content arrives as a single dense block, it is segmented by full stops into sentence-level blocks, with abbreviation normalization (for example `e. g.` -> `e.g.`) to avoid bad breaks.

### Relevance Ring Color Rules

- Relevance circles are standardized via `constants/relevance.ts` across dashboard alerts, company relevant-jobs, and job detail.
- Threshold mapping:
  - `<= 50%`: brown (`colors.outline`)
  - `51% - 80%`: red (`colors.primaryContainer`)
  - `> 80%`: blue (`colors.secondaryContainer`)
