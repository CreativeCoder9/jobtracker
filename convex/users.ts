import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const upsertUser = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    const nextProfile: {
      name?: string;
      email?: string;
      avatarUrl?: string;
    } = {};

    const resolvedName = identity.name ?? args.name;
    const resolvedEmail = identity.email ?? args.email;
    const resolvedAvatarUrl = identity.pictureUrl ?? args.avatarUrl;

    if (resolvedName) {
      nextProfile.name = resolvedName;
    }
    if (resolvedEmail) {
      nextProfile.email = resolvedEmail;
    }
    if (resolvedAvatarUrl) {
      nextProfile.avatarUrl = resolvedAvatarUrl;
    }

    if (existing) {
      if (Object.keys(nextProfile).length > 0) {
        await ctx.db.patch(existing._id, nextProfile);
      }
      return existing._id;
    }

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      ...nextProfile,
    });
  },
});

export const getMe = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    return await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
  },
});

export const updateProfile = mutation({
  args: {
    targetJobTitle: v.optional(v.string()),
    skills: v.optional(v.array(v.string())),
    locationPreference: v.optional(
      v.union(v.literal("remote"), v.literal("hybrid"), v.literal("onsite")),
    ),
    locationCity: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    const patch: {
      tokenIdentifier?: string;
      name?: string;
      email?: string;
      avatarUrl?: string;
      targetJobTitle?: string;
      skills?: string[];
      locationPreference?: "remote" | "hybrid" | "onsite";
      locationCity?: string;
    } = {};

    if (args.targetJobTitle !== undefined) {
      patch.targetJobTitle = args.targetJobTitle;
    }
    if (args.skills !== undefined) {
      patch.skills = args.skills;
    }
    if (args.locationPreference !== undefined) {
      patch.locationPreference = args.locationPreference;
    }
    if (args.locationCity !== undefined) {
      patch.locationCity = args.locationCity;
    }

    if (!user) {
      if (identity.name) {
        patch.name = identity.name;
      }
      if (identity.email) {
        patch.email = identity.email;
      }
      if (identity.pictureUrl) {
        patch.avatarUrl = identity.pictureUrl;
      }

      return await ctx.db.insert("users", {
        tokenIdentifier: identity.tokenIdentifier,
        ...patch,
      });
    }

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(user._id, patch);
    }

    return user._id;
  },
});

export const storePushToken = mutation({
  args: {
    expoPushToken: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found");
    }

    await ctx.db.patch(user._id, { expoPushToken: args.expoPushToken });
    return user._id;
  },
});
