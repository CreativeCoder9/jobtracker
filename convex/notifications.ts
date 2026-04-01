"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";

export const sendPushNotification = internalAction({
  args: {
    expoPushToken: v.string(),
    title: v.string(),
    body: v.string(),
    jobId: v.id("jobs"),
  },
  handler: async (_ctx, args) => {
    const accessToken = process.env.EXPO_PUSH_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("EXPO_PUSH_ACCESS_TOKEN is not set");
    }

    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        to: args.expoPushToken,
        title: args.title,
        body: args.body,
        data: {
          jobId: args.jobId,
        },
        sound: "default",
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to send push notification: ${response.status} ${text}`);
    }

    return await response.json();
  },
});
