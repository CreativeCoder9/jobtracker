import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

function splitNameParts(name: string | undefined): {
  firstName?: string;
  lastName?: string;
} {
  if (!name) {
    return {};
  }

  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return {};
  }
  if (parts.length === 1) {
    return { firstName: parts[0] };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export const upsertUser = mutation({
  args: {
    name: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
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
      role?: "user" | "admin";
      name?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      avatarUrl?: string;
    } = {};

    const resolvedName = identity.name ?? args.name;
    const parsedNames = splitNameParts(resolvedName);
    const resolvedFirstName = args.firstName ?? parsedNames.firstName;
    const resolvedLastName = args.lastName ?? parsedNames.lastName;
    const resolvedEmail = identity.email ?? args.email;
    const resolvedAvatarUrl = identity.pictureUrl ?? args.avatarUrl;

    if (resolvedName) {
      nextProfile.name = resolvedName;
    }
    if (resolvedFirstName) {
      nextProfile.firstName = resolvedFirstName;
    }
    if (resolvedLastName) {
      nextProfile.lastName = resolvedLastName;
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
      role: "user",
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
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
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
      role?: "user" | "admin";
      name?: string;
      firstName?: string;
      lastName?: string;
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
    if (args.firstName !== undefined) {
      patch.firstName = args.firstName;
    }
    if (args.lastName !== undefined) {
      patch.lastName = args.lastName;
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

    const combinedName = `${(args.firstName ?? user?.firstName ?? "").trim()} ${(args.lastName ?? user?.lastName ?? "").trim()}`.trim();
    if (combinedName) {
      patch.name = combinedName;
    }

    if (!user) {
      const parsedNames = splitNameParts(identity.name);
      if (identity.name) {
        patch.name = identity.name;
      }
      if (parsedNames.firstName) {
        patch.firstName = parsedNames.firstName;
      }
      if (parsedNames.lastName) {
        patch.lastName = parsedNames.lastName;
      }
      if (identity.email) {
        patch.email = identity.email;
      }
      if (identity.pictureUrl) {
        patch.avatarUrl = identity.pictureUrl;
      }

      return await ctx.db.insert("users", {
        tokenIdentifier: identity.tokenIdentifier,
        role: "user",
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
