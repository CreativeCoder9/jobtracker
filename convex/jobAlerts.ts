import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, getCurrentUserOrThrow } from "./lib/auth";

export const listMyAlerts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return [];
    }

    const alerts = await ctx.db
      .query("jobAlerts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(20);

    const result = [];
    for (const alert of alerts) {
      const job = await ctx.db.get(alert.jobId);
      if (!job) {
        continue;
      }
      const company = await ctx.db.get(alert.companyId);
      result.push({
        ...alert,
        job,
        company,
      });
    }

    return result;
  },
});

export const listMyUnreadAlerts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return [];
    }

    const alerts = await ctx.db
      .query("jobAlerts")
      .withIndex("by_user_and_read", (q) =>
        q.eq("userId", user._id).eq("isRead", false),
      )
      .order("desc")
      .take(5);

    const result = [];
    for (const alert of alerts) {
      const job = await ctx.db.get(alert.jobId);
      if (!job) {
        continue;
      }
      const company = await ctx.db.get(alert.companyId);
      result.push({
        ...alert,
        job,
        company,
      });
    }

    return result;
  },
});

export const getMyAlertForJob = query({
  args: {
    jobId: v.id("jobs"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return null;
    }

    return await ctx.db
      .query("jobAlerts")
      .withIndex("by_user_and_job", (q) =>
        q.eq("userId", user._id).eq("jobId", args.jobId),
      )
      .unique();
  },
});

export const markRead = mutation({
  args: {
    alertId: v.id("jobAlerts"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);

    const alert = await ctx.db.get(args.alertId);
    if (!alert || alert.userId !== user._id) {
      throw new Error("Alert not found");
    }

    if (!alert.isRead) {
      await ctx.db.patch(alert._id, {
        isRead: true,
      });
    }

    return alert._id;
  },
});

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);

    const MAX_UPDATES = 500;
    let updated = 0;
    while (updated < MAX_UPDATES) {
      const unreadBatch = await ctx.db
        .query("jobAlerts")
        .withIndex("by_user_and_read", (q) =>
          q.eq("userId", user._id).eq("isRead", false),
        )
        .take(100);

      if (unreadBatch.length === 0) {
        break;
      }

      for (const alert of unreadBatch) {
        if (updated >= MAX_UPDATES) {
          break;
        }
        await ctx.db.patch(alert._id, {
          isRead: true,
        });
        updated += 1;
      }
    }

    return { updated };
  },
});

export const getAlertCounts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return { total: 0, unread: 0 };
    }

    const MAX_SCAN = 1000;
    let total = 0;
    let unread = 0;
    for await (const alert of ctx.db
      .query("jobAlerts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))) {
      total += 1;
      if (!alert.isRead) {
        unread += 1;
      }
      if (total >= MAX_SCAN) {
        break;
      }
    }

    return { total, unread };
  },
});
