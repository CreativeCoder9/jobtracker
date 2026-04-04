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
