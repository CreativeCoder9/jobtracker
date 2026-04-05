/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

test("ingestion upserts by normalized company+title+location+employmentType fingerprint", async () => {
  const t = convexTest(schema, modules);

  const companyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Norm Co",
      industry: "Software",
      description: "desc",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      careerPageUrl: "https://example.com/careers",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: [],
    });
  });

  const first = await t.mutation(internal.crawlIngestion.ingestJobsFromCrawl, {
    crawlKey: "crawl-key-1",
    companyId,
    jobs: [
      {
        title: "Software Engineer",
        description: "desc1",
        requirements: "req1",
        location: "Gurgaon, India",
        employmentType: "Full-time",
        salaryRange: null,
        applicationUrl: "https://example.com/jobs/1",
      },
      {
        title: "Software Engineer",
        description: "desc2",
        requirements: "req2",
        location: "Bengaluru, India",
        employmentType: "Full-time",
        salaryRange: null,
        applicationUrl: "https://example.com/jobs/2",
      },
    ],
  });
  expect(first.inserted).toBe(2);

  const second = await t.mutation(internal.crawlIngestion.ingestJobsFromCrawl, {
    crawlKey: "crawl-key-1",
    companyId,
    jobs: [
      {
        title: " software engineer ",
        description: "updated desc 1",
        requirements: "req1",
        location: "gurgaon, india",
        employmentType: "full-time",
        salaryRange: null,
        applicationUrl: "https://example.com/jobs/new-a",
      },
      {
        title: "Software Engineer",
        description: "updated desc 2",
        requirements: "req2",
        location: "BENGALURU, INDIA",
        employmentType: "FULL-TIME",
        salaryRange: null,
        applicationUrl: "https://example.com/jobs/new-b",
      },
    ],
  });
  expect(second.inserted).toBe(0);
  expect(second.updated).toBe(2);

  const jobs = await t.run(async (ctx) =>
    ctx.db.query("jobs").withIndex("by_company", (q) => q.eq("companyId", companyId)).collect(),
  );
  expect(jobs).toHaveLength(2);
  expect(jobs.every((job) => typeof job.crawlKey === "string" && job.crawlKey.length > 0)).toBe(
    true,
  );
  expect(new Set(jobs.map((job) => job.crawlKey)).size).toBe(2);

  const lookupByCrawlKey = await t.query(api.jobs.getByCrawlKey, {
    crawlKey: jobs[0]!.crawlKey!,
  });
  expect(lookupByCrawlKey?._id).toBe(jobs[0]!._id);
});
