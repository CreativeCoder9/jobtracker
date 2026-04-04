/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

test("worker cancels when company followerCount is zero", async () => {
  const t = convexTest(schema, modules);
  const { companyId, queueId } = await t.run(async (ctx) => {
    const companyId = await ctx.db.insert("companies", {
      name: "Zero Followers Co",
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
    const crawlKey = "crawl-zero";
    await ctx.db.insert("crawlOptimisation", {
      companyId,
      companyName: "Zero Followers Co",
      crawlKey,
      crawlurl: "https://example.com/careers",
      targetRole: "Software Engineer",
      position: "junior",
      locationPreference: "remote",
      city: "Bengaluru",
      country: "India",
    });
    const queueId = await ctx.db.insert("crawlQueue", {
      crawlKey,
      companyId,
      status: "running",
      attempt: 0,
      nextRunAt: Date.now(),
      lockedAt: Date.now(),
      workerId: "worker_test",
      lastError: null,
      lastRunAt: Date.now(),
      resultCount: null,
    });
    return { companyId, queueId };
  });

  const result = await t.action(internal.crawlWorker.runOne, { queueId });
  expect(result).toMatchObject({ cancelled: true });

  const queueRow = await t.run(async (ctx) => ctx.db.get(queueId));
  expect(queueRow?.status).toBe("cancelled");
});

test("worker marks retry on transient tinyfish failure", async () => {
  const t = convexTest(schema, modules);
  process.env.TINYFISH_API_KEY = "test-token";
  const fetchMock = vi.fn().mockResolvedValue(
    new Response("service unavailable", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const queueId = await t.run(async (ctx) => {
    const companyId = await ctx.db.insert("companies", {
      name: "Retry Co",
      industry: "Software",
      description: "desc",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      careerPageUrl: "https://example.com/careers",
      followerCount: 1,
      openRoleCount: 0,
      isSpotlight: false,
      tags: [],
    });
    const crawlKey = "crawl-retry";
    await ctx.db.insert("crawlOptimisation", {
      companyId,
      companyName: "Retry Co",
      crawlKey,
      crawlurl: "https://example.com/careers",
      targetRole: "Software Engineer",
      position: "junior",
      locationPreference: "remote",
      city: "Bengaluru",
      country: "India",
    });
    return await ctx.db.insert("crawlQueue", {
      crawlKey,
      companyId,
      status: "running",
      attempt: 0,
      nextRunAt: Date.now(),
      lockedAt: Date.now(),
      workerId: "worker_test",
      lastError: null,
      lastRunAt: Date.now(),
      resultCount: null,
    });
  });

  const result = await t.action(internal.crawlWorker.runOne, { queueId });
  expect(result).toMatchObject({ retried: true });

  const queueRow = await t.run(async (ctx) => ctx.db.get(queueId));
  expect(queueRow?.status).toBe("pending");
  expect(queueRow?.attempt).toBe(1);

  vi.unstubAllGlobals();
});

