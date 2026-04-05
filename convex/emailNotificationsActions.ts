"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

export const sendJobAlertEmail = internalAction({
  args: {
    emailNotificationId: v.id("emailNotifications"),
    toEmail: v.string(),
    recipientName: v.optional(v.string()),
    companyName: v.string(),
    jobTitle: v.string(),
    jobId: v.id("jobs"),
  },
  handler: async (ctx, args) => {
    const resendApiKey = process.env.RESEND_API_KEY;
    const resendFromEmail = process.env.RESEND_FROM_EMAIL;
    const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:8081";
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY is not set");
    }
    if (!resendFromEmail) {
      throw new Error("RESEND_FROM_EMAIL is not set");
    }

    const safeBaseUrl = appBaseUrl.replace(/\/+$/, "");
    const jobUrl = `${safeBaseUrl}/job/${args.jobId}`;
    const namePrefix = args.recipientName?.trim() ? `${args.recipientName.trim()}, ` : "";

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [args.toEmail],
        subject: `${args.companyName} posted a role you may like`,
        text: `Hi ${namePrefix}${args.companyName} posted "${args.jobTitle}". Open role: ${jobUrl}`,
        html: `<p>Hi ${namePrefix}</p><p><strong>${args.companyName}</strong> posted <strong>${args.jobTitle}</strong>.</p><p><a href="${jobUrl}">View job</a></p>`,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const errorMessage = `Resend request failed: ${response.status} ${errorBody}`;
      await ctx.runMutation(internal.emailNotifications.markFailed, {
        emailNotificationId: args.emailNotificationId,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    const payload = await response.json();
    const providerMessageId =
      payload && typeof payload.id === "string" ? payload.id : undefined;

    await ctx.runMutation(internal.emailNotifications.markSent, {
      emailNotificationId: args.emailNotificationId,
      providerMessageId,
    });

    return {
      ok: true,
      providerMessageId: providerMessageId ?? null,
    };
  },
});
