/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { calculateRelevance } from "./jobs";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function createCompany(t: ReturnType<typeof convexTest>) {
  return await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Relevance Labs",
      industry: "AI/ML",
      description: "Relevance test company",
      logoUrl: "https://example.com/relevance.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["AI/ML"],
    });
  });
}

test("calculateRelevance scores title, skills, and location dimensions", () => {
  const baseJob = {
    title: "Backend Engineer",
    description: "Build resilient APIs",
    requirements: "TypeScript GraphQL",
    location: "Remote",
  };

  const titleOnly = calculateRelevance(baseJob, {
    targetJobTitle: "Backend Engineer",
    skills: [],
    locationPreference: "onsite",
    locationCity: "Denver",
  });
  expect(titleOnly.titleScore).toBe(40);
  expect(titleOnly.skillsScore).toBe(0);
  expect(titleOnly.locationScore).toBe(0);
  expect(titleOnly.degreeScore).toBe(0);

  const skillsOnly = calculateRelevance(baseJob, {
    targetJobTitle: "Completely Different",
    skills: ["TypeScript", "Rust"],
    locationPreference: "onsite",
    locationCity: "Denver",
  });
  expect(skillsOnly.titleScore).toBe(0);
  expect(skillsOnly.skillsScore).toBe(20);
  expect(skillsOnly.locationScore).toBe(0);
  expect(skillsOnly.degreeScore).toBe(0);

  const locationOnly = calculateRelevance(baseJob, {
    targetJobTitle: "Completely Different",
    skills: [],
    locationPreference: "remote",
    locationCity: "Denver",
  });
  expect(locationOnly.titleScore).toBe(0);
  expect(locationOnly.positionLevelScore).toBe(0);
  expect(locationOnly.skillsScore).toBe(0);
  expect(locationOnly.locationScore).toBe(20);
  expect(locationOnly.degreeScore).toBe(0);
});

test("calculateRelevance adds degree score when qualifications align", () => {
  const job = {
    title: "Software Engineer",
    description: "Build backend services",
    requirements: "Bachelor's degree in Computer Science or related field required",
    location: "Remote",
  };

  const withDegree = calculateRelevance(job, {
    targetJobTitle: "Software Engineer",
    degree: "B.Tech Computer Science",
    skills: [],
    locationPreference: "onsite",
    locationCity: "Pune",
  });

  const withoutDegree = calculateRelevance(job, {
    targetJobTitle: "Software Engineer",
    skills: [],
    locationPreference: "onsite",
    locationCity: "Pune",
  });

  expect(withDegree.degreeScore).toBeGreaterThan(0);
  expect(withDegree.score).toBeGreaterThan(withoutDegree.score);
  expect(withDegree.matchReasons.some((reason) => reason.toLowerCase().includes("degree"))).toBe(
    true,
  );
});

test("calculateRelevance scores matching position level", () => {
  const seniorJob = {
    title: "Senior Backend Engineer",
    description: "Lead API design and mentor engineers",
    requirements: "7+ years experience with distributed systems",
    location: "Remote",
  };

  const levelMatch = calculateRelevance(seniorJob, {
    targetJobTitle: "Backend Engineer",
    positionLevel: "senior",
    skills: [],
    locationPreference: "onsite",
    locationCity: "Denver",
  });
  expect(levelMatch.positionLevelScore).toBe(10);

  const levelMismatch = calculateRelevance(seniorJob, {
    targetJobTitle: "Backend Engineer",
    positionLevel: "intern",
    skills: [],
    locationPreference: "onsite",
    locationCity: "Denver",
  });
  expect(levelMismatch.positionLevelScore).toBe(0);
});

test("fanout creates alert at threshold >= 70", async () => {
  vi.useFakeTimers();
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|jobs-threshold-user",
    name: "Threshold User",
  });

  await identity.mutation(api.users.upsertUser, {});
  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "backend_engineer",
    skills: ["TypeScript", "GraphQL"],
    locationPreference: "remote",
    locationCity: "Seattle",
  });

  const companyId = await createCompany(t);
  await identity.mutation(api.trackedCompanies.track, { companyId });

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Backend Engineer",
    description: "Join our API team",
    requirements: "TypeScript experience required",
    location: "Remote",
    salaryRange: "$150k-$180k",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/backend",
  });

  await t.finishAllScheduledFunctions(() => {
    vi.runAllTimers();
  });

  const alerts = await identity.query(api.jobAlerts.listMyAlerts, {});
  expect(alerts).toHaveLength(1);
  expect(alerts[0]?.relevanceScore).toBeGreaterThanOrEqual(70);
  expect(alerts[0]?.relevanceScore).toBeLessThan(85);

  vi.useRealTimers();
});

test("fanout schedules push at threshold >= 85 and skips alerts below 70", async () => {
  vi.useFakeTimers();
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|jobs-push-user",
    name: "Push User",
  });

  process.env.EXPO_PUSH_ACCESS_TOKEN = "test-token";
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ data: [{ status: "ok" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await identity.mutation(api.users.upsertUser, {});
  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "machine_learning_engineer",
    skills: ["Python", "PyTorch"],
    locationPreference: "remote",
    locationCity: "Austin",
  });
  await identity.mutation(api.users.storePushToken, {
    expoPushToken: "ExponentPushToken[test-user]",
  });

  const companyId = await createCompany(t);
  await identity.mutation(api.trackedCompanies.track, { companyId });

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Machine Learning Engineer",
    description: "Own production model lifecycle with Python services",
    requirements: "Strong PyTorch and Python expertise",
    location: "Remote",
    salaryRange: "$180k-$210k",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/ml",
  });

  await t.finishAllScheduledFunctions(() => {
    vi.runAllTimers();
  });

  const highAlerts = await identity.query(api.jobAlerts.listMyAlerts, {});
  expect(highAlerts).toHaveLength(1);
  expect(highAlerts[0]?.relevanceScore).toBeGreaterThanOrEqual(85);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Sales Operations Manager",
    description: "Own pipeline forecasting and CRM administration",
    requirements: "Salesforce and RevOps expertise",
    location: "Hybrid - Chicago, IL",
    salaryRange: "$120k-$150k",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/sales-ops",
  });

  await t.finishAllScheduledFunctions(() => {
    vi.runAllTimers();
  });

  const allAlerts = await identity.query(api.jobAlerts.listMyAlerts, {});
  expect(allAlerts).toHaveLength(1);

  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("listRelevantByCompanyForMe returns all company jobs with relevance scores", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|jobs-relevant-list-user",
    name: "Relevant List User",
  });

  await identity.mutation(api.users.upsertUser, {});
  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "backend_engineer",
    skills: ["TypeScript"],
    locationPreference: "remote",
  });

  const companyId = await createCompany(t);

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Backend Engineer",
    description: "Build APIs",
    requirements: "TypeScript required",
    location: "Remote",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/backend-relevant",
  });

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Sales Manager",
    description: "Lead sales operations",
    requirements: "CRM expertise",
    location: "Onsite - Dallas",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/sales-irrelevant",
  });

  const relevantJobs = await identity.query(api.jobs.listRelevantByCompanyForMe, { companyId });

  expect(relevantJobs).toHaveLength(2);
  expect(relevantJobs[0]?.title).toBe("Backend Engineer");
  expect(relevantJobs[0]?.relevanceScore).toBeGreaterThanOrEqual(70);
  expect(relevantJobs[1]?.title).toBe("Sales Manager");
  expect(relevantJobs[1]?.relevanceScore).toBeLessThan(70);
});

test("listRelevantByCompanyForMe returns company jobs for unauthenticated viewer", async () => {
  const t = convexTest(schema, modules);
  const companyId = await createCompany(t);

  await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Platform Engineer",
    description: "Build developer platform systems",
    requirements: "TypeScript required",
    location: "Remote",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/platform",
  });

  const jobs = await t.query(api.jobs.listRelevantByCompanyForMe, { companyId });

  expect(jobs).toHaveLength(1);
  expect(jobs[0]?.title).toBe("Platform Engineer");
  expect(jobs[0]?.relevanceScore).toBe(0);
  expect(jobs[0]?.matchReasons).toEqual([]);
});
