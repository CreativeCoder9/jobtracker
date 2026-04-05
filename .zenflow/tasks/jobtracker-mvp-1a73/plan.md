# Full SDD workflow

## Configuration
- **Artifacts Path**: {@artifacts_path} → `.zenflow/tasks/{task_id}`

---

## Agent Instructions

---

## Workflow Steps

### [x] Step: Requirements
<!-- chat-id: 156a752e-ef63-4eb2-be91-88130e2834a3 -->

Create a Product Requirements Document (PRD) based on the feature description.

1. Review existing codebase to understand current architecture and patterns
2. Analyze the feature definition and identify unclear aspects
3. Ask the user for clarifications on aspects that significantly impact scope or user experience
4. Make reasonable decisions for minor details based on context and conventions
5. If user can't clarify, make a decision, state the assumption, and continue

Focus on **what** the feature should do and **why**, not **how** it should be built. Do not include technical implementation details, technology choices, or code-level decisions — those belong in the Technical Specification.

Save the PRD to `{@artifacts_path}/requirements.md`.

### [x] Step: Technical Specification

Create a technical specification based on the PRD in `{@artifacts_path}/requirements.md`.

1. Review existing codebase architecture and identify reusable components
2. Define the implementation approach

Do not include implementation steps, phases, or task breakdowns — those belong in the Planning step.

Save to `{@artifacts_path}/spec.md` with:
- Technical context (language, dependencies)
- Implementation approach referencing existing code patterns
- Source code structure changes
- Data model / API / interface changes
- Verification approach using project lint/test commands


### [x] Step: Planning
<!-- chat-id: b0e3d488-b6c6-4386-9c66-0e3f855f925c -->

Create a detailed implementation plan based on `{@artifacts_path}/spec.md`.

### [x] Step 1: Project Setup
<!-- chat-id: 069fad37-a8c0-4e39-b52c-ffce3295ba71 -->

Initialize the Expo + Convex project scaffold with all required dependencies and configuration files.

- Run `npx create-expo-app@latest jobtracker --template blank-typescript` (or equivalent) in the workspace root if no `package.json` exists yet; otherwise work in-place.
- Ensure `.gitignore` covers `node_modules/`, `.expo/`, `dist/`, `build/`, `.cache/`, `*.log`, `.env`, `.env.local`.
- Install all production dependencies from spec.md §1:
  `expo ~52.0.0`, `expo-router ~4.0.0`, `convex`, `@clerk/clerk-expo`, `@clerk/clerk-react`,
  `expo-notifications`, `expo-linking`, `expo-linear-gradient`, `expo-blur`, `expo-font`,
  `@expo-google-fonts/epilogue`, `@expo-google-fonts/inter`, `@expo/vector-icons`,
  `react-native-safe-area-context`, `react-native-screens`, `react-native-svg`.
- Install dev dependencies: `convex-test`, `vitest`, `@edge-runtime/vm`.
- Create `vitest.config.ts` (spec.md §11).
- Create `app.config.ts` referencing `EXPO_PUBLIC_CONVEX_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
- Create `.env.example` listing all env vars (spec.md §1).
- Run `npx convex dev --once` to initialise `convex/` directory and `convex.json` (skip if already present).

Verification: `npx tsc --noEmit` passes; `npx expo lint` passes.

### [x] Step 2: Design System & UI Primitives
<!-- chat-id: ae996f48-b2f4-4e41-88f2-3da081e4d798 -->

Implement the design token constants and all shared UI components referenced across screens.

- `constants/theme.ts` — export `colors`, `fonts`, `radius`, `ctaGradient` exactly as in spec.md §8.
- `components/ui/Button.tsx` — pill-shaped CTA with `LinearGradient` for primary variant and a ghost border variant; accepts `onPress`, `label`, `variant`, `disabled` props.
- `components/ui/Card.tsx` — `rounded-2xl` (radius.lg), ghost border `rgba(28,27,27,0.1)`, no shadow; wraps children with optional `style` override.
- `components/ui/Tag.tsx` — pill label component used for industry tags, skill tags, and location badges.
- `components/ui/GlassHeader.tsx` — fixed top bar using `BlurView` with `intensity={80}`, `bg-white/80`; accepts `title` and optional right-side element.
- `components/ui/BottomTabBar.tsx` — custom three-tab bar (Dashboard, Discover, Profile) with orange pill active state as in mockups; integrates with Expo Router `router.navigate`.
- Grid texture helper — a reusable `GridSurface` wrapper component (or inline style utility) rendering the 24px grid `ImageBackground` pattern described in spec.md §8.

Verification: Components render in isolation (Storybook not required); `npx tsc --noEmit` passes.

### [x] Step 3: Convex Schema, Auth Config & Root Layout
<!-- chat-id: 304815b4-d3b2-40f8-910d-c5773123284a -->

Wire up Convex + Clerk at the app root and define the full database schema.

- `convex/auth.config.ts` — Clerk JWT provider config (spec.md §3).
- `convex/schema.ts` — Full schema with all six tables (`users`, `companies`, `jobs`, `trackedCompanies`, `jobAlerts`, `savedJobs`) including all indexes and search indexes (spec.md §4).
- `app/_layout.tsx` — Root layout mounting `ClerkProvider` + `ConvexProviderWithClerk` + `useFonts` (Epilogue + Inter) + `Stack` navigator (spec.md §3).
- `app/index.tsx` — Auth guard: checks `useAuth().isSignedIn`; redirects to `/(auth)/sign-in` or `/(tabs)` (uses `<Redirect>`).

Verification: `npx convex dev --once` validates schema and generates `_generated/`; `npx tsc --noEmit` passes.

### [x] Step 4: Auth Screens
<!-- chat-id: 3b7751e2-663a-49d7-a697-b668eb69dc53 -->

Implement sign-in and sign-up screens styled to match the Kinetic Editorial design system, plus the shared user-creation hook.

- `app/(auth)/_layout.tsx` — Auth group stack layout (no tab bar).
- `app/(auth)/sign-in.tsx` — Email/password sign-in using `useSignIn` from `@clerk/clerk-expo`. Uses `Button`, `Card`, and `colors` from theme. On success, redirects to `/(tabs)`.
- `app/(auth)/sign-up.tsx` — Email/password sign-up using `useSignUp`. Handles email verification OTP step. On success, redirects to `/(tabs)`.
- `hooks/useCurrentUser.ts` — On mount, calls `useMutation(api.users.upsertUser)` exactly once (if user doc doesn't yet exist) and returns the current user document from `useQuery(api.users.getMe)`.

Verification: Manual — sign-up flow creates user in Convex; sign-in restores session. `npx tsc --noEmit` passes.

### [x] Step 5: Convex User & Company Backend
<!-- chat-id: ba42e906-6d0f-499d-aa5d-953c96f93250 -->

Implement all user-related and company-related Convex functions and the seed data mutation.

**`convex/users.ts`**
- `upsertUser` (mutation): Creates or updates user doc keyed on `identity.tokenIdentifier`. Returns `Id<"users">`.
- `getMe` (query): Returns user doc for current identity or `null`.
- `updateProfile` (mutation): Updates `targetJobTitle`, `skills`, `locationPreference`, `locationCity`.
- `storePushToken` (mutation): Updates `expoPushToken` on user doc.

**`convex/companies.ts`**
- `list` (query): Returns up to 50 companies, optional `industry` filter arg.
- `search` (query): Uses `withSearchIndex("search_companies", ...)` with `query` string arg; returns up to 20.
- `getById` (query): Returns single company by `Id<"companies">`.
- `getSpotlight` (query): Returns company where `isSpotlight === true`.

**`convex/seed.ts`**
- `seedAll` (internalMutation): Inserts 10 companies (varied industries including Fintech, SaaS, AI/ML, Green Energy) and 25 jobs spread across companies. Idempotent via early return if companies table is non-empty. Calls `api.companies` insert directly (no `createJob` to avoid alert fanout during seed).

**Unit tests — `convex/users.test.ts`**
- `upsertUser` creates user on first call, updates on second.
- `getMe` returns `null` for unauthenticated, returns doc for authenticated.
- `updateProfile` persists all fields correctly.

Verification: `npx vitest run`; `npx tsc --noEmit`.

### [x] Step 6: Convex Tracking, Jobs, Alerts & Notifications Backend
<!-- chat-id: d0e33afc-f844-4415-bd79-c91beabccf76 -->

Implement the core business logic: company tracking, job creation with relevance scoring, alert fanout, saved jobs, and push notification dispatch.

**`convex/trackedCompanies.ts`**
- `track` (mutation): Inserts `trackedCompanies` doc; increments `companies.followerCount` by 1. No-ops if already tracked.
- `untrack` (mutation): Deletes `trackedCompanies` doc; decrements `followerCount` (min 0). No-ops if not tracked.
- `listTrackedByMe` (query): By `by_user` index; joins company docs; returns `Array<Company & { trackedAt }>`.
- `isTracked` (query): Returns boolean for given `companyId`.

**`convex/jobs.ts`**
- `getById` (query): Returns job joined with company doc.
- `listByCompany` (query): Returns up to 20 jobs by `by_company` index, desc by `_creationTime`.
- `createJob` (internalMutation): Inserts job, increments `companies.openRoleCount`, schedules `internal.jobs.fanoutAlerts` via `ctx.scheduler.runAfter(0, ...)`.
- `fanoutAlerts` (internalMutation): Queries all `trackedCompanies` docs for the company (batch 50 via scheduler if > 50 users). For each user: fetch user doc, compute relevance score + match reasons (spec.md §6), if score ≥ 70 insert `jobAlerts` doc (isRead: false). If score ≥ 85 AND `expoPushToken` set, schedule `internal.notifications.sendPushNotification`.
- `adminCreateJob` (mutation): Public-facing; validates args and calls `ctx.runMutation(internal.jobs.createJob, ...)`.

**`convex/jobAlerts.ts`**
- `listMyAlerts` (query): Up to 20 alerts by `by_user` index desc, joined with job + company.
- `listMyUnreadAlerts` (query): Filtered by `isRead: false` via `by_user_and_read` index; limit 5.
- `markRead` (mutation): Sets `isRead: true`; auth-guards that alert belongs to current user.
- `markAllRead` (mutation): Bulk marks all unread alerts read for current user.
- `getAlertCounts` (query): Returns `{ total: number, unread: number }`.

**`convex/savedJobs.ts`**
- `save` / `unsave` mutations; `isSaved` / `listMySaved` queries (spec.md §5).

**`convex/notifications.ts`**
- `"use node"` directive at top.
- `sendPushNotification` (internalAction): POSTs to `https://exp.host/--/api/v2/push/send` with `Authorization: Bearer ${EXPO_PUSH_ACCESS_TOKEN}`.

**Unit tests**
- `convex/trackedCompanies.test.ts`: track increments followerCount; untrack decrements; no-op on double-track.
- `convex/jobs.test.ts`: Relevance scoring for each dimension (title, skills, location); threshold 70 creates alert; threshold 85 schedules push; score < 70 creates no alert.
- `convex/jobAlerts.test.ts`: markRead sets isRead; listMyUnreadAlerts excludes read alerts; getAlertCounts returns correct counts.

Verification: `npx vitest run`; `npx tsc --noEmit`.

### [x] Step 7: Tab Navigation Shell
<!-- chat-id: 7d23caa8-505e-450d-9977-9238d917e76c -->

Implement the tab navigator and connect the custom `BottomTabBar`.

- `app/(tabs)/_layout.tsx` — Expo Router `<Tabs>` with `tabBar` prop pointing to `BottomTabBar`. Configure three tabs: `index` (Dashboard), `discover`, `profile`. Hide the default Expo tab bar header.
- Ensure `app/job/` stack group is outside `(tabs)` so Job Detail pushes as a full-screen stack over the tabs.
- Wire `useCurrentUser` hook at the tab layout level so the user doc is created/fetched once for all child screens.

Verification: Navigate between all three tabs; `npx tsc --noEmit`.

### [x] Step 8: Dashboard Screen
<!-- chat-id: b23a9f52-ff47-4a00-a377-8008828b56bd -->

Implement the JobTracker AI / Dashboard screen with all its sub-components.

**`components/JobAlertCard.tsx`**
- Displays: company logo (`Image`), company name, job title, relevance score as percentage ring (react-native-svg `Circle` with `strokeDasharray`), "New" badge when `isRead === false`, relative time.
- On press: navigates to `app/job/[jobId]` and calls `markRead` mutation.

**`components/TrackedCompanyChip.tsx`**
- Compact horizontal chip: logo + company name + follower count.
- On press: navigates to company's discover card (or no-op for MVP).

**`components/InsightsBento.tsx`**
- 2-column bento grid showing: "Active Leads" (unread alert count) and "Market Edge" (percentage of tracked companies with ≥ 1 relevant open role, computed client-side from alert + company data).

**`app/(tabs)/index.tsx`** (Dashboard screen)
- `GlassHeader` with "JobTracker AI" title.
- `GridSurface` scroll background.
- Welcome / status label using `useCurrentUser`.
- "Highly Relevant Alerts" section: `useQuery(api.jobAlerts.listMyUnreadAlerts)` → `JobAlertCard` list (max 5).
- "Tracked Companies" section: `useQuery(api.trackedCompanies.listTrackedByMe)` → `TrackedCompanyChip` horizontal `FlatList`.
- `InsightsBento` using `useQuery(api.jobAlerts.getAlertCounts)` + tracked company data.

Verification: Seed data visible; real-time update when alert is marked read. `npx tsc --noEmit`.

### [x] Step 9: Discover Screen
<!-- chat-id: fcdeb458-d1dc-4976-9a1a-b61bd5425f53 -->

Implement the Company Discovery screen with search, filter pills, company list, and tracking toggle.

**`components/CompanyCard.tsx`**
- Displays: company logo, name, industry tag, open role count, description excerpt, follower count.
- "Track" / "Tracking" toggle button (calls `track` or `untrack` mutation) with visual state change.
- Uses `useQuery(api.trackedCompanies.isTracked, { companyId })` to determine button state.

**`app/(tabs)/discover.tsx`**
- `GlassHeader`.
- Search `TextInput` with 300ms debounce; switches between `api.companies.search` and `api.companies.list`.
- Industry filter pills row: "All", "Fintech", "SaaS", "AI/ML", "Green Energy", "Sustainability" — drives `industry` arg on `api.companies.list`.
- `FlatList` of `CompanyCard` components.
- Spotlight section below list: `useQuery(api.companies.getSpotlight)` → highlighted `CompanyCard` (or distinct "Spotlight" card variant).

Verification: Search returns filtered results in real-time; tracking toggles and reflects in Dashboard carousel. `npx tsc --noEmit`.

### [x] Step 10: Profile Screen & Push Notifications Hook
<!-- chat-id: 749abf39-36c7-47f1-b016-ed355e9e6e06 -->

Implement the Target Roles profile setup form and the Expo push notification registration hook.

**`hooks/usePushNotifications.ts`**
- Requests `requestPermissionsAsync()` on mount.
- If granted, calls `getExpoPushTokenAsync()` (with `projectId` from `Constants.expoConfig.extra`).
- Calls `useMutation(api.users.storePushToken)` to persist token.
- Returns `{ permissionStatus, token }`.

**`app/(tabs)/profile.tsx`**
- `GlassHeader` with "Your Profile" title.
- "Define Your Target Roles" hero section.
- Controlled form fields bound to `useCurrentUser` data:
  - Target job title (`TextInput`).
  - Skills: tag-cloud showing current skills as `Tag` chips with remove (×) button; `TextInput` + "Add" button to append a skill.
  - Location preference: three radio/pill options — Remote, Hybrid, On-site (with city `TextInput` when On-site selected).
- "Save Profile" `Button` → calls `useMutation(api.users.updateProfile)`.
- Saved Jobs section: `useQuery(api.savedJobs.listMySaved)` shown as a compact list.
- Calls `usePushNotifications()` on mount to register for push.

Verification: Profile saves persist across app restarts; push token stored in Convex. `npx tsc --noEmit`.

### [x] Step 11: Job Detail Screen
<!-- chat-id: 0c014fbe-457d-46c3-bc34-d56e2079fdb7 -->

Implement the full Job Detail stack screen with match ring, match reasons bento, bookmark, and apply action.

**`components/MatchReasonCard.tsx`**
- Bento-style card showing 2–3 bullet reasons from `alert.matchReasons`.
- Header: "Why You're a Match".

**`app/job/[id].tsx`**
- Stack screen (back button header) pushed from Dashboard `JobAlertCard` or Discover `CompanyCard`.
- `useQuery(api.jobs.getById, { jobId: id })` — company logo, title, location, salary, employment type.
- `useQuery(api.jobAlerts.listMyAlerts)` filtered to this job to extract `relevanceScore` + `matchReasons` (displays "–" if no alert exists for this user).
- Relevance score ring (same SVG circle component as `JobAlertCard`).
- `MatchReasonCard` (hidden if no alert).
- Job description + requirements rendered in a bento-grid layout.
- `useQuery(api.savedJobs.isSaved, { jobId: id })` → bookmark icon in header; tap calls `save` or `unsave`.
- Fixed bottom action bar: "Apply Now" button calling `Linking.openURL(job.applicationUrl)`.
- On screen mount: `markRead` mutation called if an unread alert exists for this job.

Verification: All data loads correctly from seed; bookmark state persists; apply opens external URL. `npx tsc --noEmit`; `npx expo lint`.
