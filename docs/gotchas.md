# Gotchas and Pitfalls

## 1) Wrong Deployment in Dashboard

Symptom:

- Table or schema appears missing in Convex dashboard.

Cause:

- Viewing prod while changes were pushed to dev (or vice versa).

Fix:

- Verify with `npx convex data` and `npx convex data --prod`.

## 2) Convex Index Name Limits

Symptom:

- `InvalidIndexName` on `npx convex dev --once`.

Cause:

- Index name exceeds Convex identifier constraints (length/format).

Fix:

- Use shorter index names.

## 3) Schema Narrowing With Existing Data

Symptom:

- Deploy rejected when changing optional -> required fields.

Cause:

- Existing documents do not satisfy new schema.

Fix:

- Backfill first (or clear data in early-stage projects), then narrow schema.

## 4) URL-Like Values in Keys

Symptom:

- CLI commands fail when passing keys containing `|`, `:`, `/`.

Cause:

- Shell escaping/quoting issues, not Convex index issues.

Fix:

- Prefer JSON body args with safe quoting.
- For runtime API calls, keep keys in data payload rather than querystring when possible.

## 5) Track Flow Side Effects

When changing `trackedCompanies.track`, verify all three outcomes still happen:

1. tracked row created (or reused)
2. company follower count adjusted correctly
3. crawl row dedupe/linkage behavior remains correct

## 6) Auth/Profile Race on Early User Actions

Symptom:

- User is signed in but `track` fails with `Not authenticated`.

Cause:

- Convex identity exists but the `users` table row has not been created yet.

Current mitigation:

- `trackedCompanies.track` and `untrack` call `getCurrentUserOrCreate` to auto-bootstrap a missing user row in mutation context.

## 7) Keep Convex Guidelines in Mind

Always check:

- `convex/_generated/ai/guidelines.md`

Especially for:

- validators on functions
- index-based query patterns
- avoiding unbounded `.collect()` in hot paths

## 8) Alert Read UX Is Manual in Job Detail

Current behavior:

- Opening an alert from dashboard no longer auto-marks it read.
- Job detail has an explicit "mark as read" action beside save/bookmark.

When changing alert UX, verify:

1. dashboard unread list does not dismiss alerts on tap
2. job detail mark-read action updates unread counts
3. save/bookmark flow still works independently

## 9) Company Detail Header Must Be Mobile-Only

Symptom:

- No top navigation bar appears on the company detail screen on phones.

Cause:

- `app/company/[id].tsx` overrides route options with `headerShown: false`.
- Mobile content padding (`insets.top + 88`) was compensating for a hidden header.

Fix:

- Use `headerShown: !isDesktop` in `Stack.Screen` options.
- Use regular mobile top spacing (`paddingTop: 14`) so content sits correctly below the native header.

## 10) Dashboard Insights Should Stay Two-Column on Mobile

Symptom:

- Insight cards stack into a single column on phone screens.

Cause:

- Card `minWidth` is too large (for example `260`), so wrapping forces one card per row.

Fix:

- In `components/InsightsBento.tsx`, use a two-column layout with:
  - `flexBasis: "48%"`
  - `flexGrow: 1`
  - a smaller `minWidth` (currently `140`) so cards can fit side-by-side on common mobile widths.

## 11) Auth Layout Changes Must Be Desktop-Only

Symptom:

- Sign-in/sign-up mobile spacing or form flow changes unexpectedly after desktop tuning.

Cause:

- Desktop layout styles were applied directly to shared base styles instead of conditional desktop branches.

Fix:

- In `app/(auth)/sign-in.tsx` and `app/(auth)/sign-up.tsx`, gate desktop presentation with `isDesktop`.
- Keep mobile base styles unchanged; apply desktop changes through conditional style arrays only.
- Keep auth footer links (`New here?` / `Already have an account?`) inside the desktop form column so they center under the form card instead of the full page width.

## 12) Job Fanout Pagination and Skill Regex Safety

Symptom:

- `jobs.fanoutAlerts` slows down as follower count grows, and some users can be skipped/revisited when tracked rows change during fanout.
- Relevance computation can throw for short skills containing regex metacharacters (for example `C++`).

Cause:

- Offset/skip pagination re-scans from the beginning for every batch and is sensitive to list churn.
- Short-skill matching previously built a `RegExp` directly from user skill text.

Fix:

- In `convex/jobs.ts`, paginate tracked followers with Convex cursors (`paginate({ cursor, numItems })`) and schedule the next batch with `continueCursor`.
- Escape regex literals and only use word-boundary regex for short alphanumeric skills; use substring matching for short non-alphanumeric skills like `C++`.

Verification:

1. `npx vitest run convex/jobs.test.ts`
2. Confirm `fanout paginates followers across multiple cursor batches` passes.
3. Confirm `short skill with regex metacharacters is handled safely` passes.

## 13) Custom Target Roles Are Shared and Normalized

Current behavior:

- Users can add custom target roles from Profile when no matching option exists.
- Added roles are shared globally with all users.

Important implementation details:

1. Always normalize role labels before uniqueness checks.
2. Dedupe against both built-in roles (`convex/lib/roles.ts`) and `targetRoles.normalizedLabel`.
3. Store/select by `targetRoleKey`; keep `targetJobTitle` as the canonical display label.
4. Avoid inserting duplicate custom role keys in `targetRoles`.

## 14) Dashboard Alerts Layout Is Desktop-Only Two-Column

Current behavior:

- On desktop (`width >= 768`), unread alerts render in a two-column grid.
- On mobile, unread alerts remain a single-column stacked list.

When tuning alert card spacing or widths:

1. Keep desktop styles scoped to the desktop branch (`isDesktop`) in `app/(tabs)/index.tsx`.
2. Do not apply desktop grid item width to mobile, or cards can become cramped on narrow screens.

## 15) Tabs Must Be Auth-Gated at Layout Level

Symptom:

- Signed-out users can still open `/(tabs)/discover` or `/(tabs)/profile` by direct route.

Cause:

- `app/(tabs)/_layout.tsx` renders the tab navigator without checking auth state.

Fix:

- Add a Clerk auth guard in `app/(tabs)/_layout.tsx`:
  - wait for `isLoaded`
  - redirect to `/(auth)/sign-in` when `!isSignedIn`

This protects all tab routes (dashboard, discover, profile) from direct URL access while signed out.

## 16) Tracked Companies Hard Cap

Current behavior:

- Each user can track at most `10` companies.
- `trackedCompanies.track` throws `TRACK_LIMIT_REACHED` when attempting to track an 11th company.
- UI handlers in `components/CompanyCard.tsx` and `app/company/[id].tsx` translate this into a popup instructing the user to untrack another company first.
- UI also shows explicit popups for track action rate-limit failures (`Too many track actions`) and unexpected tracking failures, instead of failing silently.
- Popups are rendered via in-app centered modal UI (`components/ui/CenteredPopup.tsx`) in both Discover cards and company detail.
- UI also performs a local pre-check (`trackedCompanies.listTrackedByMe`) before calling `track`, so users see the popup even if mutation error propagation is delayed.

When changing track/untrack behavior, verify:

1. Existing tracked company re-track remains idempotent and does not fail at the limit.
2. A new track beyond 10 fails with `TRACK_LIMIT_REACHED`.
3. Frontend still surfaces the popup message in both discover cards and company detail screen.

## 17) Clerk Sign-In Non-Complete Statuses Must Be Handled Explicitly

Symptom:

- Sign-in shows `Sign-in requires additional steps. Please try again.` even with correct credentials.

Cause:

- `signIn.create()` can return multi-step statuses (for example `needs_second_factor` or `needs_new_password`), and treating every non-`complete` status as a generic error blocks valid flows.

Fix:

- In `app/(auth)/sign-in.tsx`:
  - handle `needs_second_factor` with a verification-code UI and `signIn.attemptSecondFactor`.
  - handle `needs_new_password` with clear guidance to `/(auth)/forgot-password`.
  - keep `complete` behavior unchanged (`setActive` + web hard-navigation).

## 18) Forgot Password Flow Depends on Clerk First-Factor Sequence

Current behavior:

- Password reset runs in three stages in `app/(auth)/forgot-password.tsx`:
  1. initialize reset code delivery (`signIn.create` with `strategy: "reset_password_email_code"` and `identifier`)
  2. verify code (`attemptFirstFactor`)
  3. set password (`resetPassword`)

When modifying this flow, verify:

1. `request_code -> verify_code -> set_password` stage transitions still happen in order.
2. Successful completion activates the session and redirects using the same web/native behavior as sign-in.
3. `needs_second_factor` is surfaced clearly (user should continue from sign-in if account enforces MFA).

## 19) Keep Password Recovery Entry Visible on Sign-In

Symptom:

- Users cannot find how to reset password from sign-in.

Cause:

- Recovery link is only in low-visibility footer placement and may be missed.

Fix:

- Keep a prominent in-card `Forgot password?` link in `app/(auth)/sign-in.tsx` under the password field, while retaining footer navigation.

## 20) PWA Service Worker Must Not Cache Convex/Auth API Traffic

Symptom:

- Stale authenticated state, delayed updates, or odd API behavior after adding PWA support.

Cause:

- Overly broad service-worker caching that intercepts non-static network requests.

Fix:

- In `public/service-worker.js`, cache only static shell assets and bundles.
- Do not cache Convex/Clerk API calls; leave those network requests uncached and real-time.

## 21) Clerk Client Trust MFA Requires `prepareSecondFactor` for OTP Delivery

Symptom:

- Production sign-in (for example on Dokploy web) asks for a second-factor code, but no email/SMS OTP arrives.

Cause:

- Clerk can return `needs_second_factor` with a delivery strategy (`email_code` / `phone_code`).
- Calling only `signIn.attemptSecondFactor` is not enough for these strategies; the app must first call `signIn.prepareSecondFactor` to trigger code delivery.

Fix:

- In `app/(auth)/sign-in.tsx`:
  - when status is `needs_second_factor`, choose a supported strategy.
  - for `email_code` and `phone_code`, call `signIn.prepareSecondFactor({ strategy })` before showing code input.
  - then submit user input via `signIn.attemptSecondFactor`.
  - keep `totp` and `backup_code` flow unchanged (no delivery step).
