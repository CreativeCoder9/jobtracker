/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function setupTrackedCompanyFixture() {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|tracked-user",
    name: "Tracked User",
  });

  await identity.mutation(api.users.upsertUser, {});

  const companyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Trackable Inc",
      industry: "SaaS",
      description: "Test company",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["SaaS"],
    });
  });

  return { t, identity, companyId };
}

test("track increments followerCount and no-ops on double-track", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.trackedCompanies.track, { companyId });
  await identity.mutation(api.trackedCompanies.track, { companyId });

  const tracked = await identity.query(api.trackedCompanies.listTrackedByMe, {});
  expect(tracked).toHaveLength(1);
  expect(tracked[0]?.name).toBe("Trackable Inc");
  expect(tracked[0]?.followerCount).toBe(1);

  const company = await t.query(api.companies.getById, { companyId });
  expect(company?.followerCount).toBe(1);

  const me = await identity.query(api.users.getMe, {});
  expect(me?.generatedCrawlKeys).toBeDefined();
  expect(me?.generatedCrawlKeys?.length).toBe(1);
});

test("track writes crawlOptimisation row and avoids duplicate rows", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "backend_engineer",
    positionLevel: "senior",
    locationPreference: "onsite",
    locationCity: "Bengaluru",
    locationCountry: "India",
  });

  await t.run(async (ctx) => {
    await ctx.db.patch(companyId, {
      careerPageUrl: "https://trackable.example/careers",
    });
  });

  await identity.mutation(api.trackedCompanies.track, { companyId });
  await identity.mutation(api.trackedCompanies.track, { companyId });

  const crawlRows = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_company_id", (q) => q.eq("companyId", companyId))
      .collect();
  });

  expect(crawlRows).toHaveLength(1);
  expect(crawlRows[0]?.companyId).toBe(companyId);
  expect(crawlRows[0]?.companyName).toBe("Trackable Inc");
  expect(crawlRows[0]?.crawlurl).toBe("https://trackable.example/careers");
  expect(crawlRows[0]?.targetRole).toBe("Backend Engineer");
  expect(crawlRows[0]?.position).toBe("senior");
  expect(crawlRows[0]?.locationPreference).toBe("onsite");
  expect(crawlRows[0]?.city).toBe("Bengaluru");
  expect(crawlRows[0]?.country).toBe("India");
  expect(typeof crawlRows[0]?.crawlKey).toBe("string");

  // Use internal query to validate crawlKey can map back to subscribers.
  const userIds = await t.query(internal.trackedCompanies.listTrackedUserIdsByCrawlKey, {
    crawlKey: crawlRows[0]!.crawlKey!,
  });
  expect(userIds).toHaveLength(1);

  const me = await identity.query(api.users.getMe, {});
  expect(me?.generatedCrawlKeys).toContain(crawlRows[0]!.crawlKey);
});

test("untrack decrements followerCount and no-ops when not tracked", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.trackedCompanies.track, { companyId });
  const crawlRowsBefore = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_company_id", (q) => q.eq("companyId", companyId))
      .collect();
  });
  expect(crawlRowsBefore.length).toBeGreaterThan(0);

  await identity.mutation(api.trackedCompanies.untrack, { companyId });
  await identity.mutation(api.trackedCompanies.untrack, { companyId });

  const tracked = await identity.query(api.trackedCompanies.listTrackedByMe, {});
  expect(tracked).toHaveLength(0);

  const company = await t.query(api.companies.getById, { companyId });
  expect(company?.followerCount).toBe(0);

  const crawlRowsAfter = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_company_id", (q) => q.eq("companyId", companyId))
      .collect();
  });
  expect(crawlRowsAfter).toHaveLength(0);
});

test("untrack keeps crawl rows when followers remain above zero", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();
  const secondIdentity = t.withIdentity({
    tokenIdentifier: "token|tracked-user-2",
    name: "Tracked User Two",
  });

  await secondIdentity.mutation(api.users.upsertUser, {});
  await identity.mutation(api.trackedCompanies.track, { companyId });
  await secondIdentity.mutation(api.trackedCompanies.track, { companyId });

  const companyBefore = await t.query(api.companies.getById, { companyId });
  expect(companyBefore?.followerCount).toBe(2);

  await identity.mutation(api.trackedCompanies.untrack, { companyId });

  const companyAfter = await t.query(api.companies.getById, { companyId });
  expect(companyAfter?.followerCount).toBe(1);

  const crawlRows = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_company_id", (q) => q.eq("companyId", companyId))
      .collect();
  });
  expect(crawlRows.length).toBeGreaterThan(0);
});

test("track creates missing user profile when identity exists", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|track-no-profile",
    name: "No Profile User",
    email: "noprofile@example.com",
  });

  const companyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Bootstrap Co",
      industry: "SaaS",
      description: "Profile bootstrap test",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["SaaS"],
    });
  });

  await identity.mutation(api.trackedCompanies.track, { companyId });

  const me = await identity.query(api.users.getMe, {});
  expect(me).not.toBeNull();
  expect(me?.email).toBe("noprofile@example.com");
});

test("track does not re-enqueue when crawlKey has fresh completed data", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "backend_engineer",
    positionLevel: "senior",
    locationPreference: "onsite",
    locationCity: "Bengaluru",
    locationCountry: "India",
  });

  await t.run(async (ctx) => {
    await ctx.db.patch(companyId, {
      careerPageUrl: "https://trackable.example/careers",
    });
  });

  await identity.mutation(api.trackedCompanies.track, { companyId });

  const crawlRow = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_company_id", (q) => q.eq("companyId", companyId))
      .unique();
  });
  expect(crawlRow).not.toBeNull();

  await t.run(async (ctx) => {
    const existingQueue = await ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlRow!.crawlKey))
      .unique();
    if (!existingQueue) {
      await ctx.db.insert("crawlQueue", {
        crawlKey: crawlRow!.crawlKey,
        companyId,
        status: "completed",
        attempt: 0,
        nextRunAt: Date.now(),
        lockedAt: null,
        workerId: null,
        lastError: null,
        lastRunAt: Date.now(),
        resultCount: 3,
      });
      return;
    }
    await ctx.db.patch(existingQueue._id, {
      status: "completed",
      attempt: 0,
      lockedAt: null,
      workerId: null,
      lastError: null,
      lastRunAt: Date.now(),
      resultCount: 3,
    });
  });

  const secondIdentity = t.withIdentity({
    tokenIdentifier: "token|freshness-user-2",
    name: "Freshness User Two",
  });
  await secondIdentity.mutation(api.users.upsertUser, {});
  await secondIdentity.mutation(api.users.updateProfile, {
    targetRoleKey: "backend_engineer",
    positionLevel: "senior",
    locationPreference: "onsite",
    locationCity: "Bengaluru",
    locationCountry: "India",
  });

  await secondIdentity.mutation(api.trackedCompanies.track, { companyId });

  const queueAfter = await t.run(async (ctx) => {
    return await ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlRow!.crawlKey))
      .unique();
  });

  expect(queueAfter?.status).toBe("completed");
  expect(queueAfter?.resultCount).toBe(3);
});

test("track rejects when user already tracks 10 companies", async () => {
  const { t, identity } = await setupTrackedCompanyFixture();
  const me = await identity.query(api.users.getMe, {});
  if (!me) {
    throw new Error("Expected authenticated user profile");
  }

  const companyIds = await t.run(async (ctx) => {
    const ids: Id<"companies">[] = [];
    for (let i = 0; i < 11; i += 1) {
      const companyId = await ctx.db.insert("companies", {
        name: `Limit Co ${i}`,
        industry: "SaaS",
        description: "Limit test company",
        logoUrl: "https://example.com/logo.png",
        location: "Remote",
        followerCount: 0,
        openRoleCount: 0,
        isSpotlight: false,
        tags: ["SaaS"],
      });
      ids.push(companyId);
    }
    return ids;
  });

  await t.run(async (ctx) => {
    for (const companyId of companyIds.slice(0, 10)) {
      await ctx.db.insert("trackedCompanies", {
        userId: me._id,
        companyId,
        crawlKey: `seed-limit-${String(companyId)}`,
      });
      const company = await ctx.db.get(companyId);
      if (company) {
        await ctx.db.patch(companyId, { followerCount: company.followerCount + 1 });
      }
    }
  });

  await expect(
    identity.mutation(api.trackedCompanies.track, { companyId: companyIds[10]! }),
  ).rejects.toThrow("TRACK_LIMIT_REACHED");

  const tracked = await identity.query(api.trackedCompanies.listTrackedByMe, {});
  expect(tracked).toHaveLength(10);
});
