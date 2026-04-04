import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  getRoleLabelByKey,
  listTargetRoles as listStandardTargetRoles,
  normalizeRoleKey,
} from "./lib/roles";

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

export const listTargetRoles = query({
  args: {},
  handler: async () => {
    return listStandardTargetRoles();
  },
});

export const updateProfile = mutation({
  args: {
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    targetJobTitle: v.optional(v.string()),
    targetRoleKey: v.optional(v.string()),
    degree: v.optional(v.string()),
    positionLevel: v.optional(
      v.union(
        v.literal("intern"),
        v.literal("junior"),
        v.literal("mid"),
        v.literal("senior"),
      ),
    ),
    skills: v.optional(v.array(v.string())),
    locationPreference: v.optional(
      v.union(v.literal("remote"), v.literal("hybrid"), v.literal("onsite")),
    ),
    locationCity: v.optional(v.string()),
    locationCountry: v.optional(v.string()),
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
      targetRoleKey?: string;
      degree?: string;
      positionLevel?: "intern" | "junior" | "mid" | "senior";
      skills?: string[];
      locationPreference?: "remote" | "hybrid" | "onsite";
      locationCity?: string;
      locationCountry?: string;
    } = {};

    if (args.targetRoleKey !== undefined) {
      const roleLabel = getRoleLabelByKey(args.targetRoleKey);
      if (!roleLabel) {
        throw new Error("Invalid target role");
      }
      patch.targetRoleKey = args.targetRoleKey;
      patch.targetJobTitle = roleLabel;
    } else if (args.targetJobTitle !== undefined) {
      const normalizedRoleKey = normalizeRoleKey(args.targetJobTitle);
      if (normalizedRoleKey) {
        patch.targetRoleKey = normalizedRoleKey;
        patch.targetJobTitle = getRoleLabelByKey(normalizedRoleKey) ?? args.targetJobTitle;
      } else {
        patch.targetJobTitle = args.targetJobTitle;
      }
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
    if (args.degree !== undefined) {
      patch.degree = args.degree;
    }
    if (args.positionLevel !== undefined) {
      patch.positionLevel = args.positionLevel;
    }
    if (args.locationPreference !== undefined) {
      patch.locationPreference = args.locationPreference;
    }
    if (args.locationCity !== undefined) {
      patch.locationCity = args.locationCity;
    }
    if (args.locationCountry !== undefined) {
      patch.locationCountry = args.locationCountry;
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

export const backfillTargetRoles = internalMutation({
  args: {
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const offset = args.offset ?? 0;
    const batchSize = 100;
    let skipped = 0;
    const batch = [];
    let hasMore = false;
    let scanned = 0;
    let updated = 0;

    for await (const user of ctx.db.query("users").withIndex("by_token_identifier")) {
      if (skipped < offset) {
        skipped += 1;
        continue;
      }
      if (batch.length >= batchSize) {
        hasMore = true;
        break;
      }
      batch.push(user);
    }

    for (const user of batch) {
      scanned += 1;
      if (user.targetRoleKey || !user.targetJobTitle) {
        continue;
      }

      const normalizedRoleKey = normalizeRoleKey(user.targetJobTitle);
      if (!normalizedRoleKey) {
        continue;
      }

      await ctx.db.patch(user._id, {
        targetRoleKey: normalizedRoleKey,
        targetJobTitle: getRoleLabelByKey(normalizedRoleKey) ?? user.targetJobTitle,
      });
      updated += 1;
    }

    if (hasMore) {
      await ctx.scheduler.runAfter(0, internal.users.backfillTargetRoles, {
        offset: offset + batchSize,
      });
    }

    return {
      scanned,
      updated,
      scheduledNextBatch: hasMore,
      nextOffset: hasMore ? offset + batchSize : null,
    };
  },
});
