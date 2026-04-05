import { Doc } from "../_generated/dataModel";
import { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;
export type UserRole = "user" | "admin";

export function resolveUserRole(user: Doc<"users">): UserRole {
  return user.role === "admin" ? "admin" : "user";
}

export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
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
}

export async function getCurrentUserOrThrow(ctx: Ctx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) {
    throw new Error("Not authenticated");
  }
  return user;
}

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

export async function getCurrentUserOrCreate(
  ctx: MutationCtx,
): Promise<Doc<"users">> {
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

  if (existing) {
    return existing;
  }

  const parsedName = splitNameParts(identity.name);
  const userId = await ctx.db.insert("users", {
    tokenIdentifier: identity.tokenIdentifier,
    role: "user",
    emailNotificationsEnabled: true,
    generatedCrawlKeys: [],
    name: identity.name ?? undefined,
    firstName: parsedName.firstName,
    lastName: parsedName.lastName,
    email: identity.email ?? undefined,
    avatarUrl: identity.pictureUrl ?? undefined,
  });

  const created = await ctx.db.get(userId);
  if (!created) {
    throw new Error("Failed to create user profile");
  }

  return created;
}

export async function requireRole(
  ctx: Ctx,
  role: UserRole,
): Promise<Doc<"users">> {
  const user = await getCurrentUserOrThrow(ctx);
  if (resolveUserRole(user) !== role) {
    throw new Error("Unauthorized");
  }

  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  return await requireRole(ctx, "admin");
}
