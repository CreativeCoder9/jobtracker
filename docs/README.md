# JobTracker Engineering Docs

This folder is the engineering handbook for the project.

The [project README](../README.md#how-jobtracker-uses-ai) explains how TinyFish extracts job postings and how Convex scores their relevance.

## Start Here

1. [Architecture Overview](./architecture.md)
2. [Convex Data Model](./convex-data-model.md)
3. [Crawl Optimisation Flow](./crawl-optimisation.md)
4. [Local Development Workflow](./development-workflow.md)
5. [Deployment Runbook](./deployment-runbook.md)
6. [Testing Guide](./testing.md)
7. [Gotchas and Pitfalls](./gotchas.md)
8. [MeDo Submission PRD](./medo-submission-prd.md)
9. [MeDo Supabase Backend Reference](../medo/supabase-backend-reference.md)
10. [Convex REST API for Postman](./convex-rest-api-postman.md)
11. [Convex OpenAPI Spec](./convex-openapi.yaml)

## Stack Snapshot

- Frontend: Expo + React Native + Expo Router
- Auth: Clerk
- Backend: Convex
- AI career-page crawling: TinyFish
- Tests: Vitest + convex-test

## Single Most Important Rule

When changing Convex code, read:

- `convex/_generated/ai/guidelines.md`

This file defines project-specific rules and should be treated as authoritative.
