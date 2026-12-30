# JobTracker

JobTracker monitors the career pages of companies you follow and alerts you to openings that match your profile. Browse companies and job details as a guest, or sign in to track up to 10 companies, set your preferences, and save jobs.

## How JobTracker uses AI

**TinyFish is the AI web agent that finds job postings.** A scheduled Convex worker sends TinyFish a company's careers URL and a goal containing the target role, seniority, and location preferences. The goal instructs the agent to identify the site's search fields, apply the relevant filters, and return open roles as structured JSON with titles, descriptions, requirements, locations, employment types, any listed salary ranges, and application URLs. [Agent integration](convex/tinyfish.ts)

Convex normalizes and deduplicates the extracted postings. The app then uses **rule-based relevance scoring** to compare each posting with the user's target title, seniority, skills, location, and degree. Scores of 70 or higher can create an in-app alert. Scores of 85 or higher can also trigger push or email when delivery is enabled and configured. [Ingestion](convex/crawlIngestion.ts) · [Relevance scoring](convex/jobs.ts)

## Stack

- **App** — Expo, React Native, and Expo Router for Android, iOS, and web
- **Backend and authentication** — Convex and Clerk
- **Notifications** — Expo Push and Resend
- **Backend tests** — Vitest and convex-test

## Local development

1. Install dependencies with `npm ci`.
2. Use [`.env.example`](.env.example) and the [local development guide](docs/development-workflow.md) to configure Expo, Clerk, and Convex. Set `TINYFISH_API_KEY` in the Convex deployment environment to enable career-page crawling.
3. Run `npx convex dev` and, in a separate terminal, `npm run start`.

See the [engineering handbook](docs/README.md) for architecture, deployment, and testing.
