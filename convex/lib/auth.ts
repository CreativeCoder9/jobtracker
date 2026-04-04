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
