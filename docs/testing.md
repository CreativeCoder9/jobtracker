# Testing Guide

## Current Tooling

- `vitest`
- `convex-test` for backend function tests

## Running Tests

- All tests:
  - `npx vitest run`
- Single file:
  - `npx vitest run convex/trackedCompanies.test.ts`

## What to Test for Backend Changes

1. Functional behavior:
   - new/changed mutation and query behavior
2. Data integrity:
   - duplicate prevention
   - linkage correctness (`crawlKey`)
3. Side effects:
   - counters, fanout, status flags

## High-Value Existing Test Files

- `convex/trackedCompanies.test.ts`
- `convex/jobs.test.ts`
- `convex/jobAlerts.test.ts`
- `convex/users.test.ts`

## Recommended Verification Loop

1. `npx tsc --noEmit`
2. `npx vitest run <targeted-tests>`
3. `npx convex dev --once`
4. `npx convex data <table> --format json` for live-data sanity checks

