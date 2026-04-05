import { v } from "convex/values";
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
