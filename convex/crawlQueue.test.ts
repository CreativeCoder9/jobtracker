/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function seedCompanyAndCrawl(t: ReturnType<typeof convexTest>, crawlKey: string) {
  return await t.run(async (ctx) => {
    const companyId = await ctx.db.insert("companies", {
      name: `Company-${crawlKey}`,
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
    await ctx.db.insert("crawlOptimisation", {
      companyId,
      companyName: `Company-${crawlKey}`,
      crawlKey,
      crawlurl: "https://example.com/careers",
      targetRole: "Software Engineer",
      position: "junior",
      locationPreference: "remote",
      city: "Bengaluru",
      country: "India",
    });
    return companyId;
  });
}

test("enqueueFromCrawlOptimisation is idempotent by crawlKey", async () => {
  const t = convexTest(schema, modules);
  await seedCompanyAndCrawl(t, "crawl-a");

  const first = await t.mutation(internal.crawlQueue.enqueueFromCrawlOptimisation, {});
  const second = await t.mutation(internal.crawlQueue.enqueueFromCrawlOptimisation, {});

  expect(first.created).toBe(1);
  expect(second.created).toBe(0);

  const queueRows = await t.run(async (ctx) => await ctx.db.query("crawlQueue").collect());
  expect(queueRows).toHaveLength(1);
});

test("leasePending returns at most 2 rows", async () => {
  const t = convexTest(schema, modules);
  await seedCompanyAndCrawl(t, "crawl-1");
  await seedCompanyAndCrawl(t, "crawl-2");
  await seedCompanyAndCrawl(t, "crawl-3");
  await t.mutation(internal.crawlQueue.enqueueFromCrawlOptimisation, {});

  const leased = await t.mutation(internal.crawlQueue.leasePending, { limit: 2 });
  expect(leased).toHaveLength(2);

  const stats = await t.query(internal.crawlQueue.getStats, {});
  expect(stats.running).toBe(2);
  expect(stats.pending).toBe(1);
});

test("reapStaleLocks requeues stale running rows", async () => {
  const t = convexTest(schema, modules);
  await seedCompanyAndCrawl(t, "crawl-stale");
  await t.mutation(internal.crawlQueue.enqueueFromCrawlOptimisation, {});
  const leased = await t.mutation(internal.crawlQueue.leasePending, { limit: 1 });
  expect(leased).toHaveLength(1);

  await t.run(async (ctx) => {
    const row = await ctx.db.get(leased[0]!.queueId);
    if (!row) return;
    await ctx.db.patch(row._id, { lockedAt: Date.now() - 11 * 60 * 1000 });
  });

  const result = await t.mutation(internal.crawlQueue.reapStaleLocks, {
    lockTimeoutMs: 10 * 60 * 1000,
  });
  expect(result.requeued).toBe(1);
});

test("enqueueFullSweep skips and removes crawl rows with no tracked users", async () => {
  const t = convexTest(schema, modules);
  const activeCompanyId = await seedCompanyAndCrawl(t, "crawl-active");
  const orphanCompanyId = await seedCompanyAndCrawl(t, "crawl-orphan");

  await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "token|crawl-active-user",
      role: "user",
      emailNotificationsEnabled: true,
    });

    await ctx.db.insert("trackedCompanies", {
      userId,
      companyId: activeCompanyId,
      crawlKey: "crawl-active",
    });

    await ctx.db.insert("crawlQueue", {
      crawlKey: "crawl-orphan",
      companyId: orphanCompanyId,
      status: "pending",
      attempt: 0,
      nextRunAt: Date.now(),
      lockedAt: null,
      workerId: null,
      lastError: null,
      lastRunAt: null,
      resultCount: null,
    });
  });

  const result = await t.mutation(internal.crawlQueue.enqueueFullSweep, {});
  expect(result.orphanedRemoved).toBe(1);
  expect(result.orphanedQueueRowsRemoved).toBe(1);
  expect(result.created).toBe(1);

  const activeQueue = await t.run(async (ctx) =>
    ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", "crawl-active"))
      .unique(),
  );
  const orphanQueue = await t.run(async (ctx) =>
    ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", "crawl-orphan"))
      .unique(),
  );
  const orphanCrawl = await t.run(async (ctx) =>
    ctx.db
      .query("crawlOptimisation")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", "crawl-orphan"))
      .unique(),
  );

  expect(activeQueue).not.toBeNull();
  expect(orphanQueue).toBeNull();
  expect(orphanCrawl).toBeNull();
});

test("watchdog timeout requeues only matching running lease", async () => {
  const t = convexTest(schema, modules);
  await seedCompanyAndCrawl(t, "crawl-watchdog");
  await t.mutation(internal.crawlQueue.enqueueFromCrawlOptimisation, {});
  const leased = await t.mutation(internal.crawlQueue.leasePending, { limit: 1 });
  expect(leased).toHaveLength(1);

  const timeoutResult = await t.mutation(internal.crawlQueue.timeoutIfStillRunning, {
    queueId: leased[0]!.queueId,
    workerId: leased[0]!.workerId,
    lockedAt: leased[0]!.lockedAt,
  });
  expect(timeoutResult).toMatchObject({ timedOut: true });

  const queueRow = await t.run(async (ctx) => ctx.db.get(leased[0]!.queueId));
  expect(queueRow?.status).toBe("pending");

  const staleTimeoutResult = await t.mutation(internal.crawlQueue.timeoutIfStillRunning, {
    queueId: leased[0]!.queueId,
    workerId: leased[0]!.workerId,
    lockedAt: leased[0]!.lockedAt,
  });
  expect(staleTimeoutResult).toMatchObject({ timedOut: false });
});
