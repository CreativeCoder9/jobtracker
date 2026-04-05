# Product Requirements Document — JobTracker MVP ("Kinetic Job")

## 1. Overview

**Product Name:** Kinetic Job  
**Platform:** Mobile — React Native (Expo), iOS & Android  
**Backend:** Convex (real-time reactive backend)  
**Goal:** Give ambitious job seekers a single place to track their dream companies and receive instant, relevance-scored alerts the moment those companies post new roles that match their profile.

---

## 2. Problem Statement

Job seekers who target specific companies currently have no reliable way to be notified the moment a new relevant role goes live. They resort to manually checking career pages or setting up generic job-board email alerts that are noisy and imprecise. The result: missed opportunities and wasted effort sorting through irrelevant postings.

---

## 3. Target Users

**Primary:** Mid-career professionals (3–10 years experience) actively conducting a focused job search at specific companies they admire — "dream job" hunters rather than bulk applicants.

**Secondary:** Early-career professionals building a shortlist of companies they want to join in 1–2 years.

---

## 4. Goals & Success Criteria

| Goal | Metric |
|---|---|
| Users track companies they care about | ≥ 3 companies tracked per active user |
| Users receive relevant job alerts | Alert relevance score ≥ 80% based on user profile |
| Users engage with alerts | ≥ 50% of alerts are opened/tapped |
| Users complete their profile | ≥ 80% of registered users complete the target-roles form |

---

## 5. Scope — MVP

### In Scope
- User onboarding & profile setup (target role, skills, location)
- Company discovery (search + curated recommendations)
- Company tracking (follow/unfollow companies)
- Job listing ingestion (admin-seeded job data in Convex for MVP)
- Relevance scoring of job listings against user profile
- Dashboard with active alerts and tracked company list
- Job detail screen with match rationale
- In-app notifications / alert feed (real-time via Convex subscriptions)
- Push notifications (Expo push) for new highly-relevant job alerts

### Out of Scope (post-MVP)
- External job board API integration (LinkedIn, Greenhouse, Lever)
- Direct in-app job application
- Social/sharing features
- Company reviews or ratings
- Multi-language support

---

## 6. User Stories

### Onboarding & Profile

**US-01 — Sign up / Sign in**  
As a new user, I want to create an account or sign in so that my data is persisted across sessions.  
_Acceptance:_ User can authenticate via email/password or a social OAuth provider (e.g., Google). After first login, they are directed to the profile setup screen.

**US-02 — Define Target Roles**  
As a user, I want to specify my desired job title, key skills, and preferred location so the system can personalise my experience.  
_Acceptance:_ Form accepts a free-text job title, a tag-based skill list (add/remove individually), and a location preference (Remote Worldwide, Hybrid, On-site + city). Data is saved and can be updated at any time from the Profile tab.

### Company Discovery & Tracking

**US-03 — Discover Companies**  
As a user, I want to browse and search a catalogue of companies so I can find companies I'm interested in.  
_Acceptance:_ Discover screen shows a list of companies with name, industry, open role count, and description. A search bar filters by company name or industry. Filter pills narrow by industry category (Fintech, SaaS, AI/ML, Green Energy, Sustainability, etc.). A "Spotlight" featured company section is shown below the list.

**US-04 — Track a Company**  
As a user, I want to follow/track a company so I receive alerts when they post relevant roles.  
_Acceptance:_ Each company card has a "Track" button. Tapping it adds the company to the user's tracked list and shows visual confirmation. A second tap (or untrack action) removes it. The tracked company appears on the Dashboard's "Tracked Companies" horizontal carousel.

**US-05 — View Tracked Companies**  
As a user, I want to see all the companies I'm tracking so I can manage my list.  
_Acceptance:_ Dashboard shows a horizontally-scrollable row of tracked company cards (logo + name + follower count). A "View All" link leads to a full-screen list. The Discover screen marks already-tracked companies distinctly (e.g., button changes to "Tracking").

### Job Alerts & Relevance

**US-06 — Receive Relevant Job Alerts**  
As a user, I want to be notified when a tracked company posts a job that matches my profile so I can act quickly.  
_Acceptance:_ When a new job is created in the system for a tracked company, the system calculates a relevance score against the user's profile. If the score is ≥ 70%, the job appears in the "Highly Relevant Alerts" section of the Dashboard. The user also receives an Expo push notification with the job title and company name.

**US-07 — View Job Details**  
As a user, I want to see the full details of a job listing so I can evaluate it before applying.  
_Acceptance:_ Tapping a job card navigates to the Job Detail screen showing: company logo, job title, match percentage, company name, location, salary range, employment type, an AI-generated "Why You're a Match" section (2–3 bullet points based on profile overlap), job description, and key requirements in a bento grid.

**US-08 — Save / Bookmark a Job**  
As a user, I want to bookmark a job so I can revisit it later.  
_Acceptance:_ Job Detail screen has a bookmark icon button. Tapped state saves the job to a "Saved" list accessible from the Profile tab. (Saved list display is MVP scope; a dedicated Saved screen is post-MVP.)

**US-09 — Apply to a Job**  
As a user, I want to tap "Apply Now" to be taken to the job's application page.  
_Acceptance:_ "Apply Now" button opens the job's external application URL in the device browser via `Linking.openURL`.

### Dashboard & Insights

**US-10 — Dashboard Overview**  
As a user, I want a single glanceable screen that shows me my active alerts and tracked companies.  
_Acceptance:_ Dashboard displays: a welcome/status header, a "Highly Relevant Alerts" section (showing only unread/new alerts first, max 5), and a "Tracked Companies" carousel. A 2-column bento grid shows summary stats (e.g., total active leads, a personalised market edge metric).

**US-11 — Mark Alerts as Read**  
As a user, I want alerts to be marked as seen after I view them so the "New" badge clears.  
_Acceptance:_ Tapping a job alert card marks it as read. The "New" badge/tag on the card disappears. The count shown in the section header updates accordingly.

### Push Notifications

**US-12 — Enable Push Notifications**  
As a user, I want to opt in to push notifications so I get notified even when the app is in the background.  
_Acceptance:_ On first login (or after profile setup), the app requests push notification permission via Expo Notifications. If granted, the Expo push token is stored in the user's Convex record. When a new highly-relevant alert is generated, a push notification is dispatched via Convex scheduled actions calling the Expo push API.

---

## 7. Screens & Navigation

### Navigation Structure
The app uses a **bottom tab bar** with three tabs:

| Tab | Icon | Screen |
|---|---|---|
| Dashboard | `dashboard` | JobTracker AI (home feed) |
| Discover | `search` | Company discovery & search |
| Profile | `person` | Target roles setup + settings |

The active tab uses the primary orange pill style. Job Details is a stack screen pushed from Dashboard or Discover.

### Screen Inventory
1. **Splash / Auth** — Sign-in / Sign-up (not in mockups; standard Expo auth flow)
2. **Dashboard** — JobTracker AI (see mockup: `mockups/dashboard/`)
3. **Discover** — Company Discovery (see mockup: `mockups/discover_companies/`)
4. **Profile / Target Roles** — Define Your Target Roles (see mockup: `mockups/set_target_jobs/`)
5. **Job Detail** — Full job listing view (see mockup: `mockups/job_details/`)

---

## 8. Design System

All UI must adhere to the **Kinetic Editorial** design system documented in `DESIGN.md`. Key constraints:

- **Primary color:** `#af271c` (cinnabar red-orange)
- **Secondary color:** `#00668a` (deep sky blue)
- **Background texture:** `grid-surface` linear-gradient at 24px grid
- **Typography:** `Epilogue` (headlines — UPPERCASE, bold, tight line-height), `Inter` (body)
- **CTA buttons:** pill-shaped (`rounded-full`), `bg-cta` gradient (`#d24031 → #af271c`)
- **Cards:** `rounded-2xl`, ghost border (`rgba(28,27,27,0.1)`), no drop shadows
- **Header:** fixed, glassmorphism (`bg-white/80`, `backdrop-blur-md`)
- **Spacing:** no divider lines; use `spacing-4` / `spacing-6` between list items

---

## 9. Data Model (Conceptual)

### Users
- `userId` (Convex identity)
- `name`, `email`, `avatarUrl`
- `targetJobTitle` (string)
- `skills` (string[])
- `locationPreference` (enum: remote | hybrid | onsite + city string)
- `expoPushToken` (string, nullable)

### Companies
- `companyId`
- `name`, `industry`, `description`
- `logoUrl`
- `location` (string)
- `followerCount` (derived or stored)
- `isSpotlight` (boolean)

### Jobs
- `jobId`
- `companyId` (ref)
- `title`, `description`, `requirements`
- `location`, `salaryRange`, `employmentType`
- `applicationUrl`
- `postedAt` (timestamp)

### UserTrackedCompanies
- `userId`, `companyId`
- `trackedAt`

### UserJobAlerts
- `alertId`
- `userId`, `jobId`
- `relevanceScore` (0–100)
- `matchReasons` (string[]) — bullet points for "Why You're a Match"
- `isRead` (boolean)
- `createdAt`

### UserSavedJobs
- `userId`, `jobId`, `savedAt`

---

## 10. Relevance Scoring Algorithm (MVP)

For MVP, relevance is computed server-side in Convex when a new job is created:

1. **Title match** (0–40 pts): Fuzzy string match between job title and user's `targetJobTitle`
2. **Skills overlap** (0–40 pts): Count of user skills appearing in job description/requirements, normalised
3. **Location match** (0–20 pts): Exact match of user location preference type (remote/hybrid/onsite)

Score ≥ 70 → alert is created; score ≥ 85 → push notification is sent.

Match reasons are generated from the top-scoring dimensions (e.g., "Your background in [top skill] aligns with this role").

---

## 11. Notifications Behaviour

| Trigger | In-App Alert | Push Notification |
|---|---|---|
| New job at tracked company, score ≥ 70 | Yes — appears in Dashboard alerts section | No |
| New job at tracked company, score ≥ 85 | Yes | Yes — via Expo Push API |

---

## 12. Assumptions & Decisions

- **Authentication:** Convex built-in auth with email/password for MVP. Google OAuth can be added later.
- **Job Data Source:** Admin-seeded via Convex dashboard mutations; no external job board API in MVP.
- **AI Match Reasons:** Generated deterministically server-side (rule-based) in MVP; not an LLM call, to keep backend simple and free-tier compatible.
- **Follower Count on Company:** Stored as a computed value updated when users track/untrack; not a real external follower count.
- **"Active Leads" metric on Dashboard:** Count of unread alerts for the current user.
- **"Market Edge" metric:** Percentage of tracked companies where the user's skills match ≥ 1 open role; surfaced as a motivational stat.
- **Offline support:** Not required for MVP. App requires network connectivity.
- **Seed data:** At least 10 companies and 20+ jobs seeded for demo/testing purposes.
