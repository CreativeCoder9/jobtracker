# Convex REST API for Postman

This project already exposes its public Convex queries and mutations over Convex's built-in HTTP API, so you do not need a separate Express or Next.js REST layer to call the backend from Postman.

The importable OpenAPI document for this repo lives at [convex-openapi.yaml](/mnt/c/Users/suman/DevDrive/jobtracker/docs/convex-openapi.yaml).

## What To Import Into Postman

1. In Postman, choose `Import`.
2. Import [convex-openapi.yaml](/mnt/c/Users/suman/DevDrive/jobtracker/docs/convex-openapi.yaml).
3. Set the server URL to your Convex deployment URL.

Recommended Postman variables:

- `CONVEX_URL` = your deployment URL, for example `https://your-deployment.convex.cloud`
- `CLERK_BEARER_TOKEN` = a Clerk JWT for a signed-in user when you want authenticated responses

## How Requests Work

All public functions in this app can be called through Convex's HTTP endpoint format:

- `POST {{CONVEX_URL}}/api/run/<module>/<function>`

Every request body should look like:

```json
{
  "args": {},
  "format": "json"
}
```

Every response comes back in Convex's envelope:

```json
{
  "status": "success",
  "value": {}
}
```

On failure:

```json
{
  "status": "error",
  "errorMessage": "Not authenticated"
}
```

## Auth In Postman

For authenticated mutations and personalized queries, send:

```http
Authorization: Bearer {{CLERK_BEARER_TOKEN}}
Content-Type: application/json
```

Guest-safe queries such as `companies.list`, `companies.search`, and `companies.getSpotlight` can be called without a bearer token.

Queries that are personalized but tolerant of missing auth return fallback values instead of throwing:

- `users.getMe` returns `null`
- `trackedCompanies.listTrackedByMe` returns `[]`
- `savedJobs.listMySaved` returns `[]`
- `jobAlerts.getAlertCounts` returns `{ "total": 0, "unread": 0 }`

## Main Config/Profile Endpoints

These are the config mutations you were asking about:

- `POST {{CONVEX_URL}}/api/run/users/getMe`
- `POST {{CONVEX_URL}}/api/run/users/upsertUser`
- `POST {{CONVEX_URL}}/api/run/users/updateProfile`
- `POST {{CONVEX_URL}}/api/run/users/listTargetRoles`
- `POST {{CONVEX_URL}}/api/run/users/addCustomTargetRole`
- `POST {{CONVEX_URL}}/api/run/users/storePushToken`

Most profile/preferences work should go through `users.updateProfile`.

Example:

```http
POST {{CONVEX_URL}}/api/run/users/updateProfile
Authorization: Bearer {{CLERK_BEARER_TOKEN}}
Content-Type: application/json
```

```json
{
  "args": {
    "firstName": "Suman",
    "lastName": "Kumar",
    "targetRoleKey": "software-engineer",
    "degree": "B.Tech Computer Science",
    "positionLevel": "senior",
    "skills": ["TypeScript", "React", "Node.js"],
    "locationPreference": "remote",
    "locationCity": "Bengaluru",
    "locationCountry": "India",
    "emailNotificationsEnabled": true
  },
  "format": "json"
}
```

## Full Public API Surface

The OpenAPI file includes the current public Convex functions in this repo:

- `users.upsertUser`
- `users.getMe`
- `users.listTargetRoles`
- `users.addCustomTargetRole`
- `users.updateProfile`
- `users.storePushToken`
- `companies.list`
- `companies.search`
- `companies.getById`
- `companies.getSpotlight`
- `companies.listIndustries`
- `jobs.getById`
- `jobs.listByCompany`
- `jobs.listRelevantByCompanyForMe`
- `jobs.listByMyCrawlKeys`
- `jobs.getByCrawlKey`
- `trackedCompanies.track`
- `trackedCompanies.untrack`
- `trackedCompanies.listTrackedByMe`
- `trackedCompanies.isTracked`
- `savedJobs.save`
- `savedJobs.unsave`
- `savedJobs.isSaved`
- `savedJobs.listMySaved`
- `jobAlerts.listMyAlerts`
- `jobAlerts.listMyUnreadAlerts`
- `jobAlerts.getMyAlertForJob`
- `jobAlerts.markRead`
- `jobAlerts.markAllRead`
- `jobAlerts.getAlertCounts`

## Notes And Limits

- Convex document ids such as `companyId`, `jobId`, and `alertId` must be real ids from the target table.
- All Convex HTTP calls here use `format: "json"`.
- Internal Convex functions are intentionally not exposed.
- The helper command for auto-generating an OpenAPI spec from the deployment was attempted during this task, but it hung in this environment, so this checked-in spec was assembled directly from the repo's public function definitions instead.
