import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const getByCrawlKey = internalQuery({
  args: {
    crawlKey: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
      .unique();
  },
});

export const getById = internalQuery({
  args: {
    crawlOptimisationId: v.id("crawlOptimisation"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.crawlOptimisationId);
  },
});

export const getFirst = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("crawlOptimisation").withIndex("by_company_id").take(1);
    return rows[0] ?? null;
  },
});
