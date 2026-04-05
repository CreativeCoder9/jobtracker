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
  // Onsite user viewing a remote job now earns 5 partial credit
  expect(titleOnly.locationScore).toBe(5);
  expect(titleOnly.degreeScore).toBe(0);

  const skillsOnly = calculateRelevance(baseJob, {
    targetJobTitle: "Completely Different",
    skills: ["TypeScript", "Rust"],
    locationPreference: "onsite",
    locationCity: "Denver",
  });
  expect(skillsOnly.titleScore).toBe(0);
  expect(skillsOnly.skillsScore).toBe(20);
  // Onsite user viewing a remote job now earns 5 partial credit
  expect(skillsOnly.locationScore).toBe(5);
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

test("tokenize filters stop words so title Jaccard is not diluted", () => {
  const result = calculateRelevance(
    {
      title: "Engineer of Infrastructure",
      description: "Build infra",
      requirements: "Terraform",
      location: "Remote",
    },
    {
      targetJobTitle: "Infrastructure Engineer",
      skills: [],
      locationPreference: "onsite",
      locationCity: "Denver",
    },
  );
  // "of" is a stop word; tokens should be identical → 40
  expect(result.titleScore).toBe(40);
});

test("role family gives partial credit for related roles", () => {
  const result = calculateRelevance(
    {
      title: "Full Stack Engineer",
      description: "Build frontend and backend",
      requirements: "React, Node.js",
      location: "Remote",
    },
    {
      targetRoleKey: "backend_engineer",
      skills: [],
      locationPreference: "onsite",
      locationCity: "Denver",
    },
  );
  // fullstack is in backend_engineer's role family → 20
  expect(result.titleScore).toBe(20);
});

test("seniority prefix does not penalise Jaccard for free-text titles", () => {
  const result = calculateRelevance(
    {
      title: "Staff Cloud Architect",
      description: "Design cloud systems",
      requirements: "AWS",
      location: "Remote",
    },
    {
      targetJobTitle: "Cloud Architect",
      skills: [],
      locationPreference: "onsite",
      locationCity: "Denver",
    },
  );
  // "staff" stripped, tokens are equal → 40
  expect(result.titleScore).toBe(40);
});

test("short skill word-boundary prevents false positives", () => {
  const result = calculateRelevance(
    {
      title: "Software Engineer",
      description: "Work with Google Cloud and Golang services",
      requirements: "Experience with Google Cloud Platform",
      location: "Remote",
    },
    {
      targetJobTitle: "Software Engineer",
      skills: ["Go"],
      locationPreference: "remote",
    },
  );
  // "Go" should NOT match "Google" or "Golang" via substring
  expect(result.skillsScore).toBe(0);
});

test("short skill with regex metacharacters is handled safely", () => {
  const result = calculateRelevance(
    {
      title: "Systems Engineer",
      description: "Build low-latency C++ services",
      requirements: "Strong C++ and networking fundamentals",
      location: "Remote",
    },
    {
      targetJobTitle: "Systems Engineer",
      skills: ["C++"],
      locationPreference: "remote",
    },
  );

  expect(result.skillsScore).toBe(40);
});

test("hyphenated skill names match normalised corpus", () => {
  const result = calculateRelevance(
    {
      title: "Mobile Engineer",
      description: "Build cross-platform apps",
      requirements: "react-native and TypeScript",
      location: "Remote",
    },
    {
      targetJobTitle: "Mobile Engineer",
      skills: ["React Native", "TypeScript"],
      locationPreference: "remote",
    },
  );
  // "react-native" normalised to "react native" → matches "React Native"
  expect(result.skillsScore).toBe(40);
});

test("position level from title takes priority over description", () => {
  const result = calculateRelevance(
    {
      title: "Senior Software Engineer",
      description:
        "You will mentor intern cohorts and manage the intern program",
      requirements: "7+ years experience",
      location: "Remote",
    },
    {
      targetJobTitle: "Software Engineer",
      positionLevel: "senior",
      skills: [],
      locationPreference: "remote",
    },
  );
  // Title says "Senior" — should win over description mentioning "intern"
  expect(result.positionLevelScore).toBe(10);
});

test("adjacent position level earns partial credit", () => {
  const seniorJob = {
    title: "Senior Backend Engineer",
    description: "Lead API design",
    requirements: "7+ years experience",
    location: "Remote",
  };

  const midUser = calculateRelevance(seniorJob, {
    targetJobTitle: "Backend Engineer",
    positionLevel: "mid",
    skills: [],
    locationPreference: "remote",
  });
  // mid → senior is adjacent → 5
  expect(midUser.positionLevelScore).toBe(5);

  const internUser = calculateRelevance(seniorJob, {
    targetJobTitle: "Backend Engineer",
    positionLevel: "intern",
    skills: [],
    locationPreference: "remote",
  });
  // intern → senior is NOT adjacent → 0
  expect(internUser.positionLevelScore).toBe(0);
});

test("city alias matches Bangalore to Bengaluru", () => {
  const result = calculateRelevance(
    {
      title: "Backend Engineer",
      description: "Build services",
      requirements: "Go required",
      location: "Onsite - Bengaluru, India",
    },
    {
      targetJobTitle: "Backend Engineer",
      skills: [],
      locationPreference: "onsite",
      locationCity: "Bangalore",
      locationCountry: "India",
    },
  );
  expect(result.locationScore).toBe(20);
});

test("hybrid user gets partial credit for onsite job in their city", () => {
  const result = calculateRelevance(
    {
      title: "Backend Engineer",
      description: "Build services",
      requirements: "TypeScript required",
      location: "Onsite - San Francisco, CA",
    },
    {
      targetJobTitle: "Backend Engineer",
      skills: [],
      locationPreference: "hybrid",
      locationCity: "San Francisco",
    },
  );
  // Hybrid user, job is in their city but not labelled hybrid → 15
  expect(result.locationScore).toBe(15);
});

test("curly-quote degree normalises and matches", () => {
  const result = calculateRelevance(
    {
      title: "Software Engineer",
      description: "Build backend",
      requirements:
        "Bachelor\u2019s degree in Computer Science or related field required",
      location: "Remote",
    },
    {
      targetJobTitle: "Software Engineer",
      degree: "B.Tech Computer Science",
      skills: [],
      locationPreference: "remote",
    },
  );
  expect(result.degreeScore).toBeGreaterThan(0);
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

test("fanout paginates followers across multiple cursor batches", async () => {
  vi.useFakeTimers();
  const t = convexTest(schema, modules);
  const companyId = await createCompany(t);
  const followerCount = 55;

  await t.run(async (ctx) => {
    for (let i = 0; i < followerCount; i += 1) {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: `token|jobs-batch-user-${i}`,
        targetRoleKey: "backend_engineer",
        skills: ["TypeScript"],
        locationPreference: "remote",
      });
      await ctx.db.insert("trackedCompanies", {
        userId,
        companyId,
        crawlKey: `batch-crawl-key-${i}`,
      });
    }
  });

  const jobId = await t.mutation(internal.jobs.createJob, {
    companyId,
    title: "Backend Engineer",
    description: "Build reliable APIs",
    requirements: "TypeScript and service architecture experience",
    location: "Remote",
    salaryRange: "$160k-$190k",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/backend-batch",
  });

  await t.finishAllScheduledFunctions(() => {
    vi.runAllTimers();
  });

  const jobAlerts = await t.run(async (ctx) => {
    const alerts = await ctx.db.query("jobAlerts").collect();
    return alerts.filter((alert) => alert.jobId === jobId);
  });

  expect(jobAlerts).toHaveLength(followerCount);
  expect(new Set(jobAlerts.map((alert) => alert.userId)).size).toBe(followerCount);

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

test("listRelevantByCompanyForMe returns only jobs with relevance score > 50", async () => {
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

  expect(relevantJobs).toHaveLength(1);
  expect(relevantJobs[0]?.title).toBe("Backend Engineer");
  expect(relevantJobs[0]?.relevanceScore).toBeGreaterThan(50);
});

test("listRelevantByCompanyForMe returns empty for unauthenticated viewer", async () => {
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

  expect(jobs).toHaveLength(0);
});

test("getByCrawlKey returns the job document with company", async () => {
  const t = convexTest(schema, modules);
  const companyId = await createCompany(t);

  const crawlKey = "job|crawl-key|backend-engineer";
  const jobId = await t.mutation(internal.jobs.createJob, {
    companyId,
    crawlKey,
    title: "Backend Engineer",
    description: "Build APIs",
    requirements: "TypeScript required",
    location: "Remote",
    employmentType: "Full-time",
    applicationUrl: "https://example.com/jobs/backend-crawl-key",
  });

  const job = await t.query(api.jobs.getByCrawlKey, { crawlKey });
  expect(job?._id).toBe(jobId);
  expect(job?.company?._id).toBe(companyId);
});

test("backfillJobCrawlKeys assigns crawl keys only to missing rows", async () => {
  const t = convexTest(schema, modules);
  const companyId = await createCompany(t);

  const missingJobId = await t.run(async (ctx) => {
    return await ctx.db.insert("jobs", {
      companyId,
      title: "Legacy Job",
      description: "legacy",
      requirements: "legacy",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/legacy",
    });
  });
  const existingJobId = await t.run(async (ctx) => {
    return await ctx.db.insert("jobs", {
      companyId,
      crawlKey: "job|existing|crawl-key",
      title: "Modern Job",
      description: "modern",
      requirements: "modern",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/modern",
    });
  });

  const result = await t.mutation(internal.jobs.backfillJobCrawlKeys, {
    cursor: null,
  });
  expect(result.scanned).toBeGreaterThanOrEqual(2);
  expect(result.updated).toBeGreaterThanOrEqual(1);

  const missingJob = await t.query(api.jobs.getById, { jobId: missingJobId });
  expect(missingJob?.crawlKey).toBe(`legacy|${String(companyId)}|${String(missingJobId)}`);

  const existingJob = await t.query(api.jobs.getById, { jobId: existingJobId });
  expect(existingJob?.crawlKey).toBe("job|existing|crawl-key");
});

test("listByMyCrawlKeys returns jobs grouped by tracked companies and matching crawl keys", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|jobs-by-crawl-keys",
    name: "Jobs CrawlKey User",
  });

  await identity.mutation(api.users.upsertUser, {});

  const trackedCompanyId = await createCompany(t);
  const secondTrackedCompanyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Tracked Co Two",
      industry: "SaaS",
      description: "Second tracked company",
      logoUrl: "https://example.com/two.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["SaaS"],
    });
  });
  const untrackedCompanyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Untracked Co",
      industry: "FinTech",
      description: "Untracked company",
      logoUrl: "https://example.com/untracked.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["FinTech"],
    });
  });

  await t.run(async (ctx) => {
    const me = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) => q.eq("tokenIdentifier", "token|jobs-by-crawl-keys"))
      .unique();
    if (!me) {
      throw new Error("Expected user to exist");
    }

    await ctx.db.patch(me._id, {
      generatedCrawlKeys: ["crawl-key-a", "crawl-key-b"],
    });

    await ctx.db.insert("trackedCompanies", {
      userId: me._id,
      companyId: trackedCompanyId,
      crawlKey: "crawl-key-a",
    });
    await ctx.db.insert("trackedCompanies", {
      userId: me._id,
      companyId: secondTrackedCompanyId,
      crawlKey: "crawl-key-b",
    });

    await ctx.db.insert("jobs", {
      companyId: trackedCompanyId,
      crawlKey: "job|crawl-key-a|fp-1",
      title: "Backend Engineer",
      description: "Build APIs",
      requirements: "TypeScript required",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/1",
    });
    await ctx.db.insert("jobs", {
      companyId: trackedCompanyId,
      crawlKey: "job|crawl-key-x|fp-2",
      title: "Ignore Me",
      description: "Should not appear",
      requirements: "Nope",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/2",
    });
    await ctx.db.insert("jobs", {
      companyId: secondTrackedCompanyId,
      crawlKey: "job|crawl-key-b|fp-3",
      title: "Data Engineer",
      description: "Build pipelines",
      requirements: "SQL required",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/3",
    });
    await ctx.db.insert("jobs", {
      companyId: untrackedCompanyId,
      crawlKey: "job|crawl-key-a|fp-4",
      title: "Untracked Match",
      description: "Should not appear",
      requirements: "Nope",
      location: "Remote",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/4",
    });
  });

  const groups = await identity.query(api.jobs.listByMyCrawlKeys, {});
  expect(groups).toHaveLength(2);
  expect(groups[0]?.company._id).not.toBe(untrackedCompanyId);
  expect(groups[1]?.company._id).not.toBe(untrackedCompanyId);
  expect(groups.flatMap((group) => group.jobs).map((job) => job.title).sort()).toEqual([
    "Backend Engineer",
    "Data Engineer",
  ]);
});
