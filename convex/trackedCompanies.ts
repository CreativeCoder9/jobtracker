import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, getCurrentUserOrThrow } from "./lib/auth";

export const track = mutation({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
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
    if (existing) {
      return existing._id;
    }

    const trackedId = await ctx.db.insert("trackedCompanies", {
      userId,
      companyId: args.companyId,
    });

    await ctx.db.patch(args.companyId, {
      followerCount: company.followerCount + 1,
    });

    return trackedId;
  },
});

export const untrack = mutation({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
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

    await ctx.db.delete(existing._id);
    await ctx.db.patch(args.companyId, {
      followerCount: Math.max(0, company.followerCount - 1),
    });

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
