/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

test("upsertUser creates user on first call and updates on second call", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|user-1",
    name: "Avery Chen",
    email: "avery@example.com",
  });

  const userId = await identity.mutation(api.users.upsertUser, {});
  const first = await identity.query(api.users.getMe, {});

  expect(first?._id).toBe(userId);
  expect(first?.name).toBe("Avery Chen");
  expect(first?.email).toBe("avery@example.com");
  expect(first?.role).toBe("user");

  const updatedIdentity = t.withIdentity({
    tokenIdentifier: "token|user-1",
    name: "Avery C.",
    email: "avery.chen@example.com",
    pictureUrl: "https://cdn.example.com/avatars/avery.png",
  });

  const secondUserId = await updatedIdentity.mutation(api.users.upsertUser, {});
  const second = await updatedIdentity.query(api.users.getMe, {});

  expect(secondUserId).toBe(userId);
  expect(second?._id).toBe(userId);
  expect(second?.name).toBe("Avery C.");
  expect(second?.email).toBe("avery.chen@example.com");
  expect(second?.avatarUrl).toBe("https://cdn.example.com/avatars/avery.png");
});

test("getMe returns null for unauthenticated and user doc for authenticated", async () => {
  const t = convexTest(schema, modules);

  const unauthenticated = await t.query(api.users.getMe, {});
  expect(unauthenticated).toBeNull();

  const identity = t.withIdentity({
    tokenIdentifier: "token|user-2",
    name: "Jordan Mills",
  });

  await identity.mutation(api.users.upsertUser, {});
  const me = await identity.query(api.users.getMe, {});

  expect(me).not.toBeNull();
  expect(me?.tokenIdentifier).toBe("token|user-2");
  expect(me?.name).toBe("Jordan Mills");
  expect(me?.role).toBe("user");
});

test("updateProfile persists target role, level, skills, and location fields", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|user-3",
    name: "Priya Raman",
  });

  await identity.mutation(api.users.upsertUser, {});
  await identity.mutation(api.users.updateProfile, {
    targetRoleKey: "product_manager",
    degree: "MBA",
    positionLevel: "senior",
    skills: ["Product Strategy", "SQL", "A/B Testing"],
    locationPreference: "onsite",
    locationCity: "New York",
    locationCountry: "United States",
  });

  const me = await identity.query(api.users.getMe, {});
  expect(me?.targetRoleKey).toBe("product_manager");
  expect(me?.targetJobTitle).toBe("Product Manager");
  expect(me?.degree).toBe("MBA");
  expect(me?.positionLevel).toBe("senior");
  expect(me?.skills).toEqual(["Product Strategy", "SQL", "A/B Testing"]);
  expect(me?.locationPreference).toBe("onsite");
  expect(me?.locationCity).toBe("New York");
  expect(me?.locationCountry).toBe("United States");
});

test("listTargetRoles returns standardized role options", async () => {
  const t = convexTest(schema, modules);

  const roles = await t.query(api.users.listTargetRoles, {});
  expect(roles.length).toBeGreaterThan(5);
  expect(roles.some((role) => role.key === "software_engineer")).toBe(true);
});

test("backfillTargetRoles normalizes legacy targetJobTitle values", async () => {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|user-4",
    name: "Legacy User",
  });

  const userId = await identity.mutation(api.users.upsertUser, {});
  await t.run(async (ctx) => {
    await ctx.db.patch(userId, { targetJobTitle: "SDE" });
  });

  await t.mutation(internal.users.backfillTargetRoles, {});
  const me = await identity.query(api.users.getMe, {});

  expect(me?.targetRoleKey).toBe("software_engineer");
  expect(me?.targetJobTitle).toBe("Software Engineer");
});
