import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";

export const markSent = internalMutation({
  args: {
    emailNotificationId: v.id("emailNotifications"),
    providerMessageId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.emailNotificationId, {
      status: "sent",
      providerMessageId: args.providerMessageId,
      lastError: undefined,
      lastAttemptAt: Date.now(),
    });
    return args.emailNotificationId;
  },
});

export const markFailed = internalMutation({
  args: {
    emailNotificationId: v.id("emailNotifications"),
    errorMessage: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.emailNotificationId, {
      status: "failed",
      lastError: args.errorMessage,
      lastAttemptAt: Date.now(),
    });
    return args.emailNotificationId;
  },
});

export const retryPendingHourly = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const minRetryDelayMs = 30 * 60 * 1000;
    const pendingRows = await ctx.db
      .query("emailNotifications")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(100);

    let retried = 0;
    let skippedRecent = 0;
    let markedFailed = 0;

    for (const row of pendingRows) {
      if (now - row.lastAttemptAt < minRetryDelayMs) {
        skippedRecent += 1;
        continue;
      }

      const user = await ctx.db.get(row.userId);
      const job = await ctx.db.get(row.jobId);
      const company = await ctx.db.get(row.companyId);
      if (!user || !job || !company || !user.email) {
        await ctx.db.patch(row._id, {
          status: "failed",
          lastError: "Retry failed: missing user, job, company, or user email",
          lastAttemptAt: now,
        });
        markedFailed += 1;
        continue;
      }

      await ctx.db.patch(row._id, {
        lastAttemptAt: now,
      });

      await ctx.scheduler.runAfter(0, internal.emailNotificationsActions.sendJobAlertEmail, {
        emailNotificationId: row._id,
        toEmail: user.email,
        recipientName: user.firstName ?? user.name ?? undefined,
        companyName: company.name,
        jobTitle: job.title,
        jobId: job._id,
      });
      retried += 1;
    }

    return {
      scanned: pendingRows.length,
      retried,
      skippedRecent,
      markedFailed,
    };
  },
});

export const clearOlderThanSevenDays = internalMutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - sevenDaysMs;
    const page = await ctx.db
      .query("emailNotifications")
      .order("asc")
      .paginate({
        cursor: args.cursor ?? null,
        numItems: 200,
      });

    let deleted = 0;
    let encounteredNewer = false;

    for (const row of page.page) {
      if (row._creationTime >= cutoff) {
        encounteredNewer = true;
        continue;
      }
      await ctx.db.delete(row._id);
      deleted += 1;
    }

    const shouldContinue = !page.isDone && !encounteredNewer;
    if (shouldContinue) {
      await ctx.scheduler.runAfter(0, internal.emailNotifications.clearOlderThanSevenDays, {
        cursor: page.continueCursor,
      });
    }

    return {
      scanned: page.page.length,
      deleted,
      scheduledNextBatch: shouldContinue,
      nextCursor: shouldContinue ? page.continueCursor : null,
    };
  },
});
