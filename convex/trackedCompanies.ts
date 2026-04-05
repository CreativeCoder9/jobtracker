import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalQuery, mutation, query } from "./_generated/server";
import { getCurrentUser, getCurrentUserOrCreate } from "./lib/auth";
import { buildCrawlKey } from "./lib/crawlKey";

const CRAWL_FRESHNESS_WINDOW_MS = 6 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_ACTIONS = 10;
const MAX_TRACKED_COMPANIES_PER_USER = 10;

export const track = mutation({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrCreate(ctx);
    const userId = user._id;

    const existing = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_user_and_company", (q) =>
        q.eq("userId", userId).eq("companyId", args.companyId),
      )
      .unique();

    if (!existing) {
      const recentTracks = await ctx.db
        .query("trackedCompanies")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(Math.max(RATE_LIMIT_MAX_ACTIONS, MAX_TRACKED_COMPANIES_PER_USER) + 1);
      if (recentTracks.length >= MAX_TRACKED_COMPANIES_PER_USER) {
        throw new Error("TRACK_LIMIT_REACHED");
      }

      const now = Date.now();
      const recentCount = recentTracks.filter(
        (t) => now - t._creationTime < RATE_LIMIT_WINDOW_MS,
      ).length;
      if (recentCount >= RATE_LIMIT_MAX_ACTIONS) {
        throw new Error("Too many track actions. Please wait a moment.");
      }
    }

    const company = await ctx.db.get(args.companyId);
    if (!company) {
      throw new Error("Company not found");
    }

    const crawlurl = company.careerPageUrl ?? "";
    const targetRole = user.targetJobTitle ?? "";
    const position = user.positionLevel ?? "";
    const locationPreference = user.locationPreference ?? "";
    const city = user.locationCity ?? "";
    const country = user.locationCountry ?? "";
    const crawlKey = buildCrawlKey({
      companyId: args.companyId,
      crawlurl,
      targetRole,
      position,
      locationPreference,
      city,
      country,
    });

    const existingGeneratedCrawlKeys = user.generatedCrawlKeys ?? [];
    if (!existingGeneratedCrawlKeys.includes(crawlKey)) {
      await ctx.db.patch(userId, {
        generatedCrawlKeys: [...existingGeneratedCrawlKeys, crawlKey],
      });
    }

    const existingCrawlOptimisation = await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlKey))
      .unique();

    if (!existingCrawlOptimisation) {
      await ctx.db.insert("crawlOptimisation", {
        companyId: args.companyId,
        companyName: company.name,
        crawlKey,
        crawlurl,
        targetRole,
        position,
        locationPreference,
        city,
        country,
      });
    }

    if (existing) {
      if (existing.crawlKey !== crawlKey) {
        await ctx.db.patch(existing._id, { crawlKey });
      }
      return existing._id;
    }

    const trackedId = await ctx.db.insert("trackedCompanies", {
      userId,
      companyId: args.companyId,
      crawlKey,
    });

    await ctx.db.patch(args.companyId, {
      followerCount: company.followerCount + 1,
    });

    const queueRow = await ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlKey))
      .unique();
    const hasFreshCrawlData =
      queueRow !== null &&
      queueRow.status === "completed" &&
      queueRow.lastRunAt !== null &&
      queueRow.resultCount !== null &&
      queueRow.resultCount > 0 &&
      Date.now() - queueRow.lastRunAt <= CRAWL_FRESHNESS_WINDOW_MS;

    if (!hasFreshCrawlData) {
      await ctx.scheduler.runAfter(0, internal.crawlQueue.enqueueIncremental, {
        crawlKeys: [crawlKey],
      });
      await ctx.scheduler.runAfter(0, internal.crawlQueue.runDispatcher, {});
    }

    return trackedId;
  },
});

export const untrack = mutation({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrCreate(ctx);
    const userId = user._id;
    const company = await ctx.db.get(args.companyId);
    if (!company) {
      throw new Error("Company not found");
    }

    const existing = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_user_and_company", (q) =>
        q.eq("userId", userId).eq("companyId", args.companyId),
      )
      .unique();

    if (!existing) {
      return null;
    }

    const nextFollowerCount = Math.max(0, company.followerCount - 1);

    await ctx.db.delete(existing._id);
    await ctx.db.patch(args.companyId, {
      followerCount: nextFollowerCount,
    });

    if (nextFollowerCount === 0) {
      await ctx.runMutation(internal.crawlQueue.cancelByCompanyId, {
        companyId: args.companyId,
      });

      let deleted = 0;
      while (true) {
        const crawlRows = await ctx.db
          .query("crawlOptimisation")
          .withIndex("by_company_id", (q) => q.eq("companyId", args.companyId))
          .take(100);
        if (crawlRows.length === 0) {
          break;
        }
        for (const row of crawlRows) {
          await ctx.db.delete(row._id);
          deleted += 1;
          if (deleted >= 500) {
            break;
          }
        }
        if (deleted >= 500) {
          break;
        }
      }
    }

    return existing._id;
  },
});

export const listTrackedByMe = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);

    if (!user) {
      return [];
    }

    const trackedDocs = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(50);

    const results = [];
    for (const tracked of trackedDocs) {
      const company = await ctx.db.get(tracked.companyId);
      if (!company) {
        continue;
      }
      results.push({
        ...company,
        trackedAt: tracked._creationTime,
      });
    }

    return results;
  },
});

export const isTracked = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);

    if (!user) {
      return false;
    }

    const tracked = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_user_and_company", (q) =>
        q.eq("userId", user._id).eq("companyId", args.companyId),
      )
      .unique();
    return tracked !== null;
  },
});

export const listTrackedUserIdsByCrawlKey = internalQuery({
  args: {
    crawlKey: v.string(),
  },
  handler: async (ctx, args) => {
    const trackedRows = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
      .take(200);

    return trackedRows.map((row) => row.userId);
  },
});
