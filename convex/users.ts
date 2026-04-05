import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalMutation,
  MutationCtx,
  QueryCtx,
  mutation,
  query,
} from "./_generated/server";
import {
  buildRoleKeyFromLabel,
  formatRoleLabel,
  getRoleLabelByKey,
  isBuiltInRoleKey,
  listTargetRoles as listStandardTargetRoles,
  normalizeRoleLabel,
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

type RoleOption = {
  key: string;
  label: string;
};

type RoleLookupCtx = QueryCtx | MutationCtx;

async function getCustomRoleByKey(
  ctx: RoleLookupCtx,
  key: string,
) {
  return await ctx.db
    .query("targetRoles")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

async function getCustomRoleByNormalizedLabel(
  ctx: RoleLookupCtx,
  normalizedLabel: string,
) {
  return await ctx.db
    .query("targetRoles")
    .withIndex("by_normalized_label", (q) =>
      q.eq("normalizedLabel", normalizedLabel),
    )
    .unique();
}

async function resolveRoleByKey(
  ctx: RoleLookupCtx,
  key: string,
): Promise<RoleOption | null> {
  const builtInLabel = getRoleLabelByKey(key);
  if (builtInLabel) {
    return { key, label: builtInLabel };
  }

  const customRole = await getCustomRoleByKey(ctx, key);
  if (!customRole) {
    return null;
  }

  return { key: customRole.key, label: customRole.label };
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
      emailNotificationsEnabled?: boolean;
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
      emailNotificationsEnabled: true,
      generatedCrawlKeys: [],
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
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return listStandardTargetRoles();
    }

    const standardRoles = listStandardTargetRoles();
    const customRoles = await ctx.db
      .query("targetRoles")
      .withIndex("by_key")
      .take(200);

    const deduped = new Map<string, RoleOption>();
    for (const role of standardRoles) {
      deduped.set(role.key, role);
    }
    for (const role of customRoles) {
      if (!deduped.has(role.key)) {
        deduped.set(role.key, {
          key: role.key,
          label: role.label,
        });
      }
    }

    return Array.from(deduped.values()).sort((a, b) =>
      a.label.localeCompare(b.label),
    );
  },
});

export const addCustomTargetRole = mutation({
  args: {
    label: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    if (args.label.length > 100) {
      throw new Error("Role name is too long");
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

    const normalizedLabel = normalizeRoleLabel(args.label);
    if (!normalizedLabel || normalizedLabel.length < 2) {
      throw new Error("Role name is too short");
    }

    const builtInRoleKey = normalizeRoleKey(args.label);
    if (builtInRoleKey) {
      return {
        key: builtInRoleKey,
        label: getRoleLabelByKey(builtInRoleKey) ?? formatRoleLabel(args.label),
        created: false,
      };
    }

    const existingByNormalized = await getCustomRoleByNormalizedLabel(
      ctx,
      normalizedLabel,
    );
    if (existingByNormalized) {
      return {
        key: existingByNormalized.key,
        label: existingByNormalized.label,
        created: false,
      };
    }

    const key = buildRoleKeyFromLabel(args.label);
    if (!key) {
      throw new Error("Invalid role name");
    }

    if (isBuiltInRoleKey(key)) {
      const builtInLabel = getRoleLabelByKey(key);
      return {
        key,
        label: builtInLabel ?? formatRoleLabel(args.label),
        created: false,
      };
    }

    const existingByKey = await getCustomRoleByKey(ctx, key);
    if (existingByKey) {
      return {
        key: existingByKey.key,
        label: existingByKey.label,
        created: false,
      };
    }

    const label = formatRoleLabel(args.label);
    await ctx.db.insert("targetRoles", {
      key,
      label,
      normalizedLabel,
      createdByUserId: user._id,
    });

    return {
      key,
      label,
      created: true,
    };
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
    emailNotificationsEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    // Input length guards
    if (args.firstName !== undefined && args.firstName.length > 100) {
      throw new Error("First name is too long");
    }
    if (args.lastName !== undefined && args.lastName.length > 100) {
      throw new Error("Last name is too long");
    }
    if (args.targetJobTitle !== undefined && args.targetJobTitle.length > 200) {
      throw new Error("Job title is too long");
    }
    if (args.degree !== undefined && args.degree.length > 200) {
      throw new Error("Degree is too long");
    }
    if (args.locationCity !== undefined && args.locationCity.length > 100) {
      throw new Error("City name is too long");
    }
    if (args.locationCountry !== undefined && args.locationCountry.length > 100) {
      throw new Error("Country name is too long");
    }
    if (args.skills !== undefined && args.skills.length > 50) {
      throw new Error("Too many skills (max 50)");
    }
    if (args.skills?.some((s) => s.length > 100)) {
      throw new Error("Skill name is too long (max 100 characters)");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    const patch: {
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
      emailNotificationsEnabled?: boolean;
    } = {};

    if (args.targetRoleKey !== undefined) {
      const role = await resolveRoleByKey(ctx, args.targetRoleKey);
      if (!role) {
        throw new Error("Invalid target role");
      }
      patch.targetRoleKey = role.key;
      patch.targetJobTitle = role.label;
    } else if (args.targetJobTitle !== undefined) {
      const normalizedRoleKey = normalizeRoleKey(args.targetJobTitle);
      if (normalizedRoleKey) {
        patch.targetRoleKey = normalizedRoleKey;
        patch.targetJobTitle =
          getRoleLabelByKey(normalizedRoleKey) ?? args.targetJobTitle;
      } else {
        const normalizedLabel = normalizeRoleLabel(args.targetJobTitle);
        const customRole = normalizedLabel
          ? await getCustomRoleByNormalizedLabel(ctx, normalizedLabel)
          : null;
        if (customRole) {
          patch.targetRoleKey = customRole.key;
          patch.targetJobTitle = customRole.label;
        } else {
          patch.targetJobTitle = args.targetJobTitle.trim();
        }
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
    if (args.emailNotificationsEnabled !== undefined) {
      patch.emailNotificationsEnabled = args.emailNotificationsEnabled;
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
        emailNotificationsEnabled: true,
        generatedCrawlKeys: [],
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

export const backfillGeneratedCrawlKeys = internalMutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    batchSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const batchSize = Math.max(1, Math.min(args.batchSize ?? 100, 250));
    const page = await ctx.db
      .query("users")
      .withIndex("by_token_identifier")
      .paginate({
        cursor: args.cursor ?? null,
        numItems: batchSize,
      });

    let updated = 0;
    for (const user of page.page) {
      if (user.generatedCrawlKeys !== undefined) {
        continue;
      }
      await ctx.db.patch(user._id, {
        generatedCrawlKeys: [],
      });
      updated += 1;
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.users.backfillGeneratedCrawlKeys, {
        cursor: page.continueCursor,
        batchSize,
      });
    }

    return {
      scanned: page.page.length,
      updated,
      scheduledNextBatch: !page.isDone,
      nextCursor: page.isDone ? null : page.continueCursor,
    };
  },
});
